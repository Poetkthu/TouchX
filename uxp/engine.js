'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const unit=v=>clamp(v,0,1);
function retouch(input,w,h,c,s,cancel){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||![3,4].includes(c)||w*h>8000000||input.length!==w*h*c||!(input instanceof Uint8Array))throw Error('Unsupported image buffer or >8 MP');
 const out=new Uint8Array(input), amount=clamp(s.strength,0,100)/100*(1-.8*clamp(s.detail,0,100)/100),radius=clamp(Math.round(s.radius),1,8);
 if(!amount)return out;
 const dx=[-1,1,0,0,-1,1,-1,1],dy=[0,0,-1,1,-1,-1,1,1];
 for(let y=0;y<h;y++){
  if(cancel&&cancel())throw Error('Cancelled');
  for(let x=0;x<w;x++){
   const p=(y*w+x)*c,r=input[p],g=input[p+1],b=input[p+2];if(c===4&&input[p+3]!==255)continue;
   const blend=amount*(s.skinOnly?unit((r-b+3)/22)*unit((r-g+5)/15)*unit((Math.max(r,g,b)-Math.min(r,g,b)-3)/15):1);if(!blend)continue;
   let ar=r*2,ag=g*2,ab=b*2,total=2;
   for(let k=0;k<8;k++){
    const q=(clamp(y+dy[k]*radius,0,h-1)*w+clamp(x+dx[k]*radius,0,w-1))*c;if(c===4&&input[q+3]!==255)continue;
    let weight=unit(1-Math.max(Math.abs(r-input[q]),Math.abs(g-input[q+1]),Math.abs(b-input[q+2]))/48);weight*=weight;
    ar+=weight*input[q];ag+=weight*input[q+1];ab+=weight*input[q+2];total+=weight;
   }
   out[p]=Math.round(r+blend*(ar/total-r));out[p+1]=Math.round(g+blend*(ag/total-g));out[p+2]=Math.round(b+blend*(ab/total-b));
  }
 }
 return out;
}
module.exports={retouch};
