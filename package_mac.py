"""Build the offline Mac installer from the official 162.0 ru disk image.
Requires Engine.dmg under mac-build with the macOS files extracted by 7-Zip
under mac-build/base/Firefox/Firefox.app. Does not read any user profiles.
"""
import base64, hashlib, plistlib, zipfile, shutil, struct
from pathlib import Path
import build, branding

root=build.ROOT
work=root/"mac-build"
source=work/"base/Firefox/Firefox.app/Contents"
scripts=root/"macos"
package=root/"release/AERIS-0.6.9-macOS.zip"
package.parent.mkdir(exist_ok=True)
expected="568c5171af1a308207b384b914d208f5c53af580ccac884b7730e0f43bf2e9bdba00b16d70a6756c43274513a633ae97a183928b1819bd5d061af47a113d7858"
dmg=work/"Engine.dmg"
assert hashlib.sha512(dmg.read_bytes()).hexdigest()==expected
exe=(source/"MacOS/firefox").read_bytes()
magic,count=struct.unpack_from(">II",exe)
assert magic==0xcafebabe and {struct.unpack_from(">I",exe,8+20*i)[0] for i in range(count)}=={0x1000007,0x100000c}
app=work/"overlay"
res=app/"Contents/Resources"
res.mkdir(parents=True,exist_ok=True)
meta=app/"Contents/Info.plist"
shutil.copyfile(source/"Info.plist",meta)
branding.install(app,res,True)
info=plistlib.loads(meta.read_bytes())
info.update(CFBundleIdentifier="local.aeris.browser",CFBundleGetInfoString="AERIS 0.6.9",CFBundleSignature="????",CFBundleShortVersionString="0.6.9")
for k,v in info.items():
    if k.endswith("UsageDescription") and isinstance(v,str): info[k]=v.replace("Firefox","AERIS")
info["LSEnvironment"].update(MOZ_NO_REMOTE="1")
assert info["CFBundleIconFile"]=="Aeris.icns" and "CFBundleIconName" not in info
meta.write_bytes(plistlib.dumps(info))
# Keep only runtime and device permissions, never the publisher's provisioning rights.
rights=work/"Runtime.plist"
rights.write_bytes(plistlib.dumps({"com.apple.security."+key:True for key in
    ("cs.allow-jit","cs.disable-library-validation","device.audio-input","device.camera")}))
icon=(res/"Aeris.icns").read_bytes()
assert icon[:4]==b"icns" and struct.unpack_from(">I",icon,4)[0]==len(icon)
for size in (16,32,64,128,256,512,1024):
    assert (root/f"brand/icon{size}.png").read_bytes() in icon
build.patch(source/"Resources/browser/omni.ja",work/"Interface.ja",False)
with zipfile.ZipFile(work/"Interface.ja") as z:
    assert z.testzip() is None
    for p in (root/"src").iterdir(): assert z.read(build.CHROME+p.name)==p.read_bytes()
    assert b"ap-form" in z.read(build.CHROME+"browser.xhtml")
    assert b"AERIS" in z.read("localization/ru/branding/brand.ftl")
payload={"Engine.dmg":dmg,"Engine.plist":meta,"Interface.ja":work/"Interface.ja","prefs.js":root/"prefs.js",
         "AERIS.icns":res/"Aeris.icns","Runtime.plist":rights,
         "policies.json":root/"build/runtime/distribution/policies.json"}
guide=(scripts/"Guide.html").read_text(encoding="utf-8-sig").replace("LOGO_DATA",base64.b64encode((root/"brand/icon128.png").read_bytes()).decode())
folder="AERIS 0.6.9/"
prefix=folder+"Установить AERIS.app/Contents/"
installer=dict(CFBundleIdentifier="local.aeris.installer",CFBundleName="Установить AERIS",CFBundleDisplayName="Установить AERIS",
               CFBundleExecutable="install",CFBundleIconFile="AERIS.icns",CFBundlePackageType="APPL",CFBundleVersion="69",
               CFBundleShortVersionString="0.6.9",CFBundleDevelopmentRegion="ru",LSMinimumSystemVersion=info["LSMinimumSystemVersion"])
with zipfile.ZipFile(package,"w") as out:
    def write(path,data,executable=False):
        entry=zipfile.ZipInfo(path)
        entry.create_system=3
        entry.date_time=(2026,12,17,7,0,0)
        entry.external_attr=(0o100755 if executable else 0o100644)<<16
        out.writestr(entry,data,compress_type=zipfile.ZIP_STORED if path.endswith(".dmg") else zipfile.ZIP_DEFLATED)
    write(folder+"Начните здесь.html",guide.encode())
    write(prefix+"Info.plist",plistlib.dumps(installer))
    write(prefix+"MacOS/install",(scripts/"install").read_bytes(),True)
    sums=[]
    for name,file in payload.items():
        data=file.read_bytes()
        sums.append(hashlib.sha256(data).hexdigest()+"  "+name)
        write(prefix+"Resources/"+name,data)
    write(prefix+"Resources/SHA256SUMS",("\n".join(sums)+"\n").encode())
with zipfile.ZipFile(package) as check:
    assert check.testzip() is None
    entry=check.getinfo(prefix+"MacOS/install")
    assert (entry.external_attr>>16)&0o111 and check.read(entry).startswith(b"#!/bin/bash\n")
    for line in check.read(prefix+"Resources/SHA256SUMS").decode().splitlines():
        sha,name=line.split("  ")
        assert hashlib.sha256(check.read(prefix+"Resources/"+name)).hexdigest()==sha
package.with_suffix(".zip.sha256").write_text(hashlib.sha256(package.read_bytes()).hexdigest()+"  "+package.name+"\n",encoding="ascii")
print(package,package.stat().st_size)
