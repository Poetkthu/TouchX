const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const AsyncFunction = (async function() {}).constructor;
const run = new AsyncFunction("require", readFileSync(join(__dirname, "Save-TouchX-Selection.psjs"), "utf8"));
async function check(bits, mode) {
  let disposed = 0, saved = 0, asked = 0;
  const imageData = {width:2, height:2, components:1, componentSize:bits,
    getData: async ({fullRange}) => {
      assert.equal(fullRange,true);
      const values = mode === "empty" ? [0,0,0,0] : [10,128,32,255];
      return bits === 8 ? Uint8Array.from(values) : Uint16Array.from(values, v=>257*v);
    },
    dispose: () => disposed++
  };
  const imaging = {getSelection:async ({documentID}) => {
    assert.equal(documentID,9);
    return {imageData,sourceBounds:{left:1,top:1,right:mode==="bounds"?5:3,bottom:3}};
  }};
  const app = {documents:[{}],activeDocument:{id:9,width:4,height:3}};
  const storage = {formats:{binary:"binary"},localFileSystem:{getFileForSaving:async () => {
    asked++;
    if (mode==="cancel") return null;
    return {write:async (buffer,{format}) => {
      assert.equal(format,"binary");
      const expected = Buffer.concat([Buffer.from("P5\n4 3\n255\n"), Buffer.from([0,0,0,0,0,10,128,0,0,32,255,0])]);
      assert.deepEqual(Buffer.from(buffer),expected); saved++;
    }};
  }}};
  const action = run(name => name==="uxp" ? {storage} : {app,imaging});
  if (mode==="bounds" || mode==="empty") await assert.rejects(action);
  else await action;
  assert.equal(disposed,1);
  assert.equal(asked,Number(mode==="save" || mode==="cancel"));
  assert.equal(saved,Number(mode==="save"));
}
(async () => {
  for (const bits of [8,16]) for (const mode of ["save","cancel","bounds","empty"]) await check(bits,mode);
  console.log("Eight selection export contract cases passed.");
})().catch(error => {console.error(error); process.exitCode=1;});
