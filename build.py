from pathlib import Path
import branding
import io, struct, zipfile, shutil, sys, subprocess, os, json
ROOT = Path(__file__).resolve().parent
MAC = sys.platform == "darwin"
TEST = "--test" in sys.argv
OUT = ROOT / ("build-test" if TEST else "build")
APP = OUT / ("Aeris.app" if MAC else "runtime")
RES = APP / "Contents/Resources" if MAC else APP
EXE = APP / ("Contents/MacOS/firefox" if MAC else "firefox.exe")
CHROME = "chrome/browser/content/browser/"

def archive(data):
    # Mozilla optimized ZIP puts the directory before the entries.
    if data[4:8] == b"PK\x01\x02":
        end = data.find(b"PK\x05\x06")
        z = zipfile.ZipFile(io.BytesIO(data[:end+22]))
        z.fp = io.BytesIO(data)
        for item in z.infolist():
            item._end_offset = None
        return z
    return zipfile.ZipFile(io.BytesIO(data))

def patch(source, target, test):
    with archive(source.read_bytes()) as src, zipfile.ZipFile(target, "w") as dst:
        ui = CHROME + "browser.xhtml"
        redirect = "modules/AboutNewTabRedirector.sys.mjs"
        assert ui in src.namelist() and redirect in src.namelist()
        for item in src.infolist():
            content = branding.resource(item.filename,src.read(item))
            if item.filename == CHROME+"browser-commands.js":
                # Tag only the built-in new tab during its synchronous creation.
                key=b"openTrustedLinkIn(url, where, options);"
                assert content.count(key)==1
                content=content.replace(key,b'''window.aerisOpeningStart = url === "about:newtab" || url === "about:home";
          try { openTrustedLinkIn(url, where, options); }
          finally { delete window.aerisOpeningStart; }''',1)
            if item.filename == CHROME+"urlbar/UrlbarView.mjs":
                # Do not restore cached results or start a query just from focus.
                key=b"autoOpen({ event, suppressFocusBorder = true }) {"
                assert content.count(key)==1
                content=content.replace(key,key+b'''
    if (this.input.sapName === "urlbar" &&
        (!this.input.value.trim() || this.input.getAttribute("pageproxystate") === "valid")) {
      return false;
    }''',1)
            for actor,method,part in [("Child","handleEvent(event)","child"),("Parent","receiveMessage(message)","parent")]:
                if item.filename=="actors/AboutNewTab"+actor+".sys.mjs":
                    key=("async "+method+" {").encode()
                    assert key in content
                    if actor=="Child":
                        content=content.replace(key,b'''receiveMessage(message) {
    if(message.name!=="AerisShift") return super.receiveMessage(message);
    this.document?.documentElement?.style.setProperty("--shelf-shift",message.data+"px");
  }
  '''+key,1)
                    content=content.replace(key,key+b"\n"+(ROOT/(part+".inc")).read_bytes(),1)
            # Reuse Gecko's link processing after its security and gesture checks.
            if item.filename == "actors/ClickHandlerChild.sys.mjs":
                key=b"json.href = href;"
                assert content.count(key)==1
                content=content.replace(key,key+b"""
      json.aerisPeek = event.isTrusted && event.button === 0 && event.shiftKey &&
        !event.ctrlKey && !event.altKey && !event.metaKey && !node?.hasAttribute("download");""")
                content+=b"""
export class AerisPeekChild extends ClickHandlerChild {
  handleEvent(event) {
    if (!event.isTrusted || !event.cancelable || event.defaultPrevented ||
        event.button !== 0 || !event.shiftKey || event.altKey || event.ctrlKey || event.metaKey ||
        event.composedTarget?.isContentEditable) return;
    const [href,node] = lazy.BrowserUtils.hrefAndLinkNodeForClickEvent(event);
    if (!/^https?:[/][/]/i.test(href) || node?.hasAttribute("download")) return;
    if (this.document.documentURI.startsWith("about:") &&
        this.document.body?.classList.contains("editing")) return;
    if (this.handleClickEvent(event)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }
}
"""
                key=b'this.sendAsyncMessage("Content:Click", json);'
                assert content.count(key)==1
                content=content.replace(key,key+b" return true;")
            if item.filename == "actors/ClickHandlerParent.sys.mjs":
                content+=b"\nexport class AerisPeekParent extends ClickHandlerParent {}\n"
                key=b"window.openLinkIn(data.href, where, params);"
                assert content.count(key)==1
                content=content.replace(key,b"""
    if (data.aerisPeek && window.aerisPeekLink &&
        window.gBrowser?.selectedBrowser === browser &&
        this.browsingContext.currentWindowGlobal === this.manager &&
        (["http","https"].includes(browser.currentURI.scheme) ||
         ["about:newtab","about:home"].includes(browser.currentURI.spec)) &&
        /^https?:[/][/]/i.test(data.href)) {
      window.aerisPeekLink(data.href, params);
      return;
    }
    """+key)
            if item.filename == ui:
                assert b"</head>" in content
                content = content.replace(b"</head>", b'<link rel="stylesheet" href="chrome://browser/content/aeris.css"/><script src="chrome://browser/content/proxy.js"></script><link rel="stylesheet" href="chrome://browser/content/shelf.css"/><script src="chrome://browser/content/marks.js"></script><script src="chrome://browser/content/shelf.js"></script><script src="chrome://browser/content/aeris.js"></script><script src="chrome://browser/content/island.js"></script></head>')
                assert b"</html:body>" in content
                markup=(ROOT/"proxy.inc").read_text(encoding="utf-8-sig").encode()
                markup+=(ROOT/"shelf.inc").read_text(encoding="utf-8-sig").encode()
                content=content.replace(b"</html:body>",markup+b"</html:body>")
            if item.filename == redirect:
                start = content.index(b"  get defaultURL() {")
                end = content.index(b"  newChannel()", start)
                content = content[:start] + b'  get defaultURL() { return "chrome://browser/content/start.html"; }\n' + content[end:]
            dst.writestr(item.filename, content, compress_type=item.compress_type)
        for file in (ROOT / "src").iterdir():
            data = file.read_bytes()
            if file.name == "aeris.js" and test:
                data = data.replace(b'!b?.currentURI.schemeIs("https") || held.test(b.currentURI.host)', b'!b?.currentURI.schemeIs("data")')
                data = data.replace(b'const timer=setInterval', b'window.testRelease=release; const timer=setInterval')
                data += b"\n" + (ROOT / "smoke.js").read_bytes()
            if file.name == "start.js" and test:
                data += b'\nsetTimeout(()=>{persist();$("#settings").showPopover()},1300);setTimeout(()=>$("#settings").hidePopover(),5200);'
            dst.writestr(CHROME + file.name, data)

