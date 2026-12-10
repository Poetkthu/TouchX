// Run the packaged panel on the exact mask used by the Linux native fixture.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const [folder, fixture] = process.argv.slice(2);
const file = name => path.join(folder, name);
const bytes = fs.readFileSync(file('touchx_core.wasm'));
const storage = {formats:{binary:'binary'},localFileSystem:{
  getPluginFolder:async()=>({getEntry:async()=>({read:async()=>bytes})})
}};
const context = {module:{exports:{}}, WebAssembly, Uint8Array, Uint16Array, Int32Array,
  require: name => name === './engine' ? require(path.resolve(file('engine.js'))) : {storage}};
vm.runInNewContext(fs.readFileSync(file('rust-render.js'),'utf8'),context);
async function run() {
  const read = name => new Uint8Array(fs.readFileSync(path.join(fixture,name)));
  const data = read('source.rgb'), region = read('mask.gray');
  const {width:w,height:h} = JSON.parse(fs.readFileSync(path.join(fixture,'size.json')));
  const image = {w,h,c:3,data,region};
  const settings = {smooth:55,texture:80,medium:60,coarse:40,radius:3,amount:75,even:0,red:0};
  const engine = context.module.exports;
  engine.onRender((operation,backend)=>assert.equal(backend,'Rust',operation));
  const preview = await engine.render(image,settings,{scale:1});
  const applied = await engine.render(image,settings);
  assert.deepEqual(preview,applied);
  assert.deepEqual(applied,read('native.rgb'));
  console.log('Portrait: full-size panel Preview, Apply and native reference match exactly.');
  fs.writeFileSync(path.join(fixture,'panel.rgb'),applied);
}
run().catch(error=>{console.error(error);process.exitCode=1;});
