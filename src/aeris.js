// Capture the gesture before page scripts can replace navigation with window.open.
if (!Services.ppmm.sharedData.get("aeris.peekRegistered")) try {
  ChromeUtils.registerWindowActor("AerisPeek", {
    parent:{esModuleURI:"resource:///actors/ClickHandlerParent.sys.mjs"},
    child:{esModuleURI:"resource:///actors/ClickHandlerChild.sys.mjs",
      events:{click:{capture:true,passive:false}}},
    matches:["http://*/*","https://*/*"],
    safeForUntrustedWebProcess:true,allFrames:true
  });
  Services.ppmm.sharedData.set("aeris.peekRegistered",true);
} catch(error) {
  console.error("AerisPeek",error);
}
// Local policy complements Gecko's own low-memory tab unloader.
window.addEventListener("load", () => {
  const pref = Services.prefs;
  for(const name of ["suggest.topsites","suggest.recentsearches","recentsearches.featureGate"]){
    pref.setBoolPref("browser.urlbar."+name,false);
  }
  function syncTheme(){
    let theme="glass";
    try{
      const page=JSON.parse(pref.getStringPref("aeris.page","{}"));
      const level=Number.isFinite(page.glassLevel)?Math.max(0,Math.min(35,page.glassLevel)):20;
      document.documentElement.style.setProperty("--glass-opacity",String(1-level/100));
      document.documentElement.style.setProperty("--glass-light",String(level/35));
      if(["night","plain","dawn"].includes(page.theme)||(page.layout&&page.theme==="sky"))theme=page.theme;
    }catch{}
    if(Services.ppmm.sharedData.get("aeris.startTheme")!==theme){
      Services.ppmm.sharedData.set("aeris.startTheme",theme);
      Services.ppmm.sharedData.flush();
    }
    document.documentElement.dataset.aerisTheme=theme;
  }
  syncTheme();
  pref.addObserver("aeris.page",syncTheme);
  window.addEventListener("unload",()=>pref.removeObserver("aeris.page",syncTheme),{once:true});
  const modes = ["Экономный · 5 мин","Баланс · 15 мин","Производительный · 60 мин","Только при нехватке памяти"];
  const protectedTabs = new WeakSet();
  const backgroundSince = new WeakMap();
  const mode = () => pref.getIntPref("aeris.mode",Services.appinfo.OS==="WINNT"?0:1);
  const xul = name => document.createXULElement(name);
  function styleSearch(){
    const bar=document.getElementById("urlbar");
    const field=bar?.querySelector("#urlbar-input");
    const rows=bar?.querySelector(".urlbarView-results");
    if(!field||!rows)return;
    const html=tag=>document.createElementNS("http://www.w3.org/1999/xhtml",tag);
    const suffix=html("span");
    suffix.id="aeris-search-hint";
    suffix.setAttribute("aria-hidden","true");
    field.after(suffix);
    let frame=0,measure;
    function update(){
      frame=0;
      suffix.hidden=true;
      if(!bar.hasAttribute("open")||!field.value.trim()){
        rows.removeAttribute("data-heading");
        return;
      }
      const first=rows.querySelector(".urlbarView-row:not([hidden])");
      const engine=first?.result?.payload?.engine;
      const isSearch=first?.result?.heuristic && typeof engine==="string" && engine;
      if(!isSearch){rows.removeAttribute("data-heading");return}
      rows.dataset.heading="Поиск в "+engine;
      if(!first.hasAttribute("selected")||field.scrollLeft||field.selectionStart!==field.value.length||
         field.matches(":dir(rtl)")||bar.hasAttribute("searchmode"))return;
      const style=getComputedStyle(field);
      measure??=html("canvas").getContext("2d");
      measure.font=style.fontSize+" "+style.fontFamily;
      const x=measure.measureText(field.value).width+parseFloat(style.paddingLeft)+7;
      suffix.textContent="— Поиск в «"+engine+"»";
      if(x+measure.measureText(suffix.textContent).width>field.clientWidth-4)return;
      suffix.style.left=x+"px";
      suffix.hidden=false;
    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(update)};
    const observer=new MutationObserver(schedule);
    observer.observe(rows,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["selected","hidden"]});
    observer.observe(bar,{attributes:true,attributeFilter:["open","searchmode"]});
    for(const name of ["input","scroll","selectionchange","keyup","click"])field.addEventListener(name,schedule);
    window.addEventListener("resize",schedule);
    window.addEventListener("unload",()=>observer.disconnect(),{once:true});
  }
  styleSearch();
  const button = xul("toolbarbutton");
  button.id="aeris-mode";
  button.setAttribute("label","Aeris");
  button.setAttribute("tooltiptext","Вкладки и память");
  document.getElementById("nav-bar").insertBefore(button,document.getElementById("PanelUI-button"));
  const add=xul("toolbarbutton");
  add.id="aeris-new-tab";
  add.className="toolbarbutton-1 chromeclass-toolbar-additional";
  add.setAttribute("label","Новая вкладка");
  add.setAttribute("tooltiptext","Новая вкладка");
  add.setAttribute("command","cmd_newNavigatorTab");
  const menuButton=document.getElementById("PanelUI-button");
  menuButton.after(add);
  const overview=document.getElementById("alltabs-button");
  if(overview?.closest("#TabsToolbar"))add.after(overview);
  const shelfTools=document.getElementById("as-tools");
  if(shelfTools){
    const switcher=document.querySelector("#urlbar .searchmode-switcher");
    const list=document.querySelector("#urlbar .searchmode-switcher-panel-list");
    if(switcher&&list){
      const makeButton=(id,label)=>{
        const node=document.createElementNS("http://www.w3.org/1999/xhtml","button");
        node.id=id;
        node.type="button";
        node.title=label;
        node.setAttribute("aria-label",label);
        return node;
      };
      const search=makeButton("aeris-search","Перейти к поиску");
      search.onmousedown=e=>e.preventDefault();
      search.onclick=()=>gURLBar.focus();
      switcher.before(search);
      const choose=makeButton("as-search","Выбрать поисковую систему или область поиска");
      choose.textContent="Поиск";
      choose.setAttribute("aria-haspopup","menu");
      choose.setAttribute("aria-controls",list.id);
      choose.setAttribute("aria-expanded","false");
      const panel=list.closest("panel");
      panel.addEventListener("popupshown",()=>choose.setAttribute("aria-expanded","true"));
      panel.addEventListener("popuphidden",()=>choose.setAttribute("aria-expanded","false"));
      choose.onclick=event=>{
        if(panel.state==="open")gURLBar.searchModeSwitcher.closePanel();
        else list.show(event,choose);
      };
      shelfTools.append(choose);
    }
    for(const [id,title] of [["fxa-toolbar-menu-button","Аккаунт"],["PanelUI-button","Меню приложения"]]){
      const node=document.getElementById(id);
      if(!node)continue;
      node.setAttribute("tooltiptext",title);
      shelfTools.append(node);
      // The toolbar's delegated handlers no longer receive events from the shelf.
      if(id==="fxa-toolbar-menu-button"){
        for(const type of ["mousedown","keypress"])node.addEventListener(type,event=>{
          if(node.parentNode===shelfTools)gSync.toggleAccountPanel(node,event);
        });
      }
    }
  }
  const strip=document.getElementById("TabsToolbar");
  const root=document.documentElement;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  let single,reveal,queued=false;
  function updateStrip(){
    queued=false;
    const tabs=Array.from(gBrowser.tabs).filter(tab=>!tab.closing);
    const regular=tabs.filter(tab=>!tab.hidden&&!tab.pinned);
    const count=Math.max(1,regular.length);
    // Keep the transition endpoint near the final width after mouse sizing unlocks.
    strip.style.setProperty("--aeris-columns",String(count));
    const next=tabs.length<2;
    if(single===next)return;
    const animate=single!==undefined&&!document.hidden&&!motion.matches&&
      !root.matches("[customizing],[inFullscreen]");
    reveal?.cancel();
    single=next;
    root.toggleAttribute("aeris-single",single);
    if(animate&&!single)reveal=strip.animate(
      [{opacity:0,transform:"translateY(-3px)"},{opacity:1,transform:"none"}],
      {duration:235,easing:"cubic-bezier(.22,.68,.26,1)"});
  }
  function queueStrip(){
    if(!queued){queued=true;queueMicrotask(updateStrip)}
  }
  for(const name of ["TabOpen","TabClose","TabBrowserInserted","TabSelect","TabShow","TabHide","TabPinned","TabUnpinned"])
    gBrowser.tabContainer.addEventListener(name,queueStrip);
  queueStrip();

  // Limit desktop translucency to the built-in start page, never web content.
  const starting=new WeakSet();
  gBrowser.tabContainer.addEventListener("TabOpen",event=>{
    if(!window.aerisOpeningStart)return;
    const tab=event.target;
    starting.add(tab);
    if(tab.selected)updateSurface();
    setTimeout(()=>{
      if(starting.delete(tab)&&tab.selected)updateSurface();
    },1200);
  });
  function updateSurface(){
    const browser=gBrowser.selectedBrowser;
    const uri=browser?.currentURI?.spec;
    const tab=gBrowser.selectedTab;
    if(uri&&uri!=="about:blank")starting.delete(tab);
    const pending=starting.has(tab);
    const home=pending||uri==="about:newtab"||uri==="about:home";
    root.toggleAttribute("aeris-home",home);
    root.toggleAttribute("aeris-preparing",pending);
    const box=browser?.closest(".browserContainer");
    if(box)box.toggleAttribute("aeris-start",home);
  }
  const surfaceProgress={onLocationChange:updateSurface};
  gBrowser.addProgressListener(surfaceProgress);
  window.addEventListener("unload",()=>gBrowser.removeProgressListener(surfaceProgress),{once:true});
  gBrowser.tabContainer.addEventListener("TabSelect",updateSurface);
  updateSurface();
  AerisProxy.init(button);
  const menu=xul("menupopup"); menu.id="aeris-popup";
  document.getElementById("mainPopupSet").appendChild(menu);
  const compact = () => document.documentElement.toggleAttribute("aeris-compact",pref.getBoolPref("aeris.compact",false));
  compact();
  // Use only bundled artwork here. Unknown origins retain their own favicon.
  const marks=new Map();
  function refreshMark(tab){
    const uri=tab.linkedBrowser?.currentURI;
    const host=uri?.schemeIs("https")?uri.host.replace(/^www\./,""):"";
    if(!Object.hasOwn(aerisMarks,host)){
      tab.style.removeProperty("--aeris-mark");
      tab.removeAttribute("aeris-mark");
      return;
    }
    if(!marks.has(host)){
      const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 66">'+aerisMarks[host]+'</svg>';
      marks.set(host,'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
    }
    tab.style.setProperty("--aeris-mark",marks.get(host));
    tab.setAttribute("aeris-mark",host);
  }
  gBrowser.tabContainer.addEventListener("TabAttrModified",e=>{
    if(e.detail.changed.some(k=>k==="image"||k==="busy"))refreshMark(e.target);
  });
  const locationListener={onLocationChange(browser,progress){
    if(!progress.isTopLevel)return;
    const tab=gBrowser.getTabForBrowser(browser);
    if(tab)refreshMark(tab);
  }};
  gBrowser.addTabsProgressListener(locationListener);
  window.addEventListener("unload",()=>gBrowser.removeTabsProgressListener(locationListener),{once:true});
  function track(tab){backgroundSince.set(tab, Date.now())}
  let previous=gBrowser.selectedTab;
  gBrowser.tabContainer.addEventListener("TabSelect",()=>{
    if(previous) track(previous);
    previous=gBrowser.selectedTab;
  });
  const held = /(^|\.)(discord\.com|discordapp\.com|mail\.google\.com|docs\.google\.com|kwork\.ru|kwork\.com|music\.yandex\.[a-z.]+|youtube\.com|meet\.google\.com)$/i;
  function eligible(t,minutes){
    if(!t.isConnected || t.selected || t.pinned || t.closing || protectedTabs.has(t))return false;
    if(["pending","busy","soundplaying","muted","sharing","pictureinpicture","activemedia-blocked","attention","multiselected"].some(k=>t.hasAttribute(k)))return false;
    const b=t.linkedBrowser;
    if(!b?.currentURI.schemeIs("https") || held.test(b.currentURI.host) || b.audioPlaybackStarted || b.browsingContext?.isActive)return false;
    if(!backgroundSince.has(t))track(t);
    if(Date.now()-backgroundSince.get(t)<minutes*60000)return false;
    // Keep any tab with recorded user input or a form submission.
    const state=JSON.parse(SessionStore.getTabState(t));
    if(state.formdata || state.userTypedValue || state.entries?.some(e=>e.postdata_b64 || e.formdata))return false;
    return true;
  }
  let busy=false;
  async function release(minutes){
    if(busy || !Number.isFinite(minutes))return;
    busy=true;
    try{
      for (const t of Array.from(gBrowser.tabs)){
        if(!eligible(t,minutes))continue;
        await gBrowser.prepareDiscardBrowser(t);
        if(eligible(t,minutes))gBrowser.discardBrowser(t,{renderDiscarded:true,skipOnClose:false});
      }
    }catch(error){console.error("Aeris",error)}finally{busy=false}
  }
  const timer=setInterval(()=>release([5,15,60,Infinity][mode()]),60000);
  window.addEventListener("unload",()=>clearInterval(timer),{once:true});
  function item(label,callback,checked){
    const row=xul("menuitem");
    row.setAttribute("label",label);
    if(checked!==undefined){row.setAttribute("type","checkbox");row.setAttribute("checked",String(checked))}
    if(callback)row.addEventListener("command",callback);
    else row.disabled=true;
    menu.appendChild(row);
  }
  const divider=()=>menu.appendChild(xul("menuseparator"));
  button.addEventListener("command",()=>{
    menu.replaceChildren();
    const tabs=Array.from(gBrowser.tabs),current=gBrowser.selectedTab;
    item("Вкладок "+tabs.length+"   ·   Выгружено "+tabs.filter(t=>t.hasAttribute("pending")).length);
    divider();
    AerisProxy.menu(item);
    divider();
    modes.forEach((s,n)=>item(s,()=>pref.setIntPref("aeris.mode",n),n===mode()));
    divider();
    item("Защитить от таймера",()=>protectedTabs.has(current)?protectedTabs.delete(current):protectedTabs.add(current),protectedTabs.has(current));
    item("Выгрузить доступные фоновые вкладки",()=>release(0));
    item("Процессы и память",()=>gBrowser.selectedTab=gBrowser.addTrustedTab("about:processes"));
    divider();
    item("Компактные вкладки",()=>{pref.setBoolPref("aeris.compact",!pref.getBoolPref("aeris.compact",false));compact()},pref.getBoolPref("aeris.compact",false));
    item("Вернуть закрытую вкладку",()=>document.getElementById("History:UndoCloseTab").doCommand());
    menu.openPopup(button,"after_end");
  });
},{once:true});



