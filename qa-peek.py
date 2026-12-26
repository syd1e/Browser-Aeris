import os,shutil,tempfile,zipfile,json,threading,subprocess
from smoke import Page,HTTPServer
from pathlib import Path
p=Path(tempfile.mkdtemp(prefix="qa-glass-",dir=".")).resolve()
print(p,flush=True)
r=p/"runtime"
shutil.copytree("build/runtime",r)
profile=p/"qa"
profile.mkdir()
class LinkPage(Page):
    def do_GET(self):
        if self.path!="/":
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type","text/html")
        self.end_headers()
        self.wfile.write(b"""<!doctype html><title>Link source</title>
        <style>body{margin:0}a{display:block;height:120px;background:#bdf}span{display:block;padding:36px}</style>
        <a href="/target"><span>Preview this link</span></a>
        <a target="_blank" href="/other"><span>New window link</span></a>
        <a href="/script" onclick="event.preventDefault();window.open(this.href)"><span>Script link</span></a>""")
server=HTTPServer(("127.0.0.1",0),LinkPage)
threading.Thread(target=server.serve_forever,daemon=True).start()
prefs={'browser.startup.windowsLaunchOnLogin.enabled':False,'aeris.shelf.open':True,'aeris.shelf.items':json.dumps([dict(type="link",id="qa",parent="root",name="QA",url=f"http://127.0.0.1:{server.server_port}/")]),'aeris.page':json.dumps(dict(layout=2,theme='glass',clock=True,links=[['QA',f'http://127.0.0.1:{server.server_port}/target']],read=[]))}
(profile/'user.js').write_bytes(Path('prefs.js').read_bytes()+('\n'+'\n'.join('user_pref('+json.dumps(k)+','+json.dumps(v)+');' for k,v in prefs.items())).encode())
guard='if(Services.env.get("AERIS_QA")==='+json.dumps(str(profile))+'){'
with zipfile.ZipFile("build/runtime/browser/omni.ja") as src,zipfile.ZipFile(r/"browser/omni.ja","w") as out:
 for i in src.infolist():
  b=src.read(i)
  if i.filename.endswith('/aeris.js'):
   b+=('\n;'+guard+Path("qa-peek.js").read_text()+'}').encode()
  if i.filename.endswith('/start.js'):
   b+=b"""
if(document.querySelector("#links")) {
setTimeout(()=>{
  if($("#settings").matches(":popover-open"))$("#settings").hidePopover();
  const a=document.querySelector("#links a");if(a)a.style.cssText="position:fixed;left:15px;top:15px;width:140px;height:110px;z-index:99";
},4600);
setTimeout(()=>{if(data.clock&&ready){$("#edit").click();}},1500);
for(const [ms,v] of [[2500,0],[4200,35]])setTimeout(()=>{
 if(!$("#settings").matches(":popover-open"))return;
 const slider=$("#glass-level");slider.value=v;slider.dispatchEvent(new Event("input"));slider.dispatchEvent(new Event("change"));
},ms);
}"""
  out.writestr(i,b)
proc=subprocess.Popen([r/'firefox.exe','-no-remote','-profile',profile,'-purgecaches','about:newtab'],env=dict(os.environ,AERIS_QA=str(profile)))
import time
for i in range(100):
 if (profile/'result.json').exists():break
 time.sleep(.5)
print((profile/'result.json').read_text())
