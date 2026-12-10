'use strict';
const M=require('./mask'), C=require('./color'), L=require('./local');
const createEngine = ()=>{
  const LIMIT=24000000;
  const defaults=Object.freeze({smooth:30,texture:90,medium:45,coarse:25,radius:3,even:12,red:8,yellow:0,hue:0,saturation:0,contrast:0,shadows:0,highlights:0,light:0,spot:0,localShadow:0,spotScale:5,amount:100,skin:false});
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const unit=x=>clamp(x,0,1);
  function settings(input={}){
    const number=(k,min,max)=>{const v=Number(input[k]??defaults[k]);if(!Number.isFinite(v))throw Error('Invalid '+k);return clamp(Math.round(v),min,max);};
    return {smooth:number('smooth',0,100),texture:number('texture',0,100),medium:number('medium',0,100),coarse:number('coarse',0,100),radius:number('radius',1,12),even:number('even',0,100),red:number('red',0,100),yellow:number('yellow',0,100),hue:number('hue',-30,30),saturation:number('saturation',-100,100),contrast:number('contrast',-100,100),shadows:number('shadows',-100,100),highlights:number('highlights',-100,100),light:number('light',-30,30),spot:number('spot',0,100),localShadow:number('localShadow',0,100),spotScale:number('spotScale',2,16),amount:number('amount',0,100),skin:input.skin===true};
  }
  function confidence(r,g,b){
    const l=.2126*r+.7152*g+.0722*b;
    return unit((r-b+3)/22)*unit((r-g+6)/18)*unit((Math.max(r,g,b)-Math.min(r,g,b)-2)/13)*unit((l-12)/30)*unit((253-l)/24);
  }
  function validate(p){
    if(!p||!Number.isInteger(p.w)||!Number.isInteger(p.h)||p.w<1||p.h<1||p.w*p.h>LIMIT||![3,4].includes(p.c)||!(p.data instanceof Uint8Array||p.data instanceof Uint16Array)||p.data.length!==p.w*p.h*p.c)throw Error('Invalid RGB buffer or image exceeds 24 MP');
    M.valid(p.region,p.w,p.h);
  }
  async function render(p,input={},options={}){
    validate(p);const s=settings(input),a=p.data,{w,h,c}=p;
    const max=a instanceof Uint16Array?65535:255, scale=255/max, out=options.mask?new Uint8Array(w*h*3):new a.constructor(a);
    const cancel=options.cancel||(()=>false),progress=options.progress||(()=>{}),pause=options.pause||(()=>Promise.resolve());
    const check=()=>{if(cancel())throw Error('Cancelled');};
    check();if(!options.mask&&(!s.amount||(!s.smooth&&!(s.even||s.red||s.yellow||s.hue||s.saturation||s.contrast||s.shadows||s.highlights||s.light||s.spot||s.localShadow)))){progress(1);return out;}
    const factor=Math.min(1,options.scale??1);
    if(!Number.isFinite(factor)||factor<=0)throw Error('Invalid preview scale');
    const fine=Math.max(1,Math.round(s.radius*factor/3));
    const medium=Math.max(fine,Math.round(s.radius*factor));
    const coarse=Math.max(medium,Math.round(s.radius*3*factor));
    const dx=[-1,1,0,0,-1,1,-1,1],dy=[0,0,-1,1,-1,-1,1,1],corrected=[0,0,0];
    const colorActive=!!(s.even||s.red||s.yellow||s.hue||s.saturation||s.contrast||s.shadows||s.highlights||s.light);
    for(let y=0;y<h;y++){
      check();
      for(let x=0;x<w;x++){
        const i=(y*w+x)*c,r=a[i]*scale,g=a[i+1]*scale,b=a[i+2]*scale;
        const m=(c===4&&a[i+3]!==max)?0:(s.skin?confidence(r,g,b):1)*p.region[y*w+x]/255;
        if(options.mask){const k=(y*w+x)*3,v=Math.round(255*m);out[k]=out[k+1]=out[k+2]=v;continue;}
        const mix=m*s.amount/100;if(!mix)continue;
        let fr=r*2,fg=g*2,fb=b*2,fw=2,mr=r*2,mg=g*2,mb=b*2,mw=2,cr=r*2,cg=g*2,cb=b*2,cw=2;
        for(let ring=0;ring<3;ring++){
          const rad=ring===0?fine:ring===1?medium:coarse, threshold=ring===0?24:ring===1?32:42;
          for(let k=0;k<8;k++){
            const q=(clamp(y+dy[k]*rad,0,h-1)*w+clamp(x+dx[k]*rad,0,w-1))*c;
            if((c===4&&a[q+3]!==max)||p.region[q/c]===0)continue;
            const nr=a[q]*scale,ng=a[q+1]*scale,nb=a[q+2]*scale;
            let wt=unit(1-Math.max(Math.abs(r-nr),Math.abs(g-ng),Math.abs(b-nb))/threshold);wt*=wt*p.region[q/c]/255;
            if(ring===2){cr+=wt*nr;cg+=wt*ng;cb+=wt*nb;cw+=wt;}else if(ring===1){mr+=wt*nr;mg+=wt*ng;mb+=wt*nb;mw+=wt;}else{fr+=wt*nr;fg+=wt*ng;fb+=wt*nb;fw+=wt;}
          }
        }
        fr/=fw;fg/=fw;fb/=fw;mr/=mw;mg/=mw;mb/=mw;cr/=cw;cg/=cw;cb/=cw;
        // Edge-aware telescoping bands, 100% retention preserves each band.
        const sm=s.smooth/100, bf=1-s.texture/100, bm=1-s.medium/100, bc=1-s.coarse/100;
        let rr=r+sm*(bf*(fr-r)+bm*(mr-fr)+bc*(cr-mr));
        let gg=g+sm*(bf*(fg-g)+bm*(mg-fg)+bc*(cg-mg));
        let bb=b+sm*(bf*(fb-b)+bm*(mb-fb)+bc*(cb-mb));
        if(colorActive){
          C.correct(r,g,b,cr,cg,cb,rr,gg,bb,s,corrected);
          rr=corrected[0];gg=corrected[1];bb=corrected[2];
        }
        if(s.spot||s.localShadow){
          const proposed=L.delta(p,x,y,r,g,b,s,factor,scale,max);
          const lift=clamp(proposed,-Math.max(0,Math.min(rr,gg,bb)),Math.max(0,255-Math.max(rr,gg,bb)));
          rr+=lift;gg+=lift;bb+=lift;
        }
        out[i]=Math.round(clamp(r+mix*(rr-r),0,255)/scale);
        out[i+1]=Math.round(clamp(g+mix*(gg-g),0,255)/scale);
        out[i+2]=Math.round(clamp(b+mix*(bb-b),0,255)/scale);
      }
      if((y+1)%16===0){progress((y+1)/h);await pause();check();}
    }
    check();progress(1);return out;
  }
  function comparison(p,result){validate(p);if(!(result instanceof p.data.constructor)||result.length!==p.data.length)throw Error('Preview mismatch');const out=new result.constructor(result);for(let y=0;y<p.h;y++){const start=y*p.w*p.c;out.set(p.data.subarray(start,start+Math.floor(p.w/2)*p.c),start);}return out;}
  return {LIMIT,defaults,settings,confidence,validate,render,comparison};
};
module.exports = createEngine();
