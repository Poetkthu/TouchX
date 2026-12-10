import plistlib
import sys
from pathlib import Path

Path(sys.argv[1]).write_bytes(plistlib.dumps({
    "CFBundleName": "TouchX Natural",
    "CFBundleExecutable": "TouchX",
    "CFBundleIdentifier": "org.touchx.natural",
    "CFBundlePackageType": "8BFM",
    "CFBundleSignature": "8BIM",
    "CFBundleShortVersionString": "0.8.0",
    "CFBundleVersion": "0.8.0",
}))
