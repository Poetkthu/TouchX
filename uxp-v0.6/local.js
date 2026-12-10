'use strict';
module.exports=(function localFactory(){
 const dx=[-1,1,0,0,-1,1,-1,1],dy=[0,0,-1,1,-1,-1,1,1];
 const luma=(r,g,b)=>.2126*r+.7152*g+.0722*b;
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 function reference(p,x,y,radius,scale,max){
  const {w,h,c,data,region}=p;
  let lo=Infinity,hi=-Infinity,redLo=Infinity,redHi=-Infinity,blueLo=Infinity,blueHi=-Infinity,sum=0,count=0;
  for(let k=0;k<8;k++){
   const sx=x+dx[k]*radius,sy=y+dy[k]*radius;
   if(sx<0||sy<0||sx>=w||sy>=h)continue;
   const j=sy*w+sx,i=j*c;
   if(region[j]<128||(c===4&&data[i+3]!==max))continue;
   const r=data[i]*scale,g=data[i+1]*scale,b=data[i+2]*scale,lum=luma(r,g,b),u=r-g,v=b-g;
   lo=Math.min(lo,lum);hi=Math.max(hi,lum);redLo=Math.min(redLo,u);redHi=Math.max(redHi,u);blueLo=Math.min(blueLo,v);blueHi=Math.max(blueHi,v);
   sum+=lum;count++;
  }
  if(count<6||hi-lo>24||redHi-redLo>20||blueHi-blueLo>20)return null;
  return sum/count;
 }
 function delta(p,x,y,r,g,b,s,factor,scale,max){
  const y0=luma(r,g,b),rad=Math.max(1,Math.round(s.spotScale*factor));
  let change=0;
  if(s.spot){
   const ref=reference(p,x,y,rad,scale,max);
   if(ref!==null){const d=ref-y0,mag=Math.abs(d);
    const gate=clamp((mag-5)/8,0,1)*clamp((80-mag)/30,0,1);
    change+=clamp(d,-18,18)*gate*s.spot/100;
   }
  }
  if(s.localShadow){
   const ref=reference(p,x,y,Math.max(rad+1,Math.round(s.spotScale*3*factor)),scale,max);
   if(ref!==null){const d=ref-y0;
    const gate=clamp((d-4)/10,0,1)*clamp((80-d)/30,0,1);
    change+=clamp(d,0,22)*gate*s.localShadow/100;
   }
  }
  return clamp(change,-18,22);
 }
 return {delta,reference};
})();
