from pathlib import Path
import re,struct,plistlib,shutil

ROOT=Path(__file__).resolve().parent
BRAND=ROOT/"brand"

def resource(name,data):
    # Keep the attribution of the linked original terms and reflect the locked telemetry policy.
    if name.endswith(("/preonboarding.ftl","/newtab/onboarding.ftl")) and name.startswith(("localization/ru/","localization/en-US/")):
        def notice(m):
            first=m.group().split(". ",1)[0].replace("{ -brand-product-name }","Firefox")
            note="В AERIS отправка данных диагностики и взаимодействия отключена." if "/ru/" in name else "Diagnostic and interaction data submission is disabled in AERIS."
            return first+". "+note
        return re.sub(r"(?m)^(?:preonboarding-subtitle|onboarding-refresh-terms-of-use-with-links) = .*",notice,data.decode()).encode()
    if name.endswith("/branding/brand.ftl"):
        return re.sub(rb"(?m)^(-brand-(?:shorter-name|short-name|shortcut-name|full-name|product-name)\s*= *)[^\r\n]*",rb"\g<1>AERIS",data)
    if name.endswith("/branding/brand.properties"):
        return re.sub(rb"(?m)^(brand(?:Shorter|Short|Full)Name\s*= *)[^\r\n]*",rb"\g<1>AERIS",data)
    if name.startswith("chrome/browser/content/branding/"):
        leaf=name.split("/")[-1]
        if leaf=="aboutDialog.css":return (BRAND/"about.css").read_bytes()
        if leaf.endswith("wordmark.svg"):return (BRAND/"wordmark.svg").read_bytes()
        if leaf=="about-logo.svg":return (BRAND/"mark.svg").read_bytes()
        if leaf=="document.ico":return (ROOT/"Aeris.ico").read_bytes()
        if leaf.startswith("icon") and leaf.endswith(".png"):return (BRAND/leaf).read_bytes()
        if leaf.startswith("about") and leaf.endswith(".png"):
            return (BRAND/("icon384.png" if "@2x" in leaf else "icon192.png")).read_bytes()
    if name.startswith("chrome/browser/") and name.endswith(("/firefox.svg","/firefox-view.svg")):
        return (BRAND/"mark.svg").read_bytes()
    if name.endswith("/browser/aboutDialog.xhtml"):
        data=data.replace(b'<vbox id="detailsBox">',b'<description id="aeris-description">AERIS 0.6 &#183; Gecko</description><vbox id="detailsBox">')
    return data

def install(app,res,mac):
    if mac:
        info=app/"Contents/Info.plist"
        params=plistlib.loads(info.read_bytes())
        params.update(CFBundleName="AERIS",CFBundleDisplayName="AERIS",CFBundleIconFile="Aeris.icns")
        params.pop("CFBundleIconName",None)
        info.write_bytes(plistlib.dumps(params))
        chunks=b""
        for code,size in [(b"icp4",16),(b"icp5",32),(b"icp6",64),(b"ic07",128),(b"ic08",256),(b"ic09",512),(b"ic10",1024)]:
            image=(BRAND/f"icon{size}.png").read_bytes()
            chunks+=code+struct.pack(">I",len(image)+8)+image
        (res/"Aeris.icns").write_bytes(b"icns"+struct.pack(">I",len(chunks)+8)+chunks)
    else:
        folder=res/"browser/chrome/icons/default"
        folder.mkdir(parents=True,exist_ok=True)
        for label in ["main-window","default","aboutDialog","places"]:
            shutil.copyfile(ROOT/"Aeris.ico",folder/(label+".ico"))
