"use strict";
const el = id => document.getElementById(id);
const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d", {willReadFrequently:true});
let undoFrame, active, last, dirty = false, photoURL;
let filename = "edited-mask.png";
const report = message => { el("status").textContent = message; };

async function loadPNG(file, mask) {
  const header = new DataView(await file.slice(0, 33).arrayBuffer());
  if (header.byteLength < 33 || header.getUint32(0) !== 0x89504e47 ||
      header.getUint32(4) !== 0x0d0a1a0a || header.getUint32(12) !== 0x49484452)
    throw Error("Choose a PNG file.");
  const w = header.getUint32(16), h = header.getUint32(20);
  if (!w || !h || w*h > 24000000) throw Error("Maximum image size is 24 MP.");
  if (mask && (header.getUint8(24) !== 8 || header.getUint8(25) !== 0))
    throw Error("Use an 8-bit grayscale PNG mask.");
  const bitmap = await createImageBitmap(file, {colorSpaceConversion:"none"});
  if (bitmap.width !== w || bitmap.height !== h) {
    bitmap.close();
    throw Error("Export an orientation-normalized PNG.");
  }
  return bitmap;
}

async function loadBrushMask(file) {
  if (!/\.pgm$/i.test(file.name)) return loadPNG(file, true);
  const prefix = await file.slice(0, 40).arrayBuffer();
  const header = /^P5\n([1-9]\d{0,7}) ([1-9]\d{0,7})\n255\n/.exec(
    String.fromCharCode(...new Uint8Array(prefix))
  );
  if (!header) throw Error("Choose a TouchX 8-bit PGM export.");
  const width = Number(header[1]), height = Number(header[2]);
  if (width * height > 24000000 || file.size !== header[0].length + width * height)
    throw Error("PGM dimensions or file size are invalid.");
  const gray = new Uint8Array(await file.slice(header[0].length).arrayBuffer());
  const image = new ImageData(width, height);
  for (let i = 0; i < gray.length; i++) {
    const offset = i * 4;
    image.data[offset] = image.data[offset+1] = image.data[offset+2] = gray[i];
    image.data[offset+3] = 255;
  }
  return createImageBitmap(image);
}

function busy(value) {
  el("open").disabled = value;
  el("controls").disabled = value || !canvas.dataset.ready;
  el("reference").disabled = el("controls").disabled;
}
function toggleOverlay() {
  el("photo").hidden = !el("overlay").checked;
  el("view").classList.toggle("overlay", el("overlay").checked);
}
el("overlay").onchange = toggleOverlay;
el("open").onchange = async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file || (dirty && !confirm("Discard unsaved brush edits?"))) return;
  busy(true);
  let bitmap;
  try {
    bitmap = await loadBrushMask(file);
    const staged = document.createElement("canvas");
    staged.width = bitmap.width; staged.height = bitmap.height;
    const staging = staged.getContext("2d", {willReadFrequently:true});
    staging.drawImage(bitmap, 0, 0);
    for (let y=0; y<staged.height; y+=64) {
      const data = staging.getImageData(0,y,staged.width,Math.min(64,staged.height-y)).data;
      for (let i=3; i<data.length; i+=4)
        if (data[i] !== 255) throw Error("Mask pixels must be opaque.");
    }
    canvas.width = staged.width; canvas.height = staged.height;
    ctx.drawImage(staged,0,0);
    canvas.dataset.ready = "1";
    el("view").style.width = 'min(100%, '+canvas.width+'px, '+(72*canvas.width/canvas.height)+'vh)';
    el("view").style.setProperty("--ratio", canvas.width+"/"+canvas.height);
    el("view").hidden = false;
    el("overlay").checked = false; el("overlay").disabled = true; toggleOverlay();
    el("photo").removeAttribute("src");
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = null;
    filename = file.name.replace(/\.(png|pgm)$/i,"")+"-edited.png";
    dirty = false; undoFrame = null; el("undo").disabled = true;
    report(canvas.width+" × "+canvas.height+" px. Drag to paint.");
  } catch (error) { report(error.message); }
  finally { bitmap?.close(); busy(false); }
};
el("reference").onchange = async event => {
  const file = event.target.files[0]; event.target.value = "";
  if (!file) return;
  busy(true);
  let bitmap;
  try {
    bitmap = await loadPNG(file, false);
    if (bitmap.width !== canvas.width || bitmap.height !== canvas.height)
      throw Error("Reference and mask dimensions must match.");
    const url = URL.createObjectURL(file);
    if (photoURL) URL.revokeObjectURL(photoURL);
    el("photo").src = photoURL = url;
    el("overlay").disabled = false; el("overlay").checked = true; toggleOverlay();
    report("White overlay shows the retouch area.");
  } catch (error) { report(error.message); }
  finally { bitmap?.close(); busy(false); }
};
el("radius").oninput = () => {el("size").value = el("radius").value+" px";};
function point(e) {
  const b = canvas.getBoundingClientRect();
  return [(e.clientX-b.left)*canvas.width/b.width,(e.clientY-b.top)*canvas.height/b.height];
}
canvas.onpointerdown = e => {
  if (el("controls").disabled || active != null || e.button !== 0) return;
  undoFrame = ctx.getImageData(0,0,canvas.width,canvas.height);
  last = point(e); active = e.pointerId; canvas.setPointerCapture(active);
  ctx.strokeStyle = ctx.fillStyle = el("mode").value;
  ctx.lineWidth = Number(el("radius").value)*2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(...last,ctx.lineWidth/2,0,2*Math.PI); ctx.fill();
  el("undo").disabled = false; dirty = true;
};
canvas.onpointermove = e => {
  if (e.pointerId !== active) return;
  const next = point(e);
  ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...next); ctx.stroke(); last = next;
};
canvas.onlostpointercapture = () => {active = null;};
el("undo").onclick = () => {
  if (!undoFrame) return;
  ctx.putImageData(undoFrame,0,0); undoFrame = null; el("undo").disabled = true;
  dirty = true; report("Last stroke undone.");
};

