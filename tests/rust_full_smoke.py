"""Full pipeline comparison against JS reference."""
import ctypes as C
import json, sys, subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1]
names={"win32":"touchx_core.dll","darwin":"libtouchx_core.dylib"}
lib=C.CDLL(str(root/"rust-core"/"target"/"release"/names.get(sys.platform,"libtouchx_core.so")))
fields="smooth fine medium coarse radius amount even red yellow hue saturation contrast shadows highlights light spot local_shadow spot_scale warm_mask".split()
class Full(C.Structure):
    _fields_=[(n,C.c_int32 if n in ("hue","saturation","contrast","shadows","highlights","light") else C.c_uint32) for n in fields]
lib.touchx_full_settings_size.argtypes=[]
lib.touchx_full_settings_size.restype=C.c_uint32
assert lib.touchx_full_settings_size()==C.sizeof(Full)==76
cases=json.loads(subprocess.check_output(["node",str(root/"tests"/"rust_full_fixture.js")],cwd=root))
assert len(cases)==28
for case in cases:
    T=C.c_uint8 if case["bits"]==8 else C.c_uint16
    fn=getattr(lib,"touchx_render_full_u"+str(case["bits"]))
    fn.restype=C.c_int32
    fn.argtypes=[C.POINTER(T),C.c_size_t,C.POINTER(T),C.c_size_t,C.POINTER(C.c_uint8),C.c_size_t,C.c_uint32,C.c_uint32,C.c_uint32,C.POINTER(Full),C.c_uint32]
    src=(T*len(case["data"]))(*case["data"]);out=(T*len(src))()
    mask=(C.c_uint8*len(case["mask"]))(*case["mask"]);cfg=Full(*case["settings"])
    args=(mask,len(mask),case["w"],case["h"],case["c"],C.byref(cfg),C.sizeof(cfg))
    assert fn(src,len(src),out,len(out),*args)==0,case["mode"]
    err=max(abs(a-b) for a,b in zip(out,case["expected"]))
    assert err<=1,(case["bits"],case["c"],case["mode"],err)
    parallel=getattr(lib,"touchx_render_full_parallel_u"+str(case["bits"]))
    parallel.restype=C.c_int32
    parallel.argtypes=fn.argtypes+[C.c_uint32]
    parallel_out=(T*len(src))()
    for workers in (0,1,4):
        assert parallel(src,len(src),parallel_out,len(parallel_out),*args,workers)==0
        assert list(parallel_out)==list(out)
    assert parallel(src,len(src),parallel_out,len(parallel_out),*args,33)==1
    assert list(parallel_out)==list(out)
    assert list(src)==case["data"]
    if case["mode"] in ("neutral","zero"): assert list(out)==list(src)
    for p,m in enumerate(case["mask"]):
        i=p*case["c"]
        if not m or (case["c"]==4 and src[i+3]!=(255 if case["bits"]==8 else 65535)):
            assert list(src[i:i+case["c"]])==list(out[i:i+case["c"]])
        if case["c"]==4: assert src[i+3]==out[i+3]
    assert fn(src,len(src),src,len(src),*args)==1
    assert fn(src,len(src),out,len(out),*args[:-2],None,C.sizeof(cfg))==1
    assert fn(src,len(src),out,len(out),*args[:-1],C.sizeof(cfg)-1)==1
    cfg.spot_scale=0;snapshot=list(out)
    assert fn(src,len(src),out,len(out),*args)==1 and list(out)==snapshot
print("PASS: 28 full pipeline parity fixtures; identity, alpha, mask and invalid settings")
