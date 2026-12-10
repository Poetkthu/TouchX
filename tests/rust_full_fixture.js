'use strict';
const generate=async E=>{
 const cases=[];
 for(const bits of [8,16])for(const c of [3,4]){
  const w=37,h=37,T=bits===8?Uint8Array:Uint16Array,k=bits===8?1:257,max=bits===8?255:65535;
  const data=new T(w*h*c),region=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++){
   const x=i%w,y=Math.floor(i/w),q=(x*7+y*11)%9-4,spot=x===18&&y===18?-30:0;
   data[i*c]=(170+q+spot)*k;data[i*c+1]=(125+q+spot)*k;data[i*c+2]=(95+q+spot)*k;
   if(bits===16)data[i*c]+=i%17;
   if(c===4)data[i*c+3]=(i%29===0&&spot===0)?max-1:max;
   region[i]=x<3?0:x===3?128:255;
  }
  for(const mode of ["neutral","natural","color","local","combined","warm","zero"]){
   let s={...E.defaults,smooth:0,even:0,red:0,skin:false};
   if(mode==="natural")s={...E.defaults};
   if(mode==="color")Object.assign(s,{even:25,red:60,yellow:45,hue:-15,saturation:30,contrast:25,shadows:20,highlights:-10,light:5});
   if(mode==="local")Object.assign(s,{spot:75,localShadow:40,spotScale:4});
   if(["combined","warm","zero"].includes(mode))s={...E.defaults,spot:50,localShadow:25,yellow:35,hue:15,saturation:-20,amount:mode==="zero"?0:67,skin:mode==="warm"};
   const result=await E.render({w,h,c,data,region},s);
   cases.push({bits,w,h,c,mode,data:Array.from(data),mask:Array.from(region),settings:[s.smooth,s.texture,s.medium,s.coarse,s.radius,s.amount,s.even,s.red,s.yellow,s.hue,s.saturation,s.contrast,s.shadows,s.highlights,s.light,s.spot,s.localShadow,s.spotScale,s.skin?1:0],expected:Array.from(result)});
  }
 }
 return cases;
};
generate(require('../uxp-v0.6/engine')).then(c=>process.stdout.write(JSON.stringify(c))).catch(e=>{console.error(e);process.exitCode=1});
