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
await wait(3200);await shot("low");await wait(1800);await shot("high");result.page=Services.prefs.getStringPref("aeris.page");
const origin=gb.selectedTab;
clickLink(177,w.windowUtils.MODIFIER_SHIFT,237);
await wait(1000);
result.home=[gb.currentURI.spec,!!sel(".ap-bar"),gb.tabs.length];
if(sel(".ap-bar")){sel(".ap-bar button:last-child").click();await wait(450)}
sel(".as-tree .as-main").dispatchEvent(new MouseEvent("click",{shiftKey:true,bubbles:true}));
await wait(1200);await shot("peek");
w.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));
await wait(450);result.esc=gb.selectedTab===origin&&gb.tabs.length===1;
if(!result.esc)throw Error("Esc failed");
sel(".as-tree .as-peek").click();await wait(850);
const box=sel("[aeris-peek]").getBoundingClientRect(),page=gb.selectedBrowser.getBoundingClientRect(),bar=sel(".ap-bar").getBoundingClientRect();
result.geometry=[box,page,bar].map(r=>[r.x,r.y,r.width,r.height]);
const hit=document.elementFromPoint(box.left+6,box.top+box.height/2);
result.hit=hit.className;
if(hit.matches(".ap-shade"))hit.click();
await wait(400);
result.outside=gb.selectedTab===origin&&gb.tabs.length===1;

sel(".as-tree .as-peek").click();await wait(1100);
const before=gb.selectedBrowser.browsingContext.currentWindowGlobal;
sel(".ap-bar button").click();await wait(300);await shot("full");
result.same=before===gb.selectedBrowser.browsingContext.currentWindowGlobal;
try{result.actor=!!gb.selectedBrowser.browsingContext.currentWindowGlobal.getActor("AerisPeek")}catch(e){result.actor=String(e)}
const source=gb.selectedTab, start=gb.currentURI.spec;
function clickLink(y,mods,x=78){
  const r=gb.selectedBrowser.getBoundingClientRect();
  for(const type of ["mousemove","mousedown","mouseup"])
    w.synthesizeMouseEvent(type,r.x+x,r.y+y,{
      identifier:w.windowUtils.DEFAULT_MOUSE_POINTER_ID,button:0,buttons:type==="mousedown"?1:0,
      clickCount:1,modifiers:mods,inputSource:w.MouseEvent.MOZ_SOURCE_MOUSE
    },{isDOMEventSynthesized:true,isWidgetEventSynthesized:false,isAsyncEnabled:false});
}
const count=()=>Array.from(Services.wm.getEnumerator("navigator:browser")).length;
const initial=count();
for(const [y,path] of [[45,"target"],[165,"other"],[285,"script"]]){
  clickLink(y,w.windowUtils.MODIFIER_SHIFT);
  await wait(1100);
  result[path]=[gb.currentURI.spec,gb.tabs.length,!!sel(".ap-bar"),source.linkedBrowser.currentURI.spec];
  if(count()!==initial||!sel(".ap-bar")||gb.currentURI.spec!==start+path||gb.tabs.length!==3)throw Error("web peek "+path);
  await shot("web-"+path);
  sel(".ap-bar button:last-child").click();
  await wait(450);
  if(gb.selectedTab!==source||gb.tabs.length!==2)throw Error("return");
}
clickLink(45,0);
await wait(850);
result.normal=gb.currentURI.spec===start+"target"&&!sel(".ap-bar")&&gb.selectedTab===source;

}catch(e){result.error=String(e);result.logs=Services.console.getMessageArray().map(m=>m.message).filter(v=>/aeris|ClickHandler|registerWindowActor/i.test(v)).slice(-5)}
await IOUtils.writeJSON(PathUtils.join(PathUtils.profileDir,"result.json"),result);
Services.startup.quit(Ci.nsIAppStartup.eForceQuit);
},{once:true});

