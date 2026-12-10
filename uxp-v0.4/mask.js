'use strict';
module.exports=(function maskFactory(){
 const LIMIT=24000000;
 function dimensions(w,h){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>LIMIT)throw Error('Invalid mask dimensions');}
 function valid(m,w,h){dimensions(w,h);if(!(m instanceof Uint8Array)||m.length!==w*h)throw Error('Invalid mask buffer');return m;}
 function pack(raw,w,h,bounds,sw,sh){
  dimensions(w,h);valid(raw,sw,sh);
  const {left,top,right,bottom}=bounds||{};
  if(![left,top,right,bottom].every(Number.isInteger)||left<0||top<0||right>w||bottom>h||right-left!==sw||bottom-top!==sh)throw Error('Unexpected selection bounds; reload selection.');
  if(left===0&&top===0&&sw===w&&sh===h)return new Uint8Array(raw);
  const out=new Uint8Array(w*h);for(let y=0;y<sh;y++)out.set(raw.subarray(y*sw,(y+1)*sw),(top+y)*w+left);return out;
 }
 function crop(m,w,h,left,top,sw,sh){valid(m,w,h);dimensions(sw,sh);if(![left,top].every(Number.isInteger)||left<0||top<0||left+sw>w||top+sh>h)throw Error('Crop outside image');const out=new Uint8Array(sw*sh);for(let y=0;y<sh;y++){const i=(top+y)*w+left;out.set(m.subarray(i,i+sw),y*sw);}return out;}
 function fit(m,w,h,tw,th){valid(m,w,h);dimensions(tw,th);if(tw>w||th>h)throw Error('Unexpected mask upsample');if(tw===w&&th===h)return new Uint8Array(m);const out=new Uint8Array(tw*th);for(let y=0;y<th;y++){const top=Math.floor(y*h/th),bottom=Math.max(top+1,Math.floor((y+1)*h/th));for(let x=0;x<tw;x++){const left=Math.floor(x*w/tw),right=Math.max(left+1,Math.floor((x+1)*w/tw));let sum=0;for(let sy=top;sy<bottom;sy++)for(let sx=left;sx<right;sx++)sum+=m[sy*w+sx];out[y*tw+x]=Math.round(sum/((bottom-top)*(right-left)));}}return out;}
 function equal(a,b){if(!(a instanceof Uint8Array)||!(b instanceof Uint8Array)||a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
 function coverage(m){if(!(m instanceof Uint8Array)||!m.length)throw Error('Invalid mask');let sum=0;for(let i=0;i<m.length;i++)sum+=m[i];return sum/(255*m.length);}
 return {valid,pack,crop,fit,equal,coverage};
})();
