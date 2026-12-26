"""Package the verified production overlay without copying any user profile."""
import hashlib, os, struct, subprocess, zipfile
from pathlib import Path
import build

root=build.ROOT
runtime=root/"build/runtime"
release=root/"release"
release.mkdir(exist_ok=True)
archive=release/"AERIS-0.7.7-Windows-x64.zip"
exe=(runtime/"firefox.exe").read_bytes()
assert struct.unpack_from("<H",exe,struct.unpack_from("<I",exe,60)[0]+4)[0]==0x8664
with zipfile.ZipFile(runtime/"browser/omni.ja") as ui:
    for file in (root/"src").iterdir():
        assert ui.read(build.CHROME+file.name)==file.read_bytes()
compiler=Path(os.environ["SystemRoot"])/"Microsoft.NET/Framework64/v4.0.30319/csc.exe"
launcher=root/"build/Portable.exe"
subprocess.run([compiler,"/nologo","/target:winexe","/define:PORTABLE","/win32icon:Aeris.ico","/out:"+str(launcher),"launcher.cs"],cwd=root,check=True)
exclude={"updated","uninstall","installation_dir_layout","install.log","installation_telemetry.json",
         "update_telemetry.json","maintenanceservice_installer.exe","maintenanceservice.exe","postSigningData"}
with zipfile.ZipFile(archive,"w",zipfile.ZIP_DEFLATED,compresslevel=2) as z:
    z.write(launcher,"AERIS/AERIS.exe")
    z.write(root/"prefs.js","AERIS/profile/user.js")
    z.writestr("AERIS/Прочитайте меня.txt",("""AERIS 0.7.7 · Windows x64

Распакуйте папку целиком в доступный для записи каталог и откройте AERIS.exe.
Профиль с историей и паролями хранится рядом в папке profile. Не передавайте её другим людям.
При обновлении сохраните копию старого профиля отдельно.
Автообновление движка отключено. Устанавливайте новые сборки вручную.
В основе Mozilla Firefox 162.0 с изменённым интерфейсом. Лицензии — about:license.
Исходный движок https://archive.mozilla.org/pub/firefox/releases/162.0/source/
""").encode("utf-8-sig"))
    for f in sorted(runtime.rglob("*")):
        rel=f.relative_to(runtime)
        if rel.parts[0] in exclude or not f.is_file():continue
        assert f.resolve().is_relative_to(runtime.resolve())
        z.write(f,"AERIS/build/runtime/"+rel.as_posix())
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert [n for n in z.namelist() if n.startswith("AERIS/profile/")]==["AERIS/profile/user.js"]
    assert all(Path(n).name not in {"cookies.sqlite","logins.json","places.sqlite","prefs.js"} for n in z.namelist())
archive.with_suffix(".zip.sha256").write_text(hashlib.sha256(archive.read_bytes()).hexdigest()+"  "+archive.name+"\n",encoding="ascii")
print(archive,archive.stat().st_size)
