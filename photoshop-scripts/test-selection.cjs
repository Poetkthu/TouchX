const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const AsyncFunction = (async function() {}).constructor;
const run = new AsyncFunction("require", readFileSync(join(__dirname, "Load-TouchX-Mask.psjs"), "utf8"));
async function check(kind) {
  const target = {id: 6, width: 4, height: 1};
  const app = {activeDocument:target, documents:[target]};
  const bytes = Buffer.concat([Buffer.from(kind === "shape" ? "P5\n1 4\n255\n" : "P5\n4 1\n255\n"), Buffer.from([10,0,128,255])]);
  let writes = 0, disposals = 0, reads = 0;
  const file = {
    getMetadata: async () => ({size:bytes.length + Number(kind === "size")}),
    read:async () => { reads++; return Uint8Array.from(bytes).buffer; }
  };
  const storage = {localFileSystem:{getFileForOpening:async () => kind === "cancel" ? null : file},formats:{binary:"binary"}};
  const imaging = {
    createImageDataFromBuffer: async (data,options) => {
      assert.deepEqual([...data],[10,0,128,255]);
      assert.equal(options.width,4); assert.equal(options.height,1);
      if (kind === "switch") app.activeDocument = {...target,id:7};
      return {dispose(){disposals++;}};
    },
    putSelection: async options => {
      assert.equal(options.documentID,6); assert.equal(options.replace,true);
      if (kind === "failure") throw Error("simulated host failure");
      writes++;
    }
  };
  const action = run(name => name === "uxp" ? {storage} : {app,imaging});
  if (["size","shape","switch","failure"].includes(kind)) await assert.rejects(action);
  else await action;
  assert.equal(writes, Number(kind === "success"));
  assert.equal(disposals, Number(["success","switch","failure"].includes(kind)));
  assert.equal(reads, Number(!["size","cancel"].includes(kind)));
}
(async () => {
  for (const kind of ["success","cancel","size","shape","switch","failure"]) await check(kind);
  console.log("Six Photoshop selection script contract cases passed.");
})().catch(error => {console.error(error); process.exitCode = 1;});
