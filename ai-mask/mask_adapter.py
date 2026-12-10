"""Offline semantic mask adapter. Requires a trusted, separately licensed ONNX model."""
import argparse
import hashlib
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image

MAX_PIXELS=24_000_000
MAX_MODEL_BYTES=512*1024*1024
MAX_LOGITS=16_777_216

def config(raw):
    required={"sha256","input_size","classes","skin_ids","mean","std","threshold","license_note"}
    if not isinstance(raw,dict) or set(raw)!=required:
        raise ValueError("exact manifest fields required")
    digest=raw["sha256"]
    if not isinstance(digest,str) or len(digest)!=64 or any(c not in "0123456789abcdef" for c in digest):
        raise ValueError("invalid model SHA256")
    size=raw["input_size"]
    if not isinstance(size,list) or len(size)!=2 or any(type(v)!=int or not 16<=v<=1024 for v in size):
        raise ValueError("input_size is [width,height], each 16..1024")
    classes=raw["classes"]
    if not isinstance(classes,list) or not 2<=len(classes)<=64 or any(not isinstance(v,str) or not v.strip() for v in classes) or len(set(classes))!=len(classes):
        raise ValueError("invalid classes")
    ids=raw["skin_ids"]
    if not isinstance(ids,list) or not ids or any(type(v)!=int or not 0<=v<len(classes) for v in ids) or len(set(ids))!=len(ids) or len(ids)==len(classes):
        raise ValueError("skin_ids must be an explicit proper subset")
    for k in ("mean","std"):
        v=raw[k]
        if not isinstance(v,list) or len(v)!=3 or any(type(x) not in (int,float) or not np.isfinite(x) or abs(x)>10 for x in v):
            raise ValueError("invalid "+k)
    if any(v<0.001 for v in raw["std"]):
        raise ValueError("std must be >=0.001")
    t=raw["threshold"]
    if type(t) not in (int,float) or not 0.5<=t<1:
        raise ValueError("confidence threshold must be in [0.5,1)")
    if not isinstance(raw["license_note"],str) or not raw["license_note"].strip():
        raise ValueError("document model license and origin")
    return raw

def check_size(size):
    w,h=size
    if w<1 or h<1 or w*h>MAX_PIXELS:
        raise ValueError("image exceeds 24 MP or empty")

def preprocess(img,cfg):
    check_size(img.size)
    if img.mode!="RGB" or img.getexif().get(274,1)!=1:
        raise ValueError("export orientation-normalized RGB image first")
    x=np.asarray(img.resize(tuple(cfg["input_size"]),Image.Resampling.BILINEAR),dtype=np.float32)/255
    x=(x-np.asarray(cfg["mean"],dtype=np.float32))/np.asarray(cfg["std"],dtype=np.float32)
    return np.ascontiguousarray(x.transpose(2,0,1)[None])

def to_mask(logits,cfg,size,selection=None):
    check_size(size)
    if not isinstance(logits,np.ndarray) or logits.dtype!=np.float32 or logits.ndim!=4 or logits.shape[0]!=1 or logits.shape[1]!=len(cfg["classes"]) or not 1<=logits.shape[2]<=1024 or not 1<=logits.shape[3]<=1024 or logits.size>MAX_LOGITS:
        raise ValueError("expected bounded float32 [1,classes,h,w] logits")
    if not np.isfinite(logits).all():
        raise ValueError("nonfinite logits")
    z=logits[0]
    winner=np.argmax(z,axis=0)
    # Stable softmax probability of winning class; no probability threshold bypass.
    maximum=np.max(z,axis=0)
    with np.errstate(over="ignore",under="ignore"):
        prob=1.0/np.exp(z-maximum).sum(axis=0)
    eligible=np.isin(winner,cfg["skin_ids"]) & (prob>=cfg["threshold"])
    # Nearest resize deliberately preserves zero exclusion across class boundaries.
    small=np.where(eligible,np.rint(255*prob),0).astype(np.uint8)
    mask=np.asarray(Image.fromarray(small).resize(size,Image.Resampling.NEAREST),dtype=np.uint8).copy()
    if selection is not None:
        if selection.mode!="L" or selection.size!=size or selection.getexif().get(274,1)!=1:
            raise ValueError("selection must be same-size orientation-normalized 8-bit grayscale")
        mask=((mask.astype(np.uint16)*np.asarray(selection,dtype=np.uint16)+127)//255).astype(np.uint8)
    return Image.fromarray(mask)

def inference(model,cfg,img):
    import onnxruntime as ort
    # Only trusted self-contained models; no external data or automatic downloading.
    if model.stat().st_size>MAX_MODEL_BYTES:
        raise ValueError("model too large")
    with model.open("rb") as f:
        blob=f.read(MAX_MODEL_BYTES+1)
    if len(blob)>MAX_MODEL_BYTES or hashlib.sha256(blob).hexdigest()!=cfg["sha256"]:
        raise ValueError("model SHA256 mismatch")
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=2
    opts.inter_op_num_threads=1
    session=ort.InferenceSession(blob,sess_options=opts,providers=["CPUExecutionProvider"])
    inputs=session.get_inputs();outputs=session.get_outputs()
    if len(inputs)!=1 or len(outputs)!=1 or inputs[0].type!="tensor(float)" or outputs[0].type!="tensor(float)":
        raise ValueError("single float32 input/output required")
    x=preprocess(img,cfg)
    if len(inputs[0].shape)!=4 or any(isinstance(v,int) and v!=a for v,a in zip(inputs[0].shape,x.shape)):
        raise ValueError("model input shape incompatible")
    return session.run([outputs[0].name],{inputs[0].name:x})[0]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--model",type=Path,required=True)
    p.add_argument("--manifest",type=Path,required=True)
    p.add_argument("--image",type=Path,required=True)
    p.add_argument("--selection",type=Path)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args()
    if a.output.suffix.lower()!=".png" or a.output.exists():
        p.error("output must be a new PNG file")
    cfg=config(json.loads(a.manifest.read_text(encoding="utf-8")))
    with Image.open(a.image) as img:
        check_size(img.size)
        logits=inference(a.model,cfg,img)
        if a.selection:
            with Image.open(a.selection) as s:
                check_size(s.size)
                result=to_mask(logits,cfg,img.size,s)
        else:
            result=to_mask(logits,cfg,img.size)
    buffer=io.BytesIO()
    result.save(buffer,format="PNG")
    with a.output.open("xb") as f:
        f.write(buffer.getvalue())
    print(json.dumps({"width":result.width,"height":result.height,"selected_pixels":int(np.count_nonzero(np.asarray(result))),"output":str(a.output),"provider":"CPUExecutionProvider"}))

if __name__=="__main__":
    main()
