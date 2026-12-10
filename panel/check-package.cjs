const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const base=require('../packaged-panel/engine');
const bytes=fs.readFileSync('packaged-panel/touchx_core.wasm');
const source=fs.readFileSync('packaged-panel/rust-render.js','utf8');
async function check(wasm, expected) {
  const context={module:{exports:{}}, WebAssembly:wasm,Uint8Array,Uint16Array,Int32Array,
    require:name=>name==='./engine'?base:{storage:{formats:{binary:'binary'},localFileSystem:{
      getPluginFolder:async()=>({getEntry:async()=>({read:async()=>bytes})})
    }}}};
  vm.runInNewContext(source,context);
  const engine=context.module.exports;
  let events=[];
  engine.onRender((op,name)=>events.push([op,name]));
  for(const T of [Uint8Array,Uint16Array]) {
    const w=8,h=258;
    const data=T.from({length:w*h*3},(_,i)=>(100+i%17)*(T===Uint8Array?1:200));
    const region=Uint8Array.from({length:w*h},(_,i)=>i%w?255:0);
    const p={data,region,w,h,c:3};
    const settings={smooth:100,texture:0,medium:0,coarse:0,even:0,red:0};
    const preview=await engine.render(p,settings,{scale:1});
    const applied=await engine.render(p,settings);
    assert.deepEqual(preview,applied);
    const reference=await base.render(p,settings);
    assert.ok(applied.every((v,i)=>Math.abs(v-reference[i])<=1));
    assert.ok(applied.some((v,i)=>v!==data[i]));
    assert.ok(applied.every((v,i)=>region[Math.floor(i/3)] || v===data[i]));
  }
  assert.deepEqual(events,[['Preview',expected],['Apply',expected],['Preview',expected],['Apply',expected]]);
}
(async()=>{await check(WebAssembly,'Rust');await check(undefined,'JavaScript')})().catch(e=>{console.error(e);process.exitCode=1;});
