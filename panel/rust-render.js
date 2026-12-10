const base = require('./engine');
let pending;
let listener = () => {};
function onRender(listenerFn) { listener = listenerFn; }
async function runtime() {
  if (!pending) {
    pending = (async () => {
      const {storage} = require('uxp');
      const folder = await storage.localFileSystem.getPluginFolder();
      const file = await folder.getEntry('touchx_core.wasm');
      const bytes = await file.read({format:storage.formats.binary});
      return (await WebAssembly.instantiate(bytes, {})).instance.exports;
    })();
  }
  return pending;
}
async function render(p, input, options={}) {
  if (options.mask) return base.render(p,input,options);
  const operation = options.scale === undefined ? 'Apply' : 'Preview';
  async function fallback(reason) {
    const result = await base.render(p,input,options);
    listener(operation, 'JavaScript', reason);
    return result;
  }
  if (typeof WebAssembly === 'undefined') return fallback('WebAssembly unavailable');
  let api;
  try { api = await runtime(); } catch (error) { return fallback(String(error.message || error)); }
  base.validate(p);
  const s=base.settings(input);
  const scale=Math.min(1,options.scale ?? 1);
  if (!(scale>0)) throw Error('Invalid preview scale');
  const radius=Math.max(1,Math.round(s.radius*scale));
  const spotScale=Math.max(2,Math.round(s.spotScale*scale));
  const settings=[s.smooth,s.texture,s.medium,s.coarse,radius,s.amount,s.even,s.red,s.yellow,s.hue,s.saturation,s.contrast,s.shadows,s.highlights,s.light,s.spot,s.localShadow,spotScale,Number(s.skin)];
  const output=new p.data.constructor(p.data.length);
  const halo=Math.max(radius*3,spotScale*3);
  const rows=Math.max(1,Math.min(128,Math.floor(262144/p.w)));
  const renderPixels=p.data.BYTES_PER_ELEMENT===2?api.touchx_render_full_u16:api.touchx_render_full_u8;
  for(let y=0;y<p.h;y+=rows){
    if(options.cancel?.()) throw Error('Cancelled');
    const end=Math.min(y+rows,p.h), top=Math.max(0,y-halo), bottom=Math.min(p.h,end+halo);
    const src=p.data.subarray(top*p.w*p.c,bottom*p.w*p.c);
    const mask=p.region.subarray(top*p.w,bottom*p.w);
    const slots=Math.ceil(src.byteLength/4), maskSlots=Math.ceil(mask.length/4);
    const words=slots*2+maskSlots+settings.length;
    const ptr=api.touchx_alloc_words(words);
    if(!ptr) throw Error('Rust render allocation failed');
    try {
      const dst=ptr+slots*4, region=dst+slots*4, config=region+maskSlots*4;
      const memory=api.memory.buffer;
      new p.data.constructor(memory,ptr,src.length).set(src);
      new Uint8Array(memory,region,mask.length).set(mask);
      new Int32Array(memory,config,settings.length).set(settings);
      const rc=renderPixels(ptr,src.length,dst,src.length,region,mask.length,p.w,bottom-top,p.c,config,settings.length*4);
      if(rc) throw Error('Rust render failed ('+rc+')');
      const result=new p.data.constructor(api.memory.buffer,dst,src.length);
      output.set(result.subarray((y-top)*p.w*p.c,(end-top)*p.w*p.c),y*p.w*p.c);
    } finally {api.touchx_free_words(ptr,words);}
    options.progress?.(end/p.h);
    if(options.pause) await options.pause();
  }
  if(options.cancel?.()) throw Error('Cancelled');
  listener(operation, 'Rust', '');
  return output;
}
module.exports={...base,render,onRender};
