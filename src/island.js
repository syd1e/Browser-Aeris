"use strict";
window.addEventListener("load",async()=>{
  if(document.documentElement.getAttribute("chromehidden")?.includes("toolbar"))return;
  await gBrowserInit.delayedStartupPromise;
  const mode=document.getElementById("aeris-mode");
  if(!mode||window.closed)return;
  const make=(tag,cls,text="")=>{
    const n=document.createElementNS("http://www.w3.org/1999/xhtml",tag);
    n.className=cls;n.textContent=text;return n;
  };
  const button=(cls,label,run)=>{
    const b=make("button",cls);
    b.title=label;b.setAttribute("aria-label",label);b.onclick=run;return b;
  };
  const glyph=(b,path)=>{
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 24 24");
    const p=document.createElementNS(svg.namespaceURI,"path");
    p.setAttribute("d",path);svg.append(p);b.replaceChildren(svg);
  };
  const panel=make("div","");panel.id="aeris-island-panel";
  panel.setAttribute("popover","auto");panel.setAttribute("aria-label","AERIS Island");
  const isOpen=()=>panel.matches(":popover-open");
  const pill=button("","AERIS Island",null);
  pill.popoverTargetElement=panel;
  pill.setAttribute("aria-expanded","false");
  const cover=()=>{
    const tile=make("span","ai-cover");
    glyph(tile,"M9 17V6L19 4V15M9 10L19 8M9 17a3 2.5 0 1 1-6 0a3 2.5 0 1 1 6 0M19 15a3 2.5 0 1 1-6 0a3 2.5 0 1 1 6 0");
    return tile;
  };
  const art=cover();
  pill.id="aeris-island";pill.hidden=true;
  pill.setAttribute("aria-controls",panel.id);
  const wave=make("span","ai-wave");
  for(let i=0;i<5;i++)wave.append(make("i",""));
  const label=make("span","ai-label"),ring=make("span","ai-ring","↓");
  const info=make("span","ai-info"),by=make("span","ai-artist");
  info.append(label,by);
  pill.append(art,info,wave,ring);
  document.documentElement.append(pill,panel);
  // Ratios of available travel keep the capsule reachable after resizing.
  const key="aeris.island.position";
  const clamp=(n,max)=>Math.max(0,Math.min(n,max));
  let saved=null,drag=null,suppress=false;
  try{
    const p=JSON.parse(Services.prefs.getStringPref(key,"null"));
    if(p&&[p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))saved=p;
  }catch{}
  function place(){
    if(!saved||!pill.offsetWidth)return;
    const dx=Math.max(0,innerWidth-pill.offsetWidth-16);
    const dy=Math.max(0,innerHeight-pill.offsetHeight-16);
    pill.style.inset=(8+Math.round(saved.y*dy))+"px auto auto "+(8+Math.round(saved.x*dx))+"px";
  }
  function alignPanel(){
    if(!saved||!isOpen())return;
    const r=pill.getBoundingClientRect();
    const below=r.top<innerHeight-r.bottom;
    const space=below?innerHeight-r.bottom:r.top;
    const left=8+clamp(r.left+(r.width-panel.offsetWidth)/2-8,innerWidth-panel.offsetWidth-16);
    panel.style.maxHeight=Math.max(48,space-18)+"px";
    panel.style.inset=(below?(r.bottom+10)+"px auto auto ":"auto auto "+(innerHeight-r.top+10)+"px ")+left+"px";
    panel.style.transformOrigin=(r.left+r.width/2-left)+"px "+(below?"top":"bottom");
  }
  const reflow=()=>{if(!drag){place();alignPanel()}};
  const observer=new ResizeObserver(reflow);
  observer.observe(pill);
  window.addEventListener("resize",reflow);
  window.addEventListener("unload",()=>observer.disconnect(),{once:true});
  panel.ontoggle=()=>{
    pill.setAttribute("aria-expanded",String(isOpen()));
    alignPanel();
  };
  pill.addEventListener("pointerdown",e=>{
    if(e.button!==0||!e.isPrimary)return;
    suppress=false;
    const r=pill.getBoundingClientRect();
    pill.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,previous:saved};
  });
  pill.addEventListener("pointermove",e=>{
    if(e.pointerId!==drag?.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!suppress){
      if(Math.hypot(dx,dy)<5)return;
      suppress=true;dismiss();pill.setAttribute("dragging","true");
    }
    const width=Math.max(1,innerWidth-pill.offsetWidth-16);
    const height=Math.max(1,innerHeight-pill.offsetHeight-16);
    saved={x:clamp(drag.left+dx-8,width)/width,y:clamp(drag.top+dy-8,height)/height};
    place();
  });
  function endDrag(e){
    if(e.pointerId!==drag?.id)return;
    if(suppress){
      if(e.type==="pointerup"){
        if(!PrivateBrowsingUtils.isWindowPrivate(window))
          Services.prefs.setStringPref(key,JSON.stringify(saved));
      }else{
        saved=drag.previous;
        if(!saved)pill.style.removeProperty("inset");
      }
      pill.removeAttribute("dragging");
    }
    drag=null;
    reflow();
  }
  for(const type of ["pointerup","pointercancel","lostpointercapture"])pill.addEventListener(type,endDrag);
  pill.addEventListener("click",e=>{
    if(suppress&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
    suppress=false;
  },true);

  const dismiss=()=>{if(isOpen())panel.hidePopover()};
  window.addEventListener("fullscreen",dismiss);
  document.addEventListener("fullscreenchange",dismiss);
  gBrowser.tabContainer.addEventListener("TabSelect",dismiss);
  const header=make("div","ai-head","AERIS Island");
  const close=button("ai-x","Свернуть",()=>panel.hidePopover());
  glyph(close,"M6 6L18 18M6 18L18 6");header.append(close);
  const media=make("div","ai-media"),items=make("div","ai-files");
  panel.append(header,media,items);
  const players=new Map(),files=new Map();
  const controller=t=>t.linkedBrowser?.browsingContext?.mediaController;
  const playing=t=>controller(t)?.isPlaying??t.hasAttribute("soundplaying");
  function showCover(tile,src){
    if(tile.artSrc===src)return;
    tile.artSrc=src;
    tile.querySelector("img")?.remove();
    if(!src)return;
    const img=make("img","");img.alt="";img.draggable=false;
    img.onerror=()=>img.remove();
    img.src=src;tile.append(img);
  }
  async function artwork(tab,images,signal){
    const rank=i=>Math.abs((parseInt(i.sizes)||512)-144);
    for(const {src} of [...images].sort((a,b)=>rank(a)-rank(b)).slice(0,3)){
      if(signal.aborted)return;
      if(/^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(src)&&src.length<2800000)return src;
      // Load site-supplied artwork under the page principal, without credentials.
      try{
        const principal=tab.linkedBrowser.contentPrincipal;
        const uri=Services.io.newURI(src);
        if(!principal?.isContentPrincipal||!uri.schemeIs("https")||uri.userPass)continue;
        const {NetUtil}=ChromeUtils.importESModule("resource://gre/modules/NetUtil.sys.mjs");
        const channel=NetUtil.newChannel({uri,loadingPrincipal:principal,
          securityFlags:Ci.nsILoadInfo.SEC_ALLOW_CROSS_ORIGIN_INHERITS_SEC_CONTEXT,
          contentPolicyType:Ci.nsIContentPolicy.TYPE_IMAGE});
        channel.loadFlags|=Ci.nsIRequest.LOAD_ANONYMOUS;
        const blob=await new Promise(resolve=>{
          const chunks=[];
          let bytes=0;
          const cancel=()=>channel.cancel(Cr.NS_BINDING_ABORTED);
          signal.addEventListener("abort",cancel,{once:true});
          channel.asyncOpen({
            onStartRequest(req){
              const c=req.QueryInterface(Ci.nsIChannel);
              if(!c.URI.schemeIs("https")||!/^image\/(png|jpe?g|webp|gif|avif)$/i.test(c.contentType)||c.contentLength>2097152)cancel();
            },
            onDataAvailable(req,stream,offset,count){
              if((bytes+=count)>2097152){cancel();return}
              const input=Cc["@mozilla.org/binaryinputstream;1"].createInstance(Ci.nsIBinaryInputStream);
              input.setInputStream(stream);
              chunks.push(input.readArrayBuffer?read(input,count):new Uint8Array(input.readByteArray(count)));
              function read(input,n){const buf=new ArrayBuffer(n);input.readArrayBuffer(n,buf);return buf}
            },
            onStopRequest(req,status){
              signal.removeEventListener("abort",cancel);
              resolve(Components.isSuccessCode(status)&&bytes?new Blob(chunks,{type:req.QueryInterface(Ci.nsIChannel).contentType}):null);
            }
          });
        });
        if(blob&&!signal.aborted)return URL.createObjectURL(blob);
      }catch{}
    }
    return "";
  }
  function clearCover(row){
    row.abort?.abort();
    if(row.src?.startsWith("blob:"))URL.revokeObjectURL(row.src);
    row.src="";
  }
  async function refreshTrack(t,row){
    const revision=++row.revision;
    let info;
    try{info=await row.ctrl.getMetadata()}catch{}
    if(players.get(t)!==row||revision!==row.revision)return;
    row.title=info?.title?.trim();
    row.artist=info?.artist?.trim()||"";
    const images=info?.artwork||[];
    const key=images.map(i=>i.src).join("\n");
    if(row.artKey===key){paint();return}
    row.artKey=key;
    clearCover(row);
    paint();
    const abort=row.abort=new AbortController();
    const src=await artwork(t,images,abort.signal);
    if(abort.signal.aborted){
      if(src?.startsWith("blob:"))URL.revokeObjectURL(src);
      return;
    }
    row.src=src;paint();
  }
  function paint(){
    if(window.closed)return;
    const tabs=[...players.keys()];
    const current=tabs.find(playing)||tabs[0];
    pill.hidden=!current&&!files.size;
    const track=players.get(current);
    showCover(art,track?.src);
    if(pill.hidden){if(isOpen())panel.hidePopover();return}
    art.hidden=wave.hidden=!current;
    wave.classList.toggle("ai-still",!current||!playing(current));
    ring.hidden=!files.size;
    const active=[...files.keys()];
    const percent=active.length&&active.every(d=>d.hasProgress)?
      Math.floor(active.reduce((sum,d)=>sum+d.progress,0)/active.length):null;
    ring.style.setProperty("--progress",(percent??22)+"%");
    by.textContent=track?.artist||"";
    label.textContent=current?(track.title||current.label):percent===null?"Загрузки":percent+"%";
    pill.title="AERIS Island · "+[label.textContent,by.textContent].filter(Boolean).join(" — ")+" · Перетащите для перемещения";
    pill.setAttribute("aria-label",pill.title);
    for(const [tab,row] of players){
      row.titleNode.textContent=row.title||tab.label;
      row.artistNode.textContent=row.artist;
      row.name.title=[row.titleNode.textContent,row.artist].filter(Boolean).join(" — ");
      showCover(row.tile,row.src);
      row.prev.disabled=!row.ctrl.supportedKeys.includes("previoustrack");
      row.next.disabled=!row.ctrl.supportedKeys.includes("nexttrack");
      const pause=playing(tab);
      if(row.pause!==pause){
        row.pause=pause;
        row.play.title=pause?"Пауза":"Воспроизвести";
        row.play.setAttribute("aria-label",row.play.title);
        glyph(row.play,pause?"M9 6V18M15 6V18":"M7 5L19 12L7 19Z");
      }
      if(row.muted!==tab.muted){
        row.muted=tab.muted;
        row.mute.title=tab.muted?"Включить звук":"Выключить звук";
        row.mute.setAttribute("aria-label",row.mute.title);
        glyph(row.mute,"M3 9H7L12 5V19L7 15H3Z "+(tab.muted?"M16 9L22 15M22 9L16 15":"M16 9Q19 12 16 15M19 6Q25 12 19 18"));
      }
    }
  }
  function forget(t){
    const row=players.get(t);
    if(!row)return;
    row.ctrl.removeEventListener("playbackstatechange",row.update);
    row.ctrl.removeEventListener("deactivated",row.update);
    row.ctrl.removeEventListener("metadatachange",row.metadata);
    row.ctrl.removeEventListener("supportedkeyschange",row.update);
    clearCover(row);
    row.node.remove();players.delete(t);
  }
  function sync(t){
    const ctrl=controller(t);
    if(t.closing||!ctrl||(!ctrl.isActive&&!t.hasAttribute("soundplaying"))){
      forget(t);paint();return;
    }
    if(players.get(t)?.ctrl!==ctrl){
      forget(t);
      const node=make("div","ai-row");
      const name=button("ai-name","Перейти к вкладке",()=>{panel.hidePopover();gBrowser.selectedTab=t});
      const play=button("ai-play","Пауза",()=>playing(t)?ctrl.pause("system-permanent"):ctrl.play());
      const mute=button("ai-mute","Переключить звук",()=>t.toggleMuteAudio());
      const update=()=>sync(t);
      ctrl.addEventListener("playbackstatechange",update);
      ctrl.addEventListener("deactivated",update);
      const titleNode=make("span","ai-label"),artistNode=make("span","ai-artist"),tile=cover();
      name.append(titleNode,artistNode);
      const controls=make("div","ai-controls");
      const prev=button("ai-prev","Предыдущий трек",()=>ctrl.prevTrack());
      const next=button("ai-next","Следующий трек",()=>ctrl.nextTrack());
      glyph(prev,"M5 5V19M19 5L8 12L19 19Z");
      glyph(next,"M19 5V19M5 5L16 12L5 19Z");
      controls.append(prev,play,next);
      const metadata=()=>refreshTrack(t,row);
      const row={node,name,play,mute,ctrl,update,titleNode,artistNode,tile,prev,next,metadata,revision:0,artist:"",muted:null};
      players.set(t,row);
      ctrl.addEventListener("metadatachange",metadata);
      ctrl.addEventListener("supportedkeyschange",update);
      node.append(tile,name,mute,controls);media.append(node);
      metadata();
    }
    paint();
  }
  gBrowser.tabContainer.addEventListener("TabAttrModified",e=>{
    if(e.detail.changed.some(k=>["soundplaying","muted","label","soundplaying-scheduledremoval"].includes(k)))sync(e.target);
  });
  gBrowser.tabContainer.addEventListener("TabClose",e=>{forget(e.target);paint()});
  for(const t of gBrowser.tabs)if(t.hasAttribute("soundplaying"))sync(t);
  const {Downloads}=ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
  const list=await Downloads.getList(PrivateBrowsingUtils.isWindowPrivate(window)?Downloads.PRIVATE:Downloads.PUBLIC);
  if(window.closed)return;
  function remove(d){
    if(files.has(d)){files.get(d).node.remove();files.delete(d);paint()}
  }
  function change(d){
    if(d.stopped){remove(d);return}
    if(!files.has(d)){
      const node=button("ai-file","Открыть загрузки",()=>{panel.hidePopover();document.getElementById("Tools:Downloads")?.doCommand()});
      const title=make("span","ai-label",PathUtils.filename(d.target.path));
      const amount=make("span","ai-amount"),track=make("span","ai-track");
      node.append(title,amount,track);items.append(node);
      files.set(d,{node,track,amount});
    }
    const row=files.get(d);
    row.amount.textContent=d.hasProgress?d.progress+"%":"…";
    row.track.style.setProperty("--progress",d.hasProgress?d.progress+"%":"20%");
    paint();
  }
  const view={onDownloadAdded:change,onDownloadChanged:change,onDownloadRemoved:remove};
  window.addEventListener("unload",()=>{
    list.removeView(view);
    for(const t of players.keys())forget(t);
  },{once:true});
  await list.addView(view);
},{once:true});
