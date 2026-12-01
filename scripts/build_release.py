import hashlib, json, re, subprocess, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
EXT,DIST=ROOT/"extension",ROOT/"dist"
FILES=["manifest.json","worker.js","popup.html","popup.css","popup.js","update.js","audio.html","audio-copy.mjs","audio-offscreen.mjs","mediabunny.mjs","MEDIABUNNY-LICENSE.txt",*[f"icons/icon{s}.png" for s in (16,32,48,128)]]
DOCS=["README.md","docs/download-button.svg",*[f"docs/screenshots/{n}.png" for n in ("install-controls","download-settings","download-controls","check-updates","reload-extension","active-download-queue")]]
version=json.loads((EXT/"manifest.json").read_text())["version"]
assert re.fullmatch(r"\d+(?:\.\d+){1,3}",version)
for n in FILES: assert (EXT/n).is_file(),n
for n in ("worker.js","popup.js","update.js","audio-copy.mjs","audio-offscreen.mjs"):
    subprocess.run(["node","--check",str(EXT/n)],check=True)
DIST.mkdir(exist_ok=True)
target=DIST/f"ICAI-Lecture-Downloader-{version}.zip"
with zipfile.ZipFile(target,"w",zipfile.ZIP_DEFLATED) as z:
    for n in FILES+DOCS:
        info=zipfile.ZipInfo("icai-lecture-downloader/"+n,(2020,1,1,0,0,0))
        info.compress_type=zipfile.ZIP_DEFLATED
        z.writestr(info,((ROOT if n in DOCS else EXT)/n).read_bytes())
with zipfile.ZipFile(target) as z:
    assert z.testzip() is None
    assert set(z.namelist())=={"icai-lecture-downloader/"+n for n in FILES+DOCS}
sha=hashlib.sha256(target.read_bytes()).hexdigest()
(DIST/"SHA256SUMS.txt").write_text(f"{sha}  {target.name}\n")
print(f"Built {version}: {target.stat().st_size} bytes; SHA256 {sha}")