// Canvas PNG exports use RGBA. Encode grayscale scanlines for the L-mode mask pipeline.
function uint32(value) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0,value);
  return bytes;
}
const crcTable = Uint32Array.from({length:256}, (_,value) => {
  for (let bit=0;bit<8;bit++) value = (value>>>1) ^ (value&1 ? 0xedb88320 : 0);
  return value;
});
function chunk(name,bytes) {
  const type = new TextEncoder().encode(name);
  let crc = 0xffffffff;
  for (const part of [type,bytes])
    for (const value of part) crc = crcTable[(crc^value)&255] ^ (crc>>>8);
  return new Blob([uint32(bytes.length),type,bytes,uint32(~crc)]);
}
function grayscaleRows(stride) {
  const w = canvas.width, h = canvas.height;
  const raw = new Uint8Array(stride*h);
  for (let y=0;y<h;y+=64) {
    const rows = Math.min(64,h-y);
    const rgba = ctx.getImageData(0,y,w,rows).data;
    for (let row=0;row<rows;row++) {
      const start = (y+row)*stride + (stride-w);
      for (let x=0;x<w;x++) raw[start+x] = rgba[4*(row*w+x)];
    }
  }
  return raw;
}
async function grayscalePNG() {
  const w = canvas.width, h = canvas.height;
  const raw = grayscaleRows(w+1);
  const compressed = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"));
  const data = new Uint8Array(await new Response(compressed).arrayBuffer());
  const header = new Uint8Array(13);
  header.set(uint32(w)); header.set(uint32(h),4); header[8] = 8;
  return new Blob([Uint8Array.of(137,80,78,71,13,10,26,10),chunk("IHDR",header),
    chunk("IDAT",data),chunk("IEND",new Uint8Array())],{type:"image/png"});
}
el("save").onclick = async () => {
  busy(true);
  try {
    const format = el("format").value;
    const file = format === "pgm"
      ? new Blob(["P5\n"+canvas.width+" "+canvas.height+"\n255\n", grayscaleRows(canvas.width)], {type:"image/x-portable-graymap"})
      : await grayscalePNG();
    const url = URL.createObjectURL(file);
    const link = document.createElement("a"); link.href = url; link.download = filename.replace(/\.png$/, "."+format); link.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    dirty = false; report("Mask download requested.");
  } catch (error) { report(error.message); }
  finally { busy(false); }
};
