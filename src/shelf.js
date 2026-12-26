"use strict";
window.addEventListener("load",()=>{
  if(document.documentElement.getAttribute("chromehidden")?.includes("toolbar"))return;
  const prefs=Services.prefs, key="aeris.shelf.items";
  const el=id=>document.getElementById(id);
  const html=(tag,cls="",text="")=>{
    const node=document.createElementNS("http://www.w3.org/1999/xhtml",tag);
    node.className=cls;node.textContent=text;return node;
  };
  function action(title,text,handler,cls=""){
    const b=html("button",cls,text);
    b.title=title;b.setAttribute("aria-label",title);b.onclick=handler;
    return b;
  }
  const pane=html("aside");
  pane.id="aeris-shelf";
  pane.setAttribute("aria-label","Сохранённые страницы");
  el("browser").prepend(pane);
  const toggle=document.createXULElement("toolbarbutton");
  toggle.id="aeris-toggle";
  toggle.className="toolbarbutton-1 chromeclass-toolbar-additional";
  toggle.setAttribute("tooltiptext","Сохранённые страницы · Ctrl+Alt+S");
  toggle.setAttribute("label","Сохранённые страницы");
  el("nav-bar").insertBefore(toggle,el("nav-bar-customization-target"));
  const head=html("div","as-head");
  const mark=html("img");mark.src="chrome://branding/content/about-logo.svg";
  const scroll=html("div","as-scroll"),grid=html("div","as-grid"),tree=html("div","as-tree"),tabs=html("div","as-tabs");
  const title=html("div","as-section");
  const editor=el("as-editor");
  const newTab=action("Новая вкладка","＋  Новая вкладка",()=>{
    el("cmd_newNavigatorTab").doCommand();
  },"as-new");
  head.append(mark,html("strong","","AERIS"),action("Свернуть панель","‹",()=>show(false)));
  title.append(html("strong","","Сохранённые"),action("Создать папку","",()=>edit(null,"folder"),"as-folder-add"),action("Сохранить текущую страницу","＋",()=>edit(null,"link")));
  scroll.append(grid,title,tree,html("div","as-subtitle","Вкладки"),tabs);
  const tools=html("div","as-tools");
  tools.id="as-tools";
  pane.append(head,scroll,newTab,tools);
  let entries=[], drag=null, revision="",visible=false;
  const uid=()=>Services.uuid.generateUUID().toString();
  function safe(raw){
    if(/^[a-z][a-z0-9+.-]*:(?![0-9])/i.test(raw)&&!/^https?:\/\//i.test(raw))throw Error();
    const u=new URL(/^https?:\/\//i.test(raw)?raw:"https://"+raw);
    if(!/^https?:$/.test(u.protocol)||u.username||u.password||u.href.length>4096)throw Error();
    return u.href;
  }
  function load(){
    revision=prefs.getStringPref(key,"");
    entries=revision?JSON.parse(revision).filter(item=>!legacyLinks.some(([name,url],n)=>
      item.id==="pin"+n&&item.parent==="pins"&&item.name===name&&item.url===url)):[];
    render();
  }
  function save(list){
    const value=JSON.stringify(list);
    if(new TextEncoder().encode(value).length>950000){
      Services.prompt.alert(window,"AERIS","Недостаточно места в списке. Удалите ненужные ссылки.");return false;
    }
    prefs.setStringPref(key,value);
    return true;
  }
  function descendants(id){
    const seen=new Set([id]);
    for(const parent of seen)for(const e of entries)if(e.parent===parent)seen.add(e.id);
    return seen;
  }
  function edit(entry,type,parent="root"){
    const base=revision;
    const link=type==="link";
    const page=gBrowser.currentURI;
    const fromTab=link && ["http","https"].includes(page.scheme);
    const name=el("as-name"),url=el("as-url"),select=el("as-parent");
    el("as-error").textContent="";
    el("as-caption").textContent=entry?"Изменить":link?"Сохранить страницу":"Новая папка";
    name.value=entry?.name??(fromTab?gBrowser.selectedTab.label.slice(0,96):"");
    url.value=entry?.url??(fromTab?page.spec:"");
    el("as-address").hidden=!link;url.required=link;url.disabled=!link;
    select.replaceChildren();
    function option(id,label){
      const o=html("option","",label);o.value=id;select.append(o);
    }
    option("root","Сохранённые");
    if(link)option("pins","Закреплённые плитки");
    const blocked=entry?descendants(entry.id):new Set();
    function folders(id,prefix){
      for(const row of entries.filter(t=>t.type==="folder"&&t.parent===id&&!blocked.has(t.id))){
        option(row.id,prefix+row.name);folders(row.id,prefix+row.name+" / ");
      }
    }
    folders("root","");
    select.value=entry?.parent??parent;
    el("as-delete").hidden=!entry;
    el("as-delete").onclick=()=>{
      if(!entry||base!==revision){editor.close();return}
      const before=entries.slice();
      if(!save(entries.filter(t=>!blocked.has(t.id))))return;
      editor.close();
      const after=revision;
      message(link?"Ссылка удалена":"Папка удалена",()=>{
        if(after!==revision)return message("Список уже изменён");
        if(save(before))message("Восстановлено");
      });
    };
    el("as-form").onsubmit=e=>{
      e.preventDefault();
      if(revision!==base){el("as-error").textContent="Список изменился. Откройте редактор снова.";return}
      if(!name.value.trim()){el("as-error").textContent="Укажите название.";return}
      const record={...entry,id:entry?.id||uid(),name:name.value.trim(),type,parent:select.value};
      if(link){
        try{record.url=safe(url.value.trim())}catch{el("as-error").textContent="Проверьте адрес. Допустимы только HTTP и HTTPS без пароля.";return}
      }
      const list=entries.map(t=>t.id===record.id?record:t.id===record.parent?{...t,folded:false}:t);
      if(!entry)list.push(record);
      if(save(list))editor.close();
    };
    editor.showModal();name.focus();name.select();
  }
  el("as-cancel").onclick=()=>editor.close();
  function icon(url,name){
    const box=html("span","as-icon",name.slice(0,1).toUpperCase());
    let host;
    try{host=new URL(url).hostname.replace(/^www\./,"")}catch{return box}
    if(Object.hasOwn(aerisMarks,host)){
      if(host==="kwork.ru")box.style.backgroundColor="white";
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("viewBox","0 0 66 66");
      svg.innerHTML=aerisMarks[host];box.replaceChildren(svg);
    }else{
      const img=html("img");
      img.alt="";
      img.onload=()=>{
        if(img.naturalWidth)img.style.maxWidth=img.style.maxHeight=img.naturalWidth+"px";
        box.replaceChildren(img);
      };
      img.src=/^https?:\/\//i.test(url)?"page-icon:"+url.split("#")[0]+"#size="+Math.ceil(32*devicePixelRatio):"chrome://branding/content/icon64.png";
    }
    return box;
  }
  // A native tab keeps origin indicators, permissions and process isolation intact.
  let preview=null, pending=0;
  function finishPeek(close=false,immediate=false){
    pending++;
    if(!preview)return;
    const state=preview;
    const {tab,box,bar,shade,origin}=state;
    if(close&&!immediate&&!reduced.matches){
      if(state.timer)return;
      box.setAttribute("aeris-peek","closing");
      state.timer=setTimeout(()=>{if(preview===state)finishPeek(true,true)},170);
      return;
    }
    clearTimeout(state.timer);
    shade.remove();
    preview=null;
    bar.remove();
    box.removeAttribute("aeris-peek");
    if(close&&tab.isConnected&&!tab.closing){
      if(gBrowser.selectedTab===tab&&origin.isConnected&&!origin.closing&&!origin.hidden)
        gBrowser.selectedTab=origin;
      gBrowser.removeTab(tab);
    }
  }
  window.aerisPeekLink=(href,params)=>peek(href,params);
  async function peek(href,params=null){
    if(preview)finishPeek(true,true);
    const origin=gBrowser.selectedTab,request=++pending;
    const shade=html("div","ap-shade");
    shade.onclick=()=>finishPeek(true);
    // Keep only a low resolution blurred frame in this window.
    try{
      const browser=origin.linkedBrowser;
      const scale=Math.min(.25,480/Math.max(1,browser.clientWidth));
      const frame=await browser.browsingContext.currentWindowGlobal.drawSnapshot(null,scale,"#20232c");
      try{
        if(request!==pending||window.closed)return;
        const canvas=html("canvas");
        canvas.width=frame.width;canvas.height=frame.height;
        const ctx=canvas.getContext("2d");
        ctx.filter="blur(4px)";
        ctx.drawImage(frame,0,0);
        shade.append(canvas);
      }finally{frame.close()}
    }catch{}
    if(request!==pending||origin!==gBrowser.selectedTab||origin.closing||window.closed)return;
    let tab;
    if(params){
      // Preserve origin, referrer policy, containers and the normal navigation checks.
      window.openLinkIn(href,"tab",{
        ...params,inBackground:false,
        resolveOnNewTabCreated:browser=>{tab=gBrowser.getTabForBrowser(browser)}
      });
      if(!tab)return;
    }else tab=gBrowser.addTab(href,{
      triggeringPrincipal:Services.scriptSecurityManager.createNullPrincipal({}),
      userContextId:origin.userContextId,ownerTab:origin
    });
    gBrowser.selectedTab=tab;
    const box=tab.linkedBrowser.closest(".browserContainer");
    if(!box)return;
    const bar=html("div","ap-bar");
    bar.append(html("strong","","AERIS Peek"),
      action("Оставить открытой","В обычную вкладку",()=>finishPeek()),
      action("Закрыть просмотр · Esc","×",()=>finishPeek(true)));
    preview={tab,box,bar,origin,shade};
    box.setAttribute("aeris-peek","true");
    box.prepend(shade,bar);
  }
  gBrowser.tabContainer.addEventListener("TabSelect",()=>{
    pending++;
    if(preview&&gBrowser.selectedTab!==preview.tab)finishPeek();
  });
  for(const name of ["TabClose","TabPinned","TabMove"]){
    gBrowser.tabContainer.addEventListener(name,e=>{
      if(e.target===preview?.tab)finishPeek();
    });
  }
  window.addEventListener("keydown",event=>{
    if(!preview||event.key!=="Escape"||event.defaultPrevented||
       document.fullscreenElement||document.querySelector("panel[panelopen],dialog[open],browser[tabDialogShowing]")||
       gURLBar.view.isOpen||gBrowser.selectedBrowser!==document.activeElement)return;
    event.preventDefault();
    finishPeek(true);
  },true);
  function open(entry,event){
    if(!/^https?:\/\//i.test(entry.url))return;
    const href=safe(entry.url);
    if(event.shiftKey){peek(href);return}
    const existing=Array.from(gBrowser.visibleTabs).find(t=>t.linkedBrowser.currentURI.spec===href);
    if(existing&&!event.ctrlKey&&!event.metaKey){gBrowser.selectedTab=existing;return}
    const tab=gBrowser.addTab(href,{triggeringPrincipal:Services.scriptSecurityManager.createNullPrincipal({})});
    if(!event.ctrlKey&&!event.metaKey)gBrowser.selectedTab=tab;
  }
  // Only accept tabs owned by this browser window. Never read arbitrary drop text.
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const hint=html("div","as-hint");
  hint.setAttribute("role","status");pane.append(hint);
  const ghost=html("div","as-ghost");
  ghost.hidden=true;document.documentElement.querySelector("body").append(ghost);
  const zones=new WeakMap();
  let active=null,source=null,point=null,scrollFrame=0,scrollSpeed=0,noticeTimer=0,blockClick=false;
  function message(text,undo){
    clearTimeout(noticeTimer);
    hint.textContent=text;hint.classList.add("as-notice");
    if(undo)hint.append(action("Отменить удаление","Отменить",undo,"as-undo"));
    noticeTimer=setTimeout(()=>{hint.classList.remove("as-notice");hint.replaceChildren()},undo?8000:1700);
  }
  function tabData(tab){
    const uri=tab?.linkedBrowser?.currentURI;
    if(!uri||!["http","https"].includes(uri.scheme)||uri.userPass||uri.spec.length>4096)return null;
    return {type:"link",name:(tab.label||uri.host).slice(0,96),id:uid(),url:uri.spec};
  }
  function target(node,parent,before=null){
    zones.set(node,{parent,before});
  }
  function clearMark(){
    active?.classList.remove("as-over","as-before","as-after");
    active=null;
  }
  function reset(){
    clearMark();
    pane.classList.remove("as-dragging");source?.classList.remove("as-origin");
    drag=null;source=null;point=null;ghost.hidden=true;
    cancelAnimationFrame(scrollFrame);scrollFrame=0;scrollSpeed=0;
  }
  function begin(data,node){
    if(!data)return;
    drag=data;source=node;source?.classList.add("as-origin");
    pane.classList.add("as-dragging");
    hint.classList.remove("as-notice");
    clearTimeout(timer);timer=0;
  }
  function autoScroll(){
    scrollFrame=0;
    if(!drag||!scrollSpeed)return;
    const old=scroll.scrollTop;
    scroll.scrollTop+=scrollSpeed;
    if(old!==scroll.scrollTop)scrollFrame=requestAnimationFrame(autoScroll);
  }
  function hover(x,y){
    const rect=scroll.getBoundingClientRect();
    scrollSpeed=x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom?
      (y<rect.top+34?-9:y>rect.bottom-34?9:0):0;
    if(scrollSpeed&&!scrollFrame)scrollFrame=requestAnimationFrame(autoScroll);
    let node=document.elementFromPoint(x,y);
    while(node&&!zones.has(node))node=node.parentElement;
    if(!node||!drag){clearMark();return null}
    const {parent,before}=zones.get(node);
    if(before===drag.id||parent===drag.id||drag.type==="folder"&&(parent==="pins"||descendants(drag.id).has(parent))){
      clearMark();return null;
    }
    const box=node.getBoundingClientRect();
    const after=before && (parent==="pins"?x>box.left+box.width/2:y>box.top+box.height/2);
    if(active!==node){clearMark();active=node;node.classList.add("as-over")}
    node.classList.toggle("as-before",!!before&&!after);
    node.classList.toggle("as-after",!!after);
    return {parent,before,after};
  }
  function dropAt(x,y){
    const dest=hover(x,y),item=drag;
    reset();
    if(!dest||!item)return;
    const {parent,before,after}=dest;
    const duplicate=item.type==="link"&&entries.find(t=>t.parent===parent&&t.url===item.url&&t.id!==item.id);
    if(duplicate){message("Уже сохранено здесь");return}
    const list=entries.filter(t=>t.id!==item.id).map(t=>t.id===parent?{...t,folded:false}:t);
    const idx=list.findIndex(t=>t.id===before);
    list.splice(idx<0?list.length:idx+Number(!!after),0,{...item,parent});
    if(save(list)){
      const row=Array.from(pane.querySelectorAll("[data-saved]")).find(n=>n.dataset.saved===item.id);
      if(row&&!reduced.matches)row.animate([{transform:"scale(.92)",opacity:.4},{transform:"scale(1)",opacity:1}],{duration:230,easing:"ease-out"});
      message(parent==="pins"?"Закреплено":parent==="root"?"Сохранено":"В папке «"+list.find(t=>t.id===parent)?.name+"»");
    }
  }
  // Pointer capture keeps a drag alive over button labels, icons and scroll boundaries.
  function movable(row,make){
    row.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary||e.target.closest(".as-mini"))return;
      point={x:e.clientX,y:e.clientY,id:e.pointerId};
    };
    row.onpointermove=e=>{
      if(!point||point.id!==e.pointerId||!(e.buttons&1))return;
      if(!drag){
        if(Math.hypot(e.clientX-point.x,e.clientY-point.y)<5)return;
        const data=make();if(!data){reset();return}
        try{row.setPointerCapture(e.pointerId)}
        catch(error){if(error.name!=="NotFoundError")throw error}
        begin(data,row);ghost.textContent=data.name;ghost.hidden=false;
      }
      ghost.style.transform="translate3d("+Math.min(e.clientX+13,window.innerWidth-195)+"px,"+(e.clientY+12)+"px,0)";
      hover(e.clientX,e.clientY);
    };
    row.onpointerleave=()=>{if(!drag)point=null};
    row.onpointerup=e=>{
      if(!point||point.id!==e.pointerId)return;
      if(!drag){point=null;return}
      blockClick=true;setTimeout(()=>blockClick=false,0);
      dropAt(e.clientX,e.clientY);
    };
    row.onpointercancel=reset;
    row.onlostpointercapture=()=>{if(point)reset()};
  }
  pane.addEventListener("click",e=>{if(blockClick){e.preventDefault();e.stopImmediatePropagation()}},true);
  pane.addEventListener("dragstart",e=>e.preventDefault());
  window.addEventListener("keydown",e=>{if(e.key==="Escape"&&drag)reset()},true);
  window.addEventListener("blur",e=>{if(e.target===window)reset()});
  gBrowser.tabContainer.addEventListener("dragstart",e=>{
    const tab=e.composedPath().find(n=>n?.localName==="tab"&&n.ownerDocument===document);
    if(!tab||!e.isTrusted||!visible)return;
    reset();begin(tabData(tab),null);
  },true);
  window.addEventListener("dragend",reset,true);
  pane.addEventListener("dragenter",e=>{if(drag&&!source)e.preventDefault()},true);
  pane.addEventListener("dragover",e=>{
    if(!drag||source)return;
    if(hover(e.clientX,e.clientY)){
      e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="copy";
    }
  },true);
  pane.addEventListener("dragleave",e=>{
    if(!pane.contains(e.relatedTarget)){clearMark();scrollSpeed=0}
  });
  pane.addEventListener("drop",e=>{
    if(!drag||source)return;
    e.preventDefault();e.stopPropagation();
    dropAt(e.clientX,e.clientY);
  },true);
  target(title,"root");target(tree,"root");target(grid,"pins");
  function saved(t,depth){
    const folder=t.type==="folder",pin=t.parent==="pins";
    const row=html("div",pin?"as-tile":"as-row");
    row.dataset.saved=t.id;
    movable(row,()=>t);
    target(row,folder?t.id:t.parent,folder?null:t.id);
    const change=()=>edit(t,t.type);
    row.oncontextmenu=e=>{e.preventDefault();change()};
    const b=action(t.name+(folder?"":"\n"+t.url),"",e=>{
      if(folder){
        // Saving rebuilds the tree. Carry the visible angle across rapid toggles.
        const from=getComputedStyle(b.querySelector(".as-arrow")).transform;
        if(!save(entries.map(v=>v.id===t.id?{...v,folded:!v.folded}:v)))return;
        const next=Array.from(tree.children).find(v=>v.dataset.saved===t.id)?.querySelector(".as-main");
        if(next&&e.detail===0)next.focus({preventScroll:true});
        if(next&&!reduced.matches&&!document.hidden){
          const arrow=next.querySelector(".as-arrow");
          arrow.animate([{transform:from},{transform:t.folded?"rotate(90deg)":"rotate(0deg)"}],
            {duration:185,easing:"cubic-bezier(.22,.8,.28,1)"});
        }
        if(t.folded&&!reduced.matches&&!document.hidden){
          const subtree=descendants(t.id);
          for(const child of tree.children)if(child.dataset.saved!==t.id&&subtree.has(child.dataset.saved))
            child.animate([{opacity:0,transform:"translateY(-5px)"},{opacity:1,transform:"none"}],{duration:170,easing:"ease-out"});
        }
      }
      else open(t,e);
    },"as-main");
    if(folder){
      b.setAttribute("aria-expanded",String(!t.folded));
      const arrow=document.createElementNS("http://www.w3.org/2000/svg","svg");
      arrow.setAttribute("class","as-arrow");
      arrow.setAttribute("viewBox","0 0 16 16");
      arrow.setAttribute("aria-hidden","true");
      const path=document.createElementNS(arrow.namespaceURI,"path");
      path.setAttribute("d","M6 3.75 10.25 8 6 12.25");
      arrow.append(path);
      b.append(arrow,html("span","as-folder"));
    }else{
      b.append(icon(t.url,t.name));
      b.title+="\nShift + клик · AERIS Peek";
      row.append(action("AERIS Peek · Быстрый просмотр","◉",()=>peek(safe(t.url)),"as-mini as-peek"));
    }
    row.append(b);
    if(!pin){
      row.style.paddingInlineStart=Math.min(depth,5)*11+"px";
      b.append(html("span","as-label",t.name));
      if(folder)row.append(action("Добавить страницу в папку","＋",()=>edit(null,"link",t.id),"as-mini"));
      tree.append(row);
    }else grid.append(row);
    row.append(action("Изменить "+t.name,"⋯",change,"as-mini"));
  }
  function render(){
    grid.replaceChildren();tree.replaceChildren();
    for(const t of entries.filter(v=>v.parent==="pins"))saved(t,0);
    grid.append(action("Добавить плитку","＋",()=>edit(null,"link","pins"),"as-add"));
    const children=new Map();
    for(const entry of entries){
      if(!children.has(entry.parent))children.set(entry.parent,[]);
      children.get(entry.parent).push(entry);
    }
    function walk(parent,depth){
      for(const t of children.get(parent)||[]){
        saved(t,depth);
        if(t.type==="folder"&&!t.folded)walk(t.id,depth+1);
      }
    }
    walk("root",0);
    if(!tree.childElementCount)tree.append(action("Создать папку","＋  Создать папку",()=>edit(null,"folder"),"as-empty"));
  }
  function drawTabs(){
    if(!visible||drag||point)return;
    const fragment=document.createDocumentFragment();
    for(const tab of gBrowser.visibleTabs){
      if(tab.closing)continue;
      const row=html("div","as-row");
      row.classList.toggle("as-active",tab.selected);
      const uri=tab.linkedBrowser.currentURI;
      if(["http","https"].includes(uri.scheme) && !uri.userPass && uri.spec.length<=4096){
        movable(row,()=>tabData(tab));
      }
      const label=tab.label||"Новая вкладка";
      const b=action(label,"",()=>gBrowser.selectedTab=tab,"as-main");
      b.append(icon(tab.linkedBrowser.currentURI.spec,label),html("span","as-label",label));
      if(tab.hasAttribute("soundplaying"))b.append(html("span","","♫"));
      row.append(b,action("Закрыть","×",()=>gBrowser.removeTab(tab),"as-mini"));
      fragment.append(row);
    }
    tabs.replaceChildren(fragment);
  }
  // Only the built-in wide start page can reserve space inside its wallpaper.
  const wide=matchMedia("(min-width: 1040px)");
  function layout(){
    const browser=gBrowser.selectedBrowser;
    const overlay=wide.matches && ["about:newtab","about:home"].includes(browser.currentURI.spec)
      && !document.documentElement.hasAttribute("inFullscreen") && browser.fullZoom===1;
    pane.toggleAttribute("data-overlay",overlay);
    pane.aerisShift=overlay&&visible?Math.max(112,Math.min(144,innerWidth*.1)):0;
    const global=browser.browsingContext?.currentWindowGlobal;
    if(["about:newtab","about:home"].includes(global?.documentURI?.spec)){
      global.getActor("AboutNewTab").sendAsyncMessage("AerisShift",pane.aerisShift);
    }
  }
  const progress={onLocationChange:layout};
  gBrowser.addProgressListener(progress);
  window.addEventListener("unload",()=>gBrowser.removeProgressListener(progress),{once:true});
  for(const name of ["resize","FullZoomChange","fullscreen"])window.addEventListener(name,layout);
  gBrowser.tabContainer.addEventListener("TabSelect",layout);
  let slide;
  function show(value,remember=true){
    const animate=remember&&!reduced.matches&&!document.hidden;
    const from=animate&&!pane.hidden?pane.getBoundingClientRect().left:0;
    if(slide){slide.onfinish=null;slide.cancel();slide=null}
    if(remember)prefs.setBoolPref("aeris.shelf.open",value);
    visible=value;
    layout();
    if(animate){
      const hidden=pane.hidden;
      pane.hidden=false;
      const width=pane.getBoundingClientRect().width;
      const start=hidden?-width:from-el("browser").getBoundingClientRect().left;
      const end=value?0:-width;
      // One moving edge drives both layout and rendering. Keep the right edge fixed.
      const frame=pane.hasAttribute("data-overlay")
        ? x=>({transform:"translateX("+x+"px)"})
        : x=>({marginLeft:x+"px"});
      slide=pane.animate([frame(start),frame(end)],{
        duration:Math.max(100,300*Math.abs(end-start)/Math.max(width,1)),
        easing:"cubic-bezier(.3,.08,.28,1)",fill:"both"
      });
      slide.onfinish=()=>{pane.hidden=!visible;slide.cancel();slide=null};
    }else pane.hidden=!value;
    toggle.setAttribute("aria-pressed",String(value));drawTabs();
  }
  toggle.addEventListener("command",()=>show(!visible));
  window.addEventListener("keydown",e=>{if(e.ctrlKey&&e.altKey&&e.code==="KeyS"){e.preventDefault();show(!visible)}});
  let timer=0;
  function refresh(e){
    if(!visible||timer||drag||point)return;
    if(e.type==="TabAttrModified"&&!e.detail.changed.some(v=>["label","image","soundplaying"].includes(v)))return;
    timer=setTimeout(()=>{timer=0;drawTabs()},80);
  }
  for(const name of ["TabOpen","TabClose","TabSelect","TabMove","TabAttrModified","TabShow","TabHide"])gBrowser.tabContainer.addEventListener(name,refresh);
  prefs.addObserver(key,load);
  window.addEventListener("unload",()=>prefs.removeObserver(key,load),{once:true});
  load();show(prefs.getBoolPref("aeris.shelf.open",false),false);
},{once:true});
