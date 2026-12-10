from pathlib import Path
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
dest = Path(sys.argv[1])
dest.mkdir(parents=True, exist_ok=True)
for src in ("native-filter/qa/Check-TouchX-Result.psjs", "native-filter/qa/README.md",
            "photoshop-scripts/Load-TouchX-Mask.psjs", "photoshop-scripts/Save-TouchX-Selection.psjs"):
    shutil.copy2(root / src, dest)
for name in ("index.html", "brush.js"):
    (dest / "mask-brush").mkdir(exist_ok=True)
    shutil.copy2(root / "mask-brush" / name, dest / "mask-brush")
subprocess.run([sys.executable, str(root / "native-filter/qa/fixtures.py"), str(dest)],check=True)

# Build the standalone panel from the maintained UXP controls and processing modules.
import json
import zipfile
panel = root / "uxp-v0.6"
archive = dest / "TouchX-Retouch.ccx"
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as package:
    manifest = json.loads((panel / "manifest.json").read_text(encoding="utf-8"))
    manifest["version"] = "0.8.6"
    manifest.setdefault("requiredPermissions", {})["localFileSystem"] = "request"
    package.writestr("manifest.json", json.dumps(manifest))
    for name in ("style.css","host.js","engine.js","mask.js","color.js","local.js"):
        package.write(panel / name, name)
    package.write(root / "panel/rust-render.js", "rust-render.js")
    package.write(root / "rust-core/target/wasm32-unknown-unknown/release/touchx_core.wasm", "touchx_core.wasm")
    html = (root / "panel/index.html").read_text(encoding="utf-8")
    assert html.count("{{version}}") == 1
    package.writestr("index.html", html.replace("{{version}}", manifest["version"]))
    loader = (root / "photoshop-scripts/Load-TouchX-Mask.psjs").read_text(encoding="utf-8").rstrip()
    assert loader.endswith("await loadMask();")
    package.writestr("import-mask.js", loader.removesuffix("await loadMask();") + "module.exports = loadMask;")
    scripts = ["panel/main.js", "panel/import-button.js", "panel/native.js"]
    package.writestr("main.js", "\n".join((root / path).read_text(encoding="utf-8") for path in scripts))
