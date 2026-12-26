"""Run Windows UI checks in an isolated profile against a loopback-only page."""
import json, threading, time, subprocess, tempfile
from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer
import build
class Page(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type","text/html")
        self.end_headers()
        self.wfile.write(b"<!doctype html><title>Aeris test</title>Local page")
    def log_message(self,*args):pass

if __name__=="__main__":
    subprocess.run(["python","build.py","--test"],check=True)
    folder=Path(tempfile.mkdtemp(prefix="test-profile-ui-",dir=build.ROOT))
    print(folder,flush=True)
    build.profile(folder)
    with HTTPServer(("127.0.0.1",0),Page) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        with (folder/"user.js").open("a") as out:
            out.write('\nuser_pref("aeris.shelf.open",true);\nuser_pref("aeris.testURL", "http://127.0.0.1:%s/");\n'%server.server_port)
        startup=subprocess.STARTUPINFO()
        startup.dwFlags|=subprocess.STARTF_USESHOWWINDOW
        startup.wShowWindow=subprocess.SW_HIDE
        exe=build.ROOT/"build-test/runtime/firefox.exe"
        proc=subprocess.Popen([exe,"-no-remote","-purgecaches","-profile",folder,"about:newtab"],startupinfo=startup)
        result=folder/"result.json"
        for _ in range(90):
            if result.exists():break
            time.sleep(.5)
        server.shutdown()
        data=json.loads(result.read_text(encoding="utf-8"))
        print({k:data.get(k) for k in ["tiles","widths","overlay","folder","url","title","edge","icon","debug","webTab","dragCounts","initialPins","finalPins","testError","addTab","selectedNew","restored"]})
        print(data.get("captions"),data.get("strip"))
        print({k:data.get(k) for k in ["homeSurface","webSurface","divider","burst","openFrames","commandStart"]})
        before,after,widths,closing=data["burst"]
        assert (before,after,closing)==(11,3,0) and max(widths)-min(widths)<=1
        assert data["divider"]=="1px" and data["webSurface"][1:]==["1",255]
        if data["icon"].get("glass")=="blur":
            assert float(data["homeSurface"][1])<1 and data["homeSurface"][2]<255
            assert data["commandStart"] and all(frame[1]==data["homeSurface"][1] for frame in data["openFrames"])
        if data["icon"].get("glass")=="blur":assert "linear-gradient" in data["captionBackdrop"]
        assert all(len(group)==3 and all("caption-" in icon for icon in group) for group in data["captions"])
        print({k:data.get(k) for k in ["caret","tools","menus","lens","searchChecks","deleted","undone","webWidths","shelfError"]})
        assert data["caret"]=="left" and data["deleted"] and data["undone"]
        assert data["lens"]==[True,26,0]
        print("Empty and typed:",data.get("emptySearch"),data.get("typedSearch"),data.get("searchStyle"))
        assert data["emptySearch"]==[False,False,False] and data["typedSearch"]
        assert data["searchStyle"][:2]==["Поиск в DuckDuckGo",False]
        assert len(data["searchChecks"])==2 and all(
            state=="open" and count>0 and anchor=="as-search" and mode is not None
            for state,count,anchor,mode in data["searchChecks"])
        assert len(data["menus"])==2 and all(menu[1] for menu in data["menus"])
        print("Sidebar gaps",data.get("gaps"))
        print("Frames",data.get("slideFrames"))
        for frames in data["slideFrames"]:
            assert len({r for _,r,_ in frames})==1 and all(abs(g)<=1 for _,_,g in frames)
        narrow,wide,restored=data["webWidths"]
        assert narrow==restored<wide and min(data["gaps"])>=-0.1
        assert len(data["tools"])==3 and all(t[1]>0 for t in data["tools"])
        assert data["strip"][0]==data["strip"][2]==0 and data["strip"][1]>0
        assert data["debug"][:2]==[True,False]
        if data["overlay"]:assert len(set(data["widths"]))==1
        assert data["tiles"]==0 and "folder.svg" in data["folder"]
        assert not data.get("testError") and data["icon"]["aerisIcon"]=="set" and data["icon"]["aerisGroup"]=="set"
        assert data["dragCounts"]==[2,3,2,3] and data["finalPins"]==data["initialPins"]+1
        assert data["selectedNew"] and data["restored"]
        assert data["expanded"]==data["reopened"]!=data["collapsed"] and data["arrow"]==[15,15,"round"]
