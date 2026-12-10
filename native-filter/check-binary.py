"""Load the packaged module and call its actual exported ABI entry point."""
import ctypes as C
from pathlib import Path
import sys

module = C.CDLL(str(Path(sys.argv[1]).resolve()))
entry = module.PluginMain
entry.argtypes = [C.c_int16,C.c_void_p,C.c_void_p,C.POINTER(C.c_int16)]
entry.restype = None
result = C.c_int16(123)
entry(0,None,None,C.byref(result))
assert result.value == 0
entry(3,None,None,C.byref(result))
assert result.value != 0

if sys.platform == "win32":
    find = C.windll.kernel32.FindResourceW
    find.argtypes = [C.c_void_p,C.c_wchar_p,C.c_wchar_p]
    find.restype = C.c_void_p
    assert find(module._handle, "JSON_PIPL", "JSON"), "PiPL resource missing"
print("Loaded built module and verified exported entry point.")
