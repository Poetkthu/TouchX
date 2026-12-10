'use strict';
const run=async(E,C)=>{
 let n=0;const check=(b,label)=>{if(!b)throw Error("FAIL "+label);n++;};const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const s={...E.defaults,smooth:0,even:0,red:0,yellow:0,hue:0,saturation:0,contrast:0,shadows:0,highlights:0,light:0,skin:false,amount:100};
 const c=(p,q,o)=>{const out=[0,0,0];C.correct(...p,...q,...p,{...s,...o},out);return out;};
 const p=[170,120,90],q=[155,128,108],r=c(p,q,{red:100}),y=c(p,q,{yellow:100});
 check(r[0]-r[1]<p[0]-p[1],"red reduction");
 check((y[0]+y[1])/2-y[2]<(p[0]+p[1])/2-p[2],"yellow reduction");
 for(const z of [r,y,c(p,p,{hue:30}),c(p,p,{saturation:-100})])check(Math.abs(C.luma(...z)-C.luma(...p))<1e-8,"code luma preservation");
 for(const z of [[60,37,25],[110,74,49],[170,120,90],[230,197,172]])check(c(z,z,{red:100,yellow:100,even:100}).every((v,i)=>Math.abs(v-z[i])<1e-8),"uniform tone");
 const neutral=c(p,p,{saturation:-100});check(Math.max(...neutral)-Math.min(...neutral)<1e-8,"desaturation");
 check(c([90,90,90],[90,90,90],{hue:30,saturation:100}).every(v=>Math.abs(v-90)<1e-8),"neutral invariant");
 const d=[60,60,60],b=[195,195,195];
 check(c(d,d,{shadows:100})[0]-60>c(b,b,{shadows:100})[0]-195,"shadow weighting");
 check(c(b,b,{highlights:100})[0]-195>c(d,d,{highlights:100})[0]-60,"highlight weighting");
 check(c(d,d,{contrast:100})[0]<60&&c(b,b,{contrast:100})[0]>195,"contrast");
 for(const z of [[255,0,0],[0,255,0],[0,0,255],[255,254,0],[1,0,2]]){const a=c(z,z,{saturation:100,hue:30});check(a.every(v=>Number.isFinite(v)&&v>=0&&v<=255),"gamut");check(Math.abs(C.luma(...a)-C.luma(...z))<1e-8,"gamut luma");}
 const im={w:3,h:1,c:3,data:Uint16Array.from([...p,...p,...p],v=>v*257+7),region:Uint8Array.of(0,128,255)};
 const o=await E.render(im,{...s,light:20});
 check(o instanceof Uint16Array,"16-bit");check(eq(o.slice(0,3),im.data.slice(0,3)),"outside selection");check(o[6]>o[3]&&o[3]>im.data[3],"feathered tone");
 check(eq(await E.render(im,s),im.data),"neutral controls");check(eq(await E.render(im,{...s,amount:0,light:20}),im.data),"master zero");
 let bad=false;try{await E.render(im,{...s,yellow:NaN});}catch(e){bad=true;}check(bad,"invalid control");
 return n;
};
run(require('../uxp-v0.5/engine'),require('../uxp-v0.5/color')).then(n=>console.log('PASS '+n+' color checks')).catch(e=>{console.error(e);process.exitCode=1;});