// Set the actual top-level HWND icons and a separate Windows taskbar grouping.
if (Services.appinfo.OS==="WINNT") {
  window.addEventListener("load",()=>{
    const root=document.documentElement;
    if(matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)").matches)return;
    if(matchMedia("(-moz-windows-mica)").matches){root.dataset.glass="system";return}
    try{
      const file=Services.dirsvc.get("GreD",Ci.nsIFile);
      file.append("AerisGlass.exe");
      if(!file.exists())return;
      const helper=Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
      helper.init(file);
      helper.runAsync([String(Services.appinfo.processID)],1,{
        observe(_,topic){
          if(topic==="process-finished")root.dataset.glass=helper.exitValue===0?"blur":"fallback-"+helper.exitValue;
        }
      });
    }catch{root.dataset.glass="fallback"}
  },{once:true});
  window.addEventListener("load",async()=>{
    try{
      await gBrowserInit.delayedStartupPromise;
      const tools=Cc["@mozilla.org/image/tools;1"].getService(Ci.imgITools);
      const load=async size=>{
        const image=await fetch("chrome://branding/content/icon"+size+".png");
        return tools.decodeImageFromArrayBuffer(await image.arrayBuffer(),"image/png");
      };
      const [small,big]=await Promise.all([load(32),load(128)]);
      const win=Cc["@mozilla.org/windows-ui-utils;1"].getService(Ci.nsIWindowsUIUtils);
      win.setWindowIcon(window,small,big);
      document.documentElement.dataset.aerisIcon="set";
      Cc["@mozilla.org/windows-taskbar;1"].getService(Ci.nsIWinTaskbar).setGroupIdForWindow(window,"AERIS.Browser.Desktop");
      document.documentElement.dataset.aerisGroup="set";
    }catch(error){document.documentElement.dataset.aerisIconError=String(error)}
  },{once:true});
}

