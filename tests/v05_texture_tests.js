'use strict';
const run=async E=>{
 let n=0;const check=(x,label)=>{if(!x)throw Error("FAIL "+label);n++;};const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const w=64,h=64,region=new Uint8Array(w*h).fill(255),data=new Uint8Array(w*h*3);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*3,t=Math.round(5*Math.sin(x*2.4)+7*Math.sin(x*.61)+9*Math.sin(y*.18));data.set([170+t,126+t,100+t],i);}
 const p={w,h,c:3,region,data},s={smooth:100,texture:100,medium:100,coarse:100,even:0,red:0,light:0,skin:false,amount:100,radius:3},orig=new Uint8Array(data);
 check(eq(await E.render(p,s),data),"all retention 100 exact identity");
 check(eq(await E.render(p,{...s,texture:0,medium:0,coarse:0,smooth:0}),data),"zero smoothing identity");
 const results=[];
 for(const k of ["texture","medium","coarse"]){const r=await E.render(p,{...s,[k]:0});results.push(r);check(!eq(r,data),k+" changes mixed-frequency fixture");check(eq(await E.render(p,{...s,[k]:0,amount:0}),data),k+" obeys master zero");}
 check(!eq(results[0],results[1])&&!eq(results[0],results[2])&&!eq(results[1],results[2]),"distinct outputs");
 check(eq(orig,data),"immutable source");
 const protectedRegion=new Uint8Array(region);protectedRegion.fill(0,0,w*10);
 const o=await E.render({...p,region:protectedRegion},{...s,texture:0,medium:0,coarse:0});
 check(eq(o.slice(0,w*10*3),data.slice(0,w*10*3)),"outside selection exact");
 const flat={w:4,h:4,c:3,data:new Uint8Array(48).fill(140),region:new Uint8Array(16).fill(255)};
 check(eq(await E.render(flat,{...s,texture:0,medium:0,coarse:0}),flat.data),"constant field");
 const edge={w:2,h:1,c:3,data:Uint8Array.of(0,0,0,255,255,255),region:Uint8Array.of(255,255)};
 check(eq(await E.render(edge,{...s,texture:0,medium:0,coarse:0}),edge.data),"hard edge");
 const p16={...p,data:Uint16Array.from(data,v=>v*257+7)};
 check(eq(await E.render(p16,s),p16.data),"16-bit identity");
 const high=await E.render(p16,{...s,texture:0,medium:0,coarse:0});check(high instanceof Uint16Array&&high.some(v=>v%257!==0),"16-bit precision");
 let fail=false;try{await E.render(p,{...s,medium:NaN});}catch(e){fail=true;}check(fail,"invalid control");
 fail=false;try{await E.render(p,s,{scale:0});}catch(e){fail=true;}check(fail,"invalid scale");
 let cancel=false;fail=false;try{await E.render(p,s,{pause:async()=>{cancel=true;},cancel:()=>cancel});}catch(e){fail=e.message==="Cancelled";}check(fail,"cancel");
 return n;
};
run(require('../uxp-v0.5/engine')).then(n=>console.log('PASS '+n+' texture checks')).catch(e=>{console.error(e);process.exitCode=1;});