def build_glass():
    compiler=Path(os.environ["SystemRoot"])/"Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    subprocess.run([compiler,"/nologo","/target:winexe","/optimize+","/out:"+str(APP/"AerisGlass.exe"),ROOT/"glass.cs"],check=True)

def build(test=False):
    default = Path("/Applications/Firefox.app") if MAC else Path(os.environ["ProgramFiles"]) / "Mozilla Firefox"
    base = Path(os.getenv("FIREFOX_DIR", default))
    source = base / "Contents/Resources" if MAC else base
    version = (source / "application.ini").read_text().split("Version=")[1].splitlines()[0]
    print("Gecko", version)
    if version.split('.')[0] != "162":
        raise RuntimeError("This overlay targets Firefox 162.x")
    if APP.resolve().parent != OUT.resolve() or APP.is_symlink() or base.resolve() == APP.resolve():
        raise ValueError("Invalid output")
    if not (test and EXE.exists() and (RES/"application.ini").read_bytes()==(source/"application.ini").read_bytes()):
        shutil.copytree(base, APP, dirs_exist_ok=True, symlinks=MAC)
    patch(source / "browser/omni.ja", RES / "browser/omni.ja", test)
    branding.install(APP,RES,MAC)
    if sys.platform=="win32":
        build_glass()
    policy = RES / "distribution/policies.json"
    policy.parent.mkdir(exist_ok=True)
    obj = json.loads(policy.read_text(encoding="utf-8-sig")) if policy.exists() else {"policies":{}}
    obj["policies"].update(DisableTelemetry=True, DisableAppUpdate=True, DontCheckDefaultBrowser=True, OverrideFirstRunPage="", OverridePostUpdatePage="")
    obj["policies"].update(
        DisableFirefoxStudies=True, NetworkPrediction=False,
        SearchSuggestEnabled=False, SearchEngines={"Default":"DuckDuckGo"},
    )
    policy.write_text(json.dumps(obj),encoding="utf-8")
    if MAC:
        subprocess.run(["codesign","--force","--deep","--sign","-",APP],check=True)
    print(EXE)

def profile(path):
    path.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(ROOT/"prefs.js",path/"user.js")

if __name__ == "__main__":
    build("--test" in sys.argv)
    profile(ROOT/("test-profile2" if TEST else "profile"))
