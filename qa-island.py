import os,shutil,tempfile,zipfile,json,threading,subprocess
from smoke import Page,HTTPServer
from pathlib import Path
p=Path(tempfile.mkdtemp(prefix="qa-island-",dir=".")).resolve()
print(p,flush=True)
r=p/"runtime"
shutil.copytree("build/runtime",r)
profile=p/"qa"
profile.mkdir()
class LinkPage(Page):
    def do_GET(self):
        if self.path=="/file":
            import time
            self.send_response(200)
            self.send_header("Content-Length","1048576")
            self.end_headers()
            for i in range(64):
                self.wfile.write(bytes(16384))
                time.sleep(.095)
            return
        if self.path=="/sound":
            import io,wave,math,struct
            b=io.BytesIO()
            with wave.open(b,"wb") as w:
                w.setparams((1,2,8000,0,"NONE","NONE"))
                w.writeframes(b"".join(struct.pack("<h",int(55*math.sin(i*.18))) for i in range(8000))*20)
            self.send_response(200)
            self.send_header("Content-Type","audio/wav")
            self.send_header("Content-Length",str(len(b.getvalue())))
            self.end_headers()
            self.wfile.write(b.getvalue())
            return
        if self.path!="/":
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type","text/html")
        self.end_headers()
        self.wfile.write(b"""<!doctype html><title>Blue Hour / AERIS Radio</title><audio autoplay loop src="/sound"></audio>
        <script>
        const session=navigator.mediaSession;
        function track(i){
          const c=document.createElement("canvas");c.width=c.height=128;
          const g=c.getContext("2d"),grad=g.createLinearGradient(0,0,100,128);
          grad.addColorStop(0,i?"#f07":"#212472");grad.addColorStop(1,"#69cffd");
          g.fillStyle=grad;g.fillRect(0,0,128,128);g.fillStyle="#ffd6a2";g.beginPath();g.arc(77,42,22,0,7);g.fill();
          g.fillStyle="#132052";g.beginPath();g.moveTo(0,103);g.lineTo(48,58);g.lineTo(128,115);g.lineTo(128,128);g.lineTo(0,128);g.fill();
          session.metadata=new MediaMetadata({title:i?"Afterglow":"Blue Hour",artist:i?"June":"Nova",artwork:[{src:c.toDataURL(),sizes:"128x128",type:"image/png"}]});
        }
        session.setActionHandler("nexttrack",()=>track(1));session.setActionHandler("previoustrack",()=>track(0));track(0);
        </script>
        <style>body{margin:0}a{display:block;height:120px;background:#bdf}span{display:block;padding:36px}</style>
        <a href="/target"><span>Preview this link</span></a>
        <a target="_blank" href="/other"><span>New window link</span></a>
        <a href="/script" onclick="event.preventDefault();window.open(this.href)"><span>Script link</span></a>""")
server=HTTPServer(("127.0.0.1",0),LinkPage)
threading.Thread(target=server.serve_forever,daemon=True).start()
prefs={'media.autoplay.default':0,'browser.startup.windowsLaunchOnLogin.enabled':False,'aeris.shelf.open':True,'aeris.shelf.items':json.dumps([dict(type="link",id="qa",parent="root",name="QA",url=f"http://127.0.0.1:{server.server_port}/")]),'aeris.page':json.dumps(dict(layout=2,theme='glass',clock=True,links=[['QA',f'http://127.0.0.1:{server.server_port}/target']],read=[]))}
(profile/'user.js').write_bytes(Path('prefs.js').read_bytes()+('\n'+'\n'.join('user_pref('+json.dumps(k)+','+json.dumps(v)+');' for k,v in prefs.items())).encode())
guard='if(Services.env.get("AERIS_QA")==='+json.dumps(str(profile))+'){'
with zipfile.ZipFile("build/runtime/browser/omni.ja") as src,zipfile.ZipFile(r/"browser/omni.ja","w") as out:
 for i in src.infolist():
  b=src.read(i)
  if i.filename.endswith('/aeris.js'):
   b+=('\n;'+guard+Path("qa-island.js").read_text()+'}').encode()
  out.writestr(i,b)
import time
for attempt in range(int(os.getenv("QA_RUNS","1"))):
    proc=subprocess.Popen([r/'firefox.exe','-no-remote','-profile',profile,'-purgecaches','about:newtab'],env=dict(os.environ,AERIS_QA=str(profile)))
    import time
    for i in range(100):
     if (profile/'result.json').exists():break
     time.sleep(.5)
    print((profile/'result.json').read_text())
    (profile/'result.json').rename(profile/f"run-{attempt}.json")
    for i in range(40):
        if not (profile/'parent.lock').exists():break
        time.sleep(.15)
    time.sleep(1)
