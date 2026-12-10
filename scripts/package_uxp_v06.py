"""Create a source-loadable UXP development ZIP, not an Adobe CCX."""
from pathlib import Path
import json
import zipfile

root = Path(__file__).resolve().parents[1]
panel = root / "uxp-v0.6"
names = ("manifest.json", "index.html", "style.css", "main.js", "host.js", "engine.js", "mask.js", "color.js", "local.js")
manifest = json.loads((panel / "manifest.json").read_text(encoding="utf-8"))
assert manifest["version"] == "0.6.0" and manifest["main"] in names
assert manifest["host"]["app"] == "PS"
dest = root / "dist" / "TouchX-v0.6.0-UXP-development.zip"
dest.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as z:
    for name in names:
        path = panel / name
        if not path.is_file() or path.is_symlink():
            raise ValueError("Invalid panel source: " + name)
        z.write(path, "uxp-v0.6/" + name)
    z.write(root / "docs" / "INSTALL-v0.6.md", "INSTALL.md")
with zipfile.ZipFile(dest) as z:
    assert z.testzip() is None
    assert len(z.namelist()) == len(names) + 1
    assert json.loads(z.read("uxp-v0.6/manifest.json"))["version"] == "0.6.0"
print(dest)
