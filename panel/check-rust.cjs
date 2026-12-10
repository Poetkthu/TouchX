const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const bytes=fs.readFileSync('rust-core/target/wasm32-unknown-unknown/release/touchx_core.wasm');
 const api=(await WebAssembly.instantiate(bytes,{})).instance.exports;
 assert.equal(api.touchx_full_settings_size(),76);
 const ptr=api.touchx_alloc_words(30);
 try {
   const layout=new Uint8Array(api.memory.buffer,ptr,120);
   layout.set([170,120,90,180,130,100,170,120,90]);layout.set([255,255,0],24);
   new Int32Array(api.memory.buffer,ptr+32,19).set([100,0,0,0,3,100,0,0,0,0,0,0,0,0,0,0,0,4,0]);
   assert.equal(api.touchx_render_full_u8(ptr,9,ptr+12,9,ptr+24,3,3,1,3,ptr+32,76),0);
   const out=new Uint8Array(api.memory.buffer,ptr+12,9);
   assert.ok(out[3]<180);assert.deepEqual([...out.slice(6)],[170,120,90]);
 } finally {api.touchx_free_words(ptr,30);}
})().catch(e=>{console.error(e);process.exitCode=1;});
