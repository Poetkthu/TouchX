'use strict';
const run = async(M,E)=>{
 let n=0;const check=(x,label)=>{if(!x)throw Error('FAIL '+label);n++;};const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const mask=M.pack(Uint8Array.from([255,128,64,0]),4,3,{left:1,top:1,right:3,bottom:3},2,2);
 check(eq(mask,Uint8Array.from([0,0,0,0,0,255,128,0,0,64,0,0])),'trimmed placement');
 check(eq(M.crop(mask,4,3,1,1,2,2),Uint8Array.from([255,128,64,0])),'exact detail crop');
 check(eq(M.fit(Uint8Array.from([255,0,0,255]),2,2,1,1),Uint8Array.of(128)),'area-average preview');
 check(eq(M.fit(mask,4,3,4,3),mask),'fit identity');
 check(M.equal(mask,new Uint8Array(mask))&&!M.equal(mask,mask.slice(1)),'snapshot equality');
 const mutated=new Uint8Array(mask);mutated[0]=1;check(!M.equal(mask,mutated),'same-size changed mask');
 check(Math.abs(M.coverage(mask)-447/(255*12))<1e-9,'fractional coverage');
 let bad=false;try{M.pack(Uint8Array.of(255),4,3,{left:-1,top:0,right:0,bottom:1},1,1);}catch(e){bad=true;}check(bad,'negative bounds rejected');
 bad=false;try{M.crop(mask,4,3,4,0,1,1);}catch(e){bad=true;}check(bad,'invalid crop rejected');
 bad=false;try{M.valid(new Uint8Array(3),4,3);}catch(e){bad=true;}check(bad,'wrong mask length rejected');
 if(E){
 const data=Uint8Array.from([160,100,90,160,100,90,160,100,90,160,100,90]);
 const p={w:4,h:1,c:3,data,region:Uint8Array.from([0,128,255,0])};
 const s={smooth:0,even:0,red:0,light:20,amount:100,skin:false};
 const out=await E.render(p,s);check(eq(out.slice(0,3),data.slice(0,3))&&eq(out.slice(9,12),data.slice(9,12)),'outside selection identity');
 check(out[6]>out[3]&&out[3]>data[3],'feather weighted effect');
 const maskView=await E.render(p,s,{mask:true});check(eq(maskView,Uint8Array.from([0,0,0,128,128,128,255,255,255,0,0,0])),'effective mask visualization');
 check(eq(data,Uint8Array.from([160,100,90,160,100,90,160,100,90,160,100,90])),'source unchanged');
 const hi={...p,data:Uint16Array.from(data,v=>v*257+5)};const o=await E.render(hi,s);check(o instanceof Uint16Array&&o[0]===hi.data[0]&&o[6]>hi.data[6],'16 bit scope');
 bad=false;try{await E.render({...p,region:null},s);}catch(e){bad=true;}check(bad,'missing mask fail closed');
 }
 return n;
};
run(require('../uxp-v0.3/mask'),require('../uxp-v0.3/engine')).then(n=>console.log('PASS '+n+' selection checks')).catch(e=>{console.error(e);process.exitCode=1;});
