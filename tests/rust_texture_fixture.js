'use strict';
const E=require('../uxp-v0.6/engine');
(async()=>{
 const cases=[];
 for(const bits of [8,16])for(const c of [3,4]){
  const w=19,h=13,Type=bits===8?Uint8Array:Uint16Array,max=bits===8?255:65535;
  const data=new Type(w*h*c),region=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++){
   const q=(i*17+Math.floor(i/w)*5)%23-11,scale=bits===8?1:257;
   data[i*c]=(170+q)*scale;data[i*c+1]=(125+q)*scale;data[i*c+2]=(95+q)*scale;
   if(bits===16)data[i*c]+=i%17;
   if(c===4)data[i*c+3]=i%11===0?max-1:max;
   region[i]=[0,64,128,255,255][i%5];
  }
  for(const settings of [[30,90,45,25,3,100],[100,0,0,0,8,67],[100,100,100,100,3,100],[0,0,0,0,1,100]]){
   const [smooth,texture,medium,coarse,radius,amount]=settings;
   const result=await E.render({w,h,c,data,region},{...E.defaults,smooth,texture,medium,coarse,radius,amount,even:0,red:0,yellow:0,hue:0,saturation:0,contrast:0,shadows:0,highlights:0,light:0,spot:0,localShadow:0,skin:false});
   cases.push({bits,w,h,c,data:Array.from(data),mask:Array.from(region),settings,expected:Array.from(result)});
  }
 }
 process.stdout.write(JSON.stringify(cases));
})().catch(e=>{console.error(e);process.exitCode=1});
