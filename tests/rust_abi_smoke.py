"""Check compiled Rust C ABI against the existing JS texture-only engine."""
import ctypes as C
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
names = {"win32": "touchx_core.dll", "darwin": "libtouchx_core.dylib"}
lib = C.CDLL(str(root / "rust-core" / "target" / "release" / names.get(sys.platform, "libtouchx_core.so")))
class Settings(C.Structure):
    _fields_ = [(n, C.c_uint32) for n in ("smoothing","fine_retention","medium_retention","coarse_retention","radius","amount")]
lib.touchx_abi_version.restype = C.c_uint32
assert lib.touchx_abi_version() == 2
lib.touchx_settings_size.argtypes = []
lib.touchx_settings_size.restype = C.c_uint32
assert lib.touchx_settings_size() == C.sizeof(Settings) == 24
cases = json.loads(subprocess.check_output(["node", str(root / "tests" / "rust_texture_fixture.js")], cwd=root))
assert len(cases) == 16
for case in cases:
    T = C.c_uint8 if case["bits"] == 8 else C.c_uint16
    fn = getattr(lib, "touchx_render_u" + str(case["bits"]) + "_v2")
    fn.restype = C.c_int32
    fn.argtypes = [C.POINTER(T), C.c_size_t, C.POINTER(T), C.c_size_t, C.POINTER(C.c_uint8), C.c_size_t, C.c_uint32, C.c_uint32, C.c_uint32, C.POINTER(Settings), C.c_uint32]
    data = (T * len(case["data"]))(*case["data"])
    output = (T * len(data))()
    mask = (C.c_uint8 * len(case["mask"]))(*case["mask"])
    settings = Settings(*case["settings"])
    args = (mask, len(mask), case["w"], case["h"], case["c"], C.byref(settings), C.sizeof(Settings))
    assert fn(data,len(data),output,len(output),*args) == 0
    assert list(data) == case["data"]
    assert max(abs(a-b) for a,b in zip(output,case["expected"])) <= 1
    for p,m in enumerate(case["mask"]):
        i=p*case["c"]
        if not m or (case["c"]==4 and data[i+3] != (255 if case["bits"]==8 else 65535)):
            assert list(output[i:i+case["c"]]) == list(data[i:i+case["c"]])
        if case["c"]==4:
            assert output[i+3] == data[i+3]
    assert fn(data,len(data),data,len(data),*args) == 1
    assert fn(data,len(data),output,len(output)-1,*args) == 1
    assert fn(data,len(data),output,len(output),*args[:-2],None,C.sizeof(Settings)) == 1
    assert fn(data,len(data),output,len(output),*args[:-1],C.sizeof(Settings)-1) == 1
print("PASS: 16 texture-only Rust/JS parity fixtures, ABI version, input/alpha/mask integrity, invalid length and overlap rejection")
