const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const AsyncFunction = (async function() {}).constructor;
const run = new AsyncFunction("require", readFileSync(join(__dirname, "Load-TouchX-Mask.psjs"), "utf8"));
async function check(kind, fixture, packagedLoader) {
  let modal = false;
  const size = fixture ? JSON.parse(readFileSync(join(fixture, "size.json"))) : {width:4, height:1};
  const expected = fixture ? readFileSync(join(fixture, "mask.gray")) : Buffer.from([10,0,128,255]);
  const target = {id: 6, ...size};
  const app = {activeDocument:target, documents:[target]};
  const bytes = fixture ? readFileSync(join(fixture, "skin.pgm")) : Buffer.concat([Buffer.from(kind === "shape" ? "P5\n1 4\n255\n" : "P5\n4 1\n255\n"), Buffer.from([10,0,128,255])]);
  if (kind === "empty") bytes.fill(0, bytes.length - size.width * size.height);
  let writes = 0, disposals = 0, reads = 0;
  const file = {
    getMetadata: async () => ({size:bytes.length + Number(kind === "size")}),
    read:async () => { reads++; return Uint8Array.from(bytes).buffer; }
  };
  const storage = {localFileSystem:{getFileForOpening:async () => kind === "cancel" ? null : file},formats:{binary:"binary"}};
  const imaging = {
    createImageDataFromBuffer: async (data,options) => {
      assert.deepEqual(Buffer.from(data), expected);
      assert.equal(options.width,size.width); assert.equal(options.height,size.height);
      if (kind === "switch") app.activeDocument = {...target,id:7};
      return {dispose(){disposals++;}};
    },
    putSelection: async options => {
      if (packagedLoader) assert.equal(modal, true);
      assert.equal(options.documentID,6); assert.equal(options.replace,true);
      if (kind === "failure") throw Error("simulated host failure");
      writes++;
    }
  };
  const dependencies = name => name === "uxp" ? {storage} : {app,imaging};
  let action;
  if (packagedLoader) {
    const mod = {exports:{}};
    new Function("require", "module", readFileSync(packagedLoader, "utf8"))(dependencies, mod);
    action = mod.exports(async write => {
      modal = true;
      try { return await write(); } finally { modal = false; }
    });
  } else {
    action = run(dependencies);
  }
  if (kind === "empty") await assert.rejects(action, /No eligible skin detected/);
  else if (["size","shape","switch","failure"].includes(kind)) await assert.rejects(action);
  else await action;
  assert.equal(writes, Number(kind === "success"));
  assert.equal(disposals, Number(["success","switch","failure"].includes(kind)));
  assert.equal(reads, Number(!["size","cancel"].includes(kind)));
}
(async () => {
  for (const kind of ["success","cancel","size","shape","switch","failure","empty"]) await check(kind);
  console.log("Seven Photoshop selection script contract cases passed.");
  if (process.argv[2]) {
    await check("success", process.argv[2]);
    if (process.argv[3]) {
      for (const kind of ["success","cancel","size","switch","failure","empty"]) {
        await check(kind, process.argv[2], process.argv[3]);
      }
    }
    console.log("Real portrait PGM: every selection coverage byte matches the native render mask.");
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
