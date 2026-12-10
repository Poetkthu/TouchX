const assert=require('assert');const {retouch}=require('../uxp/engine');
const src=new Uint8Array(36);for(let p=0;p<9;p++)src.set([180,130,100,255],p*4);src[16]=210;
const s={strength:100,detail:0,radius:1,skinOnly:false};
assert.deepStrictEqual(retouch(src,3,3,4,{...s,strength:0}),src);
let r=retouch(src,3,3,4,s);assert(r[16]<210);assert(retouch(src,3,3,4,{...s,detail:100})[16]>r[16]);assert.equal(src[16],210);
src[19]=0;assert.equal(retouch(src,3,3,4,s)[16],210);assert.equal(retouch(src,3,3,4,s)[19],0);
const edge=Uint8Array.from([0,0,0,255,255,255]);assert.deepStrictEqual(retouch(edge,2,1,3,s),edge);
assert.throws(()=>retouch(new Uint8Array(2),1,1,3,s));assert.throws(()=>retouch(src,3,3,4,s,()=>true));
console.log('PASS: JS engine — identity, smoothing, detail, source integrity, transparency, edge, invalid input, cancellation (9 assertions)');
