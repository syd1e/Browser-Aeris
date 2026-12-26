const aerisTestHosts=new Set();
Services.obs.addObserver(channel=>{
 const uri=channel.QueryInterface(Ci.nsIHttpChannel).URI;
 if(uri.schemeIs("https")||uri.schemeIs("http"))aerisTestHosts.add(uri.host);
},"http-on-modify-request");
window.addEventListener("load",()=>setTimeout(async()=>{
 if(Array.from(Services.wm.getEnumerator("navigator:browser")).some(w=>w.aerisRunning))return;window.aerisRunning=true;
 const result={url:gBrowser.currentURI.spec,title:gBrowser.selectedBrowser.contentTitle,ui:!!document.getElementById("aeris-mode")};
 try{
   for(const [target,filename] of [[window,"shot.png"],[gBrowser.selectedBrowser,"page.png"]]){
   const snap=await target.browsingContext.currentWindowGlobal.drawSnapshot(null,1,"white");
   const canvas=document.createElementNS("http://www.w3.org/1999/xhtml","canvas");
   canvas.width=snap.width;canvas.height=snap.height;
   canvas.getContext("2d").drawImage(snap,0,0);
   await IOUtils.write(PathUtils.join(PathUtils.profileDir,filename),new Uint8Array(await (await new Promise(r=>canvas.toBlob(r))).arrayBuffer()));
   }
 }catch(e){result.error=String(e)}
 try{
   result.icon=Object.assign({},document.documentElement.dataset);
   result.caret=getComputedStyle(document.getElementById("urlbar-input")).textAlign;
   result.tools=Array.from(document.querySelectorAll("#as-tools > *"),n=>[n.id,n.getBoundingClientRect().width]);
   result.brand=Services.strings.createBundle("chrome://branding/locale/brand.properties").GetStringFromName("brandShortName");
   result.caption=document.title;
   const pane=document.getElementById("aeris-shelf");
   result.shelf=pane?.getBoundingClientRect()?.width;
   if(pane){
     result.tiles=pane.querySelectorAll(".as-tile").length;
     result.openTabs=pane.querySelectorAll(".as-tabs .as-row").length;
     try{
       const byId=id=>document.getElementById("as-"+id);
       const create=name=>{
         byId("name").value=name;
         byId("submit").click();
       };
       result.before=pane.querySelectorAll(".as-tree .as-row").length;
       if(!result.before){
         pane.querySelector(".as-add").click();
         byId("url").value="https://example.com";
         create("Test pin");
         pane.querySelector(".as-tile .as-mini").click();
         byId("delete").click();
         result.deleted=!pane.querySelector(".as-tile");
         pane.querySelector(".as-undo").click();
         result.undone=!!pane.querySelector(".as-tile");
         pane.querySelector(".as-folder-add").click();create("Work");
         pane.querySelector(".as-tree .as-row .as-mini").click();
         byId("url").value="https://example.org";
         create("Example");
       }
       result.after=pane.querySelectorAll(".as-tree .as-row").length;
       pane.querySelector(".as-tree .as-main").click();
       result.folded=pane.querySelectorAll(".as-tree .as-row").length;
       pane.querySelector(".as-tree .as-main").click();
     }catch(error){result.shelfError=String(error)}
   }
   result.captions=[];
   result.captionBackdrop=getComputedStyle(document.getElementById("nav-bar")).backgroundImage;
   const caption=()=>{
     const buttons=Array.from(document.querySelectorAll("#nav-bar .titlebar-button")).filter(n=>n.getBoundingClientRect().width);
     result.captions.push(buttons.map(n=>getComputedStyle(n,"::before").maskImage));
   };
   caption();
   if(!document.hidden){
     const initial=window.windowState;
     if(initial===window.STATE_NORMAL)window.maximize();else window.restore();
     await new Promise(resolve=>setTimeout(resolve,450));
     caption();
     if(initial===window.STATE_NORMAL)window.restore();else window.maximize();
     await new Promise(resolve=>setTimeout(resolve,450));
   }
   result.undo=typeof window.undoCloseTab;
   const box=document.querySelector("#nav-bar .titlebar-close").getBoundingClientRect();
   result.edge=[window.innerWidth-box.right,box.y,box.width,box.height];
   const {SearchService}=ChromeUtils.importESModule("moz-src:///toolkit/components/search/SearchService.sys.mjs");
   result.search=(await SearchService.getDefault()).name;
   result.backgroundHosts=[...aerisTestHosts];
   result.privacy={};
   for(const name of ["network.captive-portal-service.enabled","network.connectivity-service.enabled","dom.push.enabled","dom.push.connection.enabled","datareporting.healthreport.uploadEnabled","datareporting.usage.uploadEnabled","datareporting.policy.dataSubmissionEnabled","browser.search.suggest.enabled","privacy.trackingprotection.enabled","privacy.fingerprintingProtection","privacy.globalprivacycontrol.enabled","privacy.query_stripping.enabled","dom.security.https_only_mode","browser.safebrowsing.malware.enabled","app.shield.optoutstudies.enabled","network.prefetch-next"]){
     result.privacy[name]=Services.prefs.getBoolPref(name,null);
   }
   result.cookies=Services.prefs.getIntPref("network.cookie.cookieBehavior");
   result.category=Services.prefs.getStringPref("browser.contentblocking.category");
   result.store=typeof SessionStore;
   result.tabs=document.getElementById("tabbrowser-tabs").getAttribute("orient");
   result.compact=document.documentElement.hasAttribute("aeris-compact");
   document.getElementById("aeris-mode").dispatchEvent(new Event("command"));
   result.menu=document.getElementById("aeris-popup").childElementCount;
   result.controls=Array.from(document.querySelectorAll(".titlebar-buttonbox-container")).map(e=>[e.closest("toolbar")?.id,e.getBoundingClientRect().width]);
   result.undo=typeof document.getElementById("History:UndoCloseTab").doCommand;
   result.titlebar=document.documentElement.hasAttribute("tabsintitlebar");
   result.home=Services.prefs.getStringPref("browser.startup.homepage");
   result.height=document.getElementById("nav-bar").getBoundingClientRect().height;
   result.width=document.getElementById("aeris-mode").getBoundingClientRect().width;
   result.prepare=typeof gBrowser.prepareDiscardBrowser;
   const tab=gBrowser.addTrustedTab("data:text/html,<title>probe</title>",{inBackground:true});
   await new Promise(resolve=>setTimeout(resolve,1300));
   result.probeTitle=tab.label;
   result.active=tab.linkedBrowser.browsingContext?.isActive;
   await window.testRelease(0);
   await new Promise(resolve=>setTimeout(resolve,500));
   result.discarded=tab.hasAttribute("pending");
   document.getElementById("aeris-popup").hidePopup();
   AerisProxy.open();
   const dlg=document.getElementById("aeris-proxy-dialog");
   result.dialog=[dlg.open,dlg.offsetWidth,document.getElementById("ap-server").localName];
   dlg.close();
   const ps=Cc["@mozilla.org/network/protocol-proxy-service;1"].getService(Ci.nsIProtocolProxyService);
   const resolveRoute=spec=>new Promise((resolve,reject)=>{
     const {NetUtil}=ChromeUtils.importESModule("resource://gre/modules/NetUtil.sys.mjs");
     const ch=NetUtil.newChannel({uri:spec,loadUsingSystemPrincipal:true});
     ps.asyncResolve(ch,0,{onProxyAvailable(req,channel,info,status){
       if(!Components.isSuccessCode(status))reject(Error(status));
       else resolve(info?[info.type,info.host,info.port,info.flags,!!info.failoverProxy]:"direct");
     }});
   });
   result.routes=[];
   result.rejected=0;
   for(const [server,exceptions] of [["user:pw@host:80",""],["host:0",""],["host:8080","com"],["host:8080","*.example.org"]]){
     try{AerisProxy.apply(server,exceptions)}catch{result.rejected++}
   }
   AerisProxy.open();
   document.getElementById("ap-server").value="127.0.0.1:19876";
   document.getElementById("ap-apply").click();
   result.submit=AerisProxy.get().active&&!dlg.open;
   result.proxyLabel=document.getElementById("aeris-mode").getAttribute("label");

   for(const proxy of ["127.0.0.1:19876","socks5://127.0.0.1:19877"]){
     try {
       AerisProxy.apply(proxy,"skip.example.com");
       for(const url of ["https://protected.invalid/","http://protected.invalid/","https://skip.example.com/","https://www.skip.example.com/","https://noskip.example.com/"]){
         result.routes.push(await resolveRoute(url));
       }
       try{await fetch("https://proxy-check.invalid/",{signal:AbortSignal.timeout(2000)});}
       catch{result.routes.push(await resolveRoute("https://proxy-check.invalid/"))}
     }finally{if(AerisProxy.get().active)AerisProxy.apply(proxy,"",false)}
   }
   result.restored=!AerisProxy.get().active;
   result.modal=document.documentElement.hasAttribute("window-modal-open");
   const w=result.modal?OpenBrowserWindow():window;
   if(w!==window){
     for(let i=0;i<60&&!w.gBrowserInit?.delayedStartupFinished;i++)await new Promise(r=>setTimeout(r,150));
   }
   const gb=w.gBrowser;
   await new Promise(resolve=>setTimeout(resolve,1300));
   for(const [target,filename] of [[w,"clean.png"]]){
   const snap=await target.browsingContext.currentWindowGlobal.drawSnapshot(null,1,"white");
   const canvas=document.createElementNS("http://www.w3.org/1999/xhtml","canvas");
   canvas.width=snap.width;canvas.height=snap.height;
   canvas.getContext("2d").drawImage(snap,0,0);
   await IOUtils.write(PathUtils.join(PathUtils.profileDir,filename),new Uint8Array(await (await new Promise(r=>canvas.toBlob(r))).arrayBuffer()));
   }

   const arrow=w.document.querySelector(".as-arrow");
   const arrowState=()=>[arrow.getBoundingClientRect().width,arrow.getBoundingClientRect().height,w.getComputedStyle(arrow).strokeLinecap];
   result.arrow=arrowState();
   const arrowButton=()=>w.document.querySelector(".as-main[aria-expanded]");
   const direction=()=>w.getComputedStyle(arrowButton().querySelector(".as-arrow")).transform;
   result.expanded=direction();
   arrowButton().click();
   await new Promise(resolve=>setTimeout(resolve,240));
   result.collapsed=direction();
   arrowButton().click();
   await new Promise(resolve=>setTimeout(resolve,240));
   result.reopened=direction();
   const sel=s=>w.document.querySelector(s);
   const coords=n=>{const box=n.getBoundingClientRect();return [box.x+box.width/2,box.y+box.height/2]};
   const wait=ms=>new Promise(r=>setTimeout(r,ms));
   const surface=async()=>{
     const box=gb.selectedBrowser.closest(".browserContainer");
     const canvas=w.document.createElementNS("http://www.w3.org/1999/xhtml","canvas");
     canvas.width=canvas.height=1;
     const ctx=canvas.getContext("2d");
     const snap=await w.browsingContext.currentWindowGlobal.drawSnapshot(null,1,"transparent");
     ctx.drawImage(snap,-Math.floor(snap.width*.78),-Math.floor(snap.height*.65));
     return [gb.selectedBrowser.currentURI.scheme,w.getComputedStyle(box).opacity,ctx.getImageData(0,0,1,1).data[3]];
   };
   result.homeSurface=await surface();
   result.debug=[];
   result.overlay=sel("#aeris-shelf").hasAttribute("data-overlay");
   const pageWidth=()=>gb.selectedBrowser.getBoundingClientRect().width;
   result.widths=[pageWidth()];
   const stripHeight=()=>sel("#TabsToolbar").getBoundingClientRect().height;
   result.strip=[stripHeight()];
   const sample=gb.addTrustedTab("about:blank",{inBackground:true,skipAnimation:true});
   sample.label="AERIS";
   for(let i=0;i<2;i++){
     sel("#aeris-toggle").dispatchEvent(new w.Event("command"));
     await wait(300);
     result.widths.push(pageWidth());
     if(!i){
       await wait(550);
       result.strip.push(stripHeight());
       result.divider=w.getComputedStyle(gb.visibleTabs[0].querySelector(".tab-content"),"::after").width;
       result.geometry=["#TabsToolbar","#tabbrowser-arrowscrollbox",".tab-content",".tab-icon-stack",".tab-label-container",".tab-label"].map(s=>{
         const n=gb.selectedTab.querySelector(s)||sel(s),c=w.getComputedStyle(n),r=n.getBoundingClientRect();
         return [s,c.display,c.justifyContent,c.flex,r.y,r.height,r.x,r.width];
       });
       result.tabLayout=gb.visibleTabs.map(t=>[t,t.querySelector(".tab-label")].map(n=>{
         const r=n.getBoundingClientRect();return [r.x+r.width/2,r.width];
       }));
       const snap=await w.browsingContext.currentWindowGlobal.drawSnapshot(null,1,"white");
       const canvas=w.document.createElementNS("http://www.w3.org/1999/xhtml","canvas");
       canvas.width=snap.width;canvas.height=snap.height;
       canvas.getContext("2d").drawImage(snap,0,0);
       await IOUtils.write(PathUtils.join(PathUtils.profileDir,"tabs.png"),new Uint8Array(await (await new Promise(r=>canvas.toBlob(r))).arrayBuffer()));
     }
     result.debug.push(sel("#aeris-shelf").hidden);
     (result.animations??=[]).push([w.document.hidden,sel("#aeris-toggle").getAttribute("aria-pressed"),sel("#aeris-shelf").getAnimations().map(a=>a.playState)]);
   }
   const batch=Array.from({length:9},()=>gb.addTrustedTab("about:blank",{inBackground:true,skipAnimation:true}));
   await wait(500);
   result.burst=[gb.visibleTabs.length];
   for(const tab of batch.slice(1).reverse()){
     gb.removeTab(tab,{animate:true,byMouse:true});
     await wait(38);
   }
   gb.tabContainer._unlockTabSizing();
   await wait(850);
   result.burst.push(gb.visibleTabs.length,gb.visibleTabs.map(t=>Math.round(t.getBoundingClientRect().width)),gb.tabs.filter(t=>t.closing).length);
   gb.removeTab(batch[0],{animate:false});
   gb.removeTab(sample,{animate:false});
   await wait(350);
   result.strip.push(stripHeight());
   result.folder=w.getComputedStyle(sel(".as-folder")).backgroundImage;
   w.addEventListener("error",event=>result.debug.push(event.message));
   const drag=async(from,to)=>{
      const [x,y]=coords(from),[u,v]=coords(to);
      (result.hits??=[]).push([x,y,w.document.elementFromPoint(x,y)?.className?.toString()]);
      const send=(type,a,b)=>w.synthesizeMouseEvent(type,a,b,{identifier:w.windowUtils.DEFAULT_MOUSE_POINTER_ID,button:0,buttons:type==="mouseup"?0:1,clickCount:1,modifiers:0,inputSource:w.MouseEvent.MOZ_SOURCE_MOUSE},{isDOMEventSynthesized:true,isWidgetEventSynthesized:false,isAsyncEnabled:false});
      send("mousemove",x,y);send("mousedown",x,y);await wait(40);
      send("mousemove",x+8,y);await wait(60);send("mousemove",u,v);await wait(90);
      result.debug.push([!!sel(".as-dragging"),sel(".as-over")?.className]);
      send("mouseup",u,v);await wait(240);
   };
   const rows=()=>w.document.querySelectorAll(".as-tree .as-row").length;
   result.dragCounts=[rows()];
   await drag(sel(".as-tile .as-main"),sel(".as-tree .as-main"));
   result.dragCounts.push(rows());
   if(rows()>2)await drag(sel(".as-tree .as-row:last-child .as-main"),sel(".as-add"));
   result.dragCounts.push(rows());

   const testPage=gb.addTrustedTab(Services.prefs.getStringPref("aeris.testURL","https://aeris-drag.invalid/"),{inBackground:false});
   gb.selectedTab=testPage;
   await wait(1400);
   result.webTab=testPage.linkedBrowser.currentURI.scheme;
   result.webSurface=await surface();
   result.webWidths=[pageWidth()];
   const gap=()=>gb.selectedBrowser.getBoundingClientRect().left-sel("#aeris-shelf").getBoundingClientRect().right;
   result.gaps=[gap()];
   result.slideFrames=[];
   for(let i=0;i<2;i++){
     sel("#aeris-toggle").dispatchEvent(new w.Event("command"));
     const frames=[];
     for(let k=0;k<12;k++){
       const box=gb.selectedBrowser.getBoundingClientRect();
       frames.push([Math.round(box.width),Math.round(box.right),Math.round(gap())]);
       await wait(32);
     }
     result.slideFrames.push(frames);
     result.webWidths.push(pageWidth());
     result.gaps.push(gap());
   }
   const source=()=>sel(".as-tabs .as-active .as-main");
   await drag(source(),sel(".as-tree .as-main"));
   result.dragCounts.push(rows());
   result.initialPins=w.document.querySelectorAll(".as-tile").length;
   await drag(source(),sel(".as-add"));
   result.finalPins=w.document.querySelectorAll(".as-tile").length;
   gb.removeTab(testPage);
   const initialCount=gb.tabs.length;
   const t=gb.selectedTab;
   result.secondModal=w.document.documentElement.hasAttribute("window-modal-open");
   result.openFrames=[];
   gb.tabContainer.addEventListener("TabOpen",()=>{result.commandStart=w.aerisOpeningStart},{once:true});
   const frameState=()=>{
     const browser=gb.selectedBrowser;
     const box=browser.closest(".browserContainer");
     return [browser.currentURI.spec.slice(0,20),w.getComputedStyle(box).opacity,browser.hasAttribute("blank"),browser.hasAttribute("pendingpaint")];
   };
   w.document.querySelector("#aeris-new-tab").click();
   for(const delay of [0,20,35,60,90,245]){
     if(delay)await wait(delay);
     result.openFrames.push(frameState());
   }
   result.addTab=gb.tabs.length>initialCount;
   result.selectedNew=t!==gb.selectedTab;
   result.tabRows=w.document.querySelectorAll(".as-tabs .as-row").length;
   if(result.selectedNew)gb.removeTab(gb.selectedTab);
   const choose=sel("#as-search");
   const searchPanel=sel("#urlbar .searchmode-switcher-panel");
   result.searchChecks=[];
   sel("#aeris-search").click();
   result.lens=[w.gURLBar.focused,sel("#aeris-search").getBoundingClientRect().width,sel("#urlbar .searchmode-switcher").getBoundingClientRect().width];
   const bar=w.gURLBar;
   bar.value="";
   result.emptySearch=[bar.view.autoOpen({event:new w.MouseEvent("mousedown")})];
   await wait(350);
   result.emptySearch.push(bar.view.isOpen);
   bar.search("киного");
   await wait(450);
   result.typedSearch=bar.view.isOpen;
   result.searchStyle=[sel(".urlbarView-results").dataset.heading,sel("#aeris-search-hint")?.hidden,sel(".urlbarView-row")?.getAttribute("type")];
   {
     const snap=await w.browsingContext.currentWindowGlobal.drawSnapshot(null,1,"white");
     const canvas=w.document.createElementNS("http://www.w3.org/1999/xhtml","canvas");
     canvas.width=snap.width;canvas.height=Math.min(385,snap.height);
     canvas.getContext("2d").drawImage(snap,0,0);
     await IOUtils.write(PathUtils.join(PathUtils.profileDir,"search.png"),new Uint8Array(await (await new Promise(r=>canvas.toBlob(r))).arrayBuffer()));
   }
   bar.inputField.value="";
   bar.inputField.dispatchEvent(new w.InputEvent("input",{bubbles:true,inputType:"deleteContentBackward"}));
   await wait(350);
   result.emptySearch.push(bar.view.isOpen);
   bar.value="";
   bar.view.close();
   bar.blur();
   await wait(450);
   for(const kind of ["searchmode","localsearchmode"]){
     choose.click();
     await wait(550);
     const items=searchPanel.querySelectorAll('[data-action="'+kind+'"]');
     const check=[searchPanel.state,items.length,searchPanel.anchorNode?.id];
     result.searchChecks.push(check);
     if(items.length){
       items[kind==="searchmode"?1:0].click();
       await wait(400);
       check.push(w.gURLBar.searchMode?.engineName||w.gURLBar.searchMode?.source);
       w.gURLBar.searchMode=null;
       w.gURLBar.view.close();
     }
     if(searchPanel.state==="open")searchPanel.hidePopup();
     await wait(250);
   }
   result.menus=[];
   for(const id of ["PanelUI-menu-button","fxa-toolbar-menu-button"]){
     const node=sel("#"+id);
     node.dispatchEvent(new w.MouseEvent("mousedown",{button:0,bubbles:true}));
     await wait(450);
     const panels=Array.from(w.document.querySelectorAll("panel")).filter(p=>p.state==="open"||p.state==="showing");
     result.menus.push([id,panels.map(p=>p.id)]);
     for(const p of panels)p.hidePopup();
     await wait(250);
   }
   if(w!==window)w.close();
   result.state=Object.keys(JSON.parse(SessionStore.getTabState(gBrowser.selectedTab)));
 }catch(e){result.testError=String(e)}
 await IOUtils.writeJSON(PathUtils.join(PathUtils.profileDir,"result.json"),result);
 Services.startup.quit(Ci.nsIAppStartup.eForceQuit);
},4200),{once:true});


