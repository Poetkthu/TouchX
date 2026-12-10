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
