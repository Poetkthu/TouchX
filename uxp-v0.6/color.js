'use strict';
module.exports=(function makeColor(){
 const wr=.2126,wg=.7152,wb=.0722;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),unit=v=>clamp(v,0,1);
 const luma=(r,g,b)=>wr*r+wg*g+wb*b;
 function correct(r,g,b,cr,cg,cb,rr,gg,bb,s,out){
  const y=luma(r,g,b),cy=luma(cr,cg,cb),even=s.even/100*.65;
  const dr=-Math.max(0,(r-g)-(cr-cg))*s.red/100*.6;
  const dy=-Math.max(0,(r+g)*.5-b-((cr+cg)*.5-cb))*s.yellow/100*.6;
  const dg=-wr*dr-wb*(.5*dr-dy);
  rr+=even*((cr-cy)-(r-y))+dg+dr;
  gg+=even*((cg-cy)-(g-y))+dg;
  bb+=even*((cb-cy)-(b-y))+dg+.5*dr-dy;
  const base=luma(rr,gg,bb),u=rr-gg,v=(rr+gg)*.5-bb;
  const angle=s.hue*Math.PI/180,sat=1+s.saturation/100;
  const a=(u*Math.cos(angle)-v*Math.sin(angle))*sat,z=(u*Math.sin(angle)+v*Math.cos(angle))*sat;
  const gc=-wr*a-wb*(.5*a-z),rc=gc+a,bc=gc+.5*a-z;
  const t=unit(base/255),gate=unit(base/48)*unit((255-base)/55);
  const target=clamp(base+gate*(s.light/30*12+s.shadows/100*24*(1-t)**2+s.highlights/100*24*t*t+s.contrast/100*(base-127.5)*.5),0,255);
  let f=1;
  for(const c of [rc,gc,bc]){
   if(c>0)f=Math.min(f,(255-target)/c);
   else if(c<0)f=Math.min(f,target/-c);
  }
  f=unit(f);out[0]=clamp(target+rc*f,0,255);out[1]=clamp(target+gc*f,0,255);out[2]=clamp(target+bc*f,0,255);
 }
 return {correct,luma};
})();
