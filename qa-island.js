window.addEventListener("load",async()=>{
if(Services.env.get("QA_OPENED")==="yes")return;
Services.env.set("QA_OPENED","yes");
await new Promise(r=>setTimeout(r,6200));
const w=OpenBrowserWindow();
for(let i=0;i<80&&!w.gBrowserInit?.delayedStartupFinished;i++)await new Promise(r=>setTimeout(r,100));
const document=w.document;
const wait=n=>new Promise(r=>setTimeout(r,n)),result={},sel=q=>document.querySelector(q),gb=w.gBrowser;
if(PathUtils.profileDir!==Services.env.get("AERIS_QA"))return;
async function shot(name){
const snap=await w.browsingContext.currentWindowGlobal.drawSnapshot(null,.65,"transparent");
const c=document.createElementNS("http://www.w3.org/1999/xhtml","canvas");
c.width=snap.width;c.height=snap.height;
const ctx=c.getContext("2d");ctx.drawImage(snap,0,0);
result[name]=[gb.selectedBrowser.contentTitle,gb.tabs.length,document.documentElement.dataset.glass,getComputedStyle(gb.selectedBrowser.closest(".browserContainer")).opacity,ctx.getImageData(c.width*.55,c.height*.65,1,1).data[3],!!sel(".ap-bar"),gb.selectedBrowser===document.activeElement];
await IOUtils.write(PathUtils.join(PathUtils.profileDir,name+".png"),new Uint8Array(await (await new Promise(r=>c.toBlob(r))).arrayBuffer()));
}
try{
await wait(1400);
const pill=sel("#aeris-island");
result.idle=pill.hidden;
sel(".as-tree .as-main").click();
await wait(2200);
const music=gb.selectedTab,ctrl=gb.selectedBrowser.browsingContext.mediaController;
result.keys=ctrl.supportedKeys;
try{const m=await ctrl.getMetadata();result.meta=JSON.stringify(m).slice(0,170);result.artist=m.artist;result.art=m.artwork?.[0]?.src?.slice(0,30)}catch(e){result.metaError=String(e)}
result.sound=[ctrl.isActive,ctrl.isAudible,ctrl.isPlaying,pill.hidden];
const {Downloads}=ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
const d=await Downloads.createDownload({source:gb.currentURI.spec+"file",target:PathUtils.join(PathUtils.profileDir,"Aurora.bin")});
const list=await Downloads.getList(Downloads.PUBLIC);
await list.add(d);
const done=d.start();
await wait(1000);
gb.selectedTab=gb.tabs[0];
await wait(500);
const rect=pill.getBoundingClientRect();
result.hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)?.closest("button")?.id;
await shot("capsule");
function mouse(type,x,y){
  w.synthesizeMouseEvent(type,x,y,{
    identifier:w.windowUtils.DEFAULT_MOUSE_POINTER_ID,button:0,buttons:type==="mouseup"?0:1,
    clickCount:1,modifiers:0,inputSource:w.MouseEvent.MOZ_SOURCE_MOUSE
  },{isDOMEventSynthesized:true,isWidgetEventSynthesized:false,isAsyncEnabled:false});
}
const initial=Services.prefs.getStringPref("aeris.island.position","");
result.start=[rect.x,rect.y,initial];
if(!initial){
  mouse("mousedown",rect.x+35,rect.y+20);
  mouse("mousemove",rect.x+15,rect.y-20);
  mouse("mousemove",385,132);
  mouse("mouseup",385,132);
  await wait(180);
}
const moved=pill.getBoundingClientRect();
result.moved=[moved.x,moved.y,Services.prefs.getStringPref("aeris.island.position",""),sel("#aeris-island-panel").matches(":popover-open")];
mouse("mousedown",moved.x+35,moved.y+20);
mouse("mouseup",moved.x+35,moved.y+20);
await wait(450);
const pop=sel("#aeris-island-panel").getBoundingClientRect();
result.panelBounds=[pop.x,pop.y,pop.right,pop.bottom];
result.open=sel("#aeris-island-panel").matches(":popover-open");
result.panel=[sel(".ai-amount")?.textContent,sel(".ai-name")?.textContent];
await shot("island");
const song=()=>[sel(".ai-name .ai-label").textContent,sel(".ai-name .ai-artist").textContent,sel(".ai-row img")?.naturalWidth,sel("#aeris-island img")?.naturalWidth];
result.song=song();
const first=sel(".ai-row img")?.src;
sel(".ai-next").click();await wait(450);result.next=song();result.changed=sel(".ai-row img")?.src!==first;
sel(".ai-prev").click();await wait(450);result.prev=song();
sel(".ai-play").click();await wait(800);
result.paused=[ctrl.isPlaying,ctrl.isAudible,sel(".ai-play")?.title];
sel(".ai-play").click();await wait(800);
result.resumed=ctrl.isPlaying;
sel(".ai-mute").click();await wait(300);result.muted=music.muted;
sel(".ai-name").click();await wait(250);result.selected=gb.selectedTab===music;
await done;await wait(350);result.finished=!sel(".ai-file");
gb.removeTab(music);await wait(600);result.hidden=pill.hidden;
}catch(e){result.error=String(e)}
result.logs=Services.console.getMessageArray().map(m=>m.message).filter(v=>/island|mediaController|PrivateBrowsingUtils/i.test(v)).slice(-4);
await IOUtils.writeJSON(PathUtils.join(PathUtils.profileDir,"result.json"),result);
Services.startup.quit(Ci.nsIAppStartup.eForceQuit);
},{once:true});
