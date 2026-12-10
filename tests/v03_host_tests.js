'use strict';
const run = async(M,E,makeHost)=>{
 let n=0;const check=(x,label)=>{if(!x)throw Error("FAIL "+label);n++;};
 const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const w=4,h=3,original=new Uint8Array(w*h*3);for(let i=0;i<w*h;i++)original.set([170,130,100],i*3);
 let selection=Uint8Array.from([0,0,0,0,0,255,128,0,0,64,255,0]),initial=new Uint8Array(selection),log=[],written=null,failWrite=false,failRestore=false,cancelAfterDeselect=false,historyState=null;
 const bounds={left:1,top:1,right:3,bottom:3},profile="sRGB IEC61966-2.1";
 const C={DocumentMode:{RGB:"rgb"},BitsPerChannelType:{EIGHT:8,SIXTEEN:16},LayerKind:{NORMAL:"pixel"},BlendMode:{NORMAL:"normal"},ElementPlacement:{PLACEBEFORE:"before"}};
 const l={id:2,name:"Portrait",kind:"pixel",visible:true,opacity:100,fillOpacity:100,blendMode:"normal",parent:null,isClippingMask:false,boundsNoEffects:{left:0,top:0,right:w,bottom:h}};
 const d={id:1,width:w,height:h,mode:"rgb",bitsPerChannel:8,activeLayers:[l],selection:{bounds,async deselect(){log.push("deselect");this.bounds=null;selection.fill(0);}},quickMaskMode:false,colorProfileName:profile,activeHistoryState:{id:10},async createLayer(){log.push("create");return{id:3,async move(){log.push("move")}}}};
 const gray=()=>({width:2,height:2,components:1,async getData(){return M.crop(selection,w,h,1,1,2,2)},dispose(){log.push("disposeSelectionRead")}});
 const ps={app:{documents:[d],activeDocument:d},constants:C,action:{batchPlay:async()=>[{}]},imaging:{
  async getSelection(){return{imageData:gray(),sourceBounds:bounds}},
  async getPixels(o){const crop=o.sourceBounds||{left:0,top:0,right:w,bottom:h};const width=crop.right-crop.left,height=crop.bottom-crop.top;const p=new Uint8Array(width*height*3);for(let y=0;y<height;y++){const i=((crop.top+y)*w+crop.left)*3;p.set(original.subarray(i,i+width*3),y*width*3);}return {sourceBounds:crop,imageData:{width,height,components:3,colorProfile:profile,async getData(){return p},dispose(){log.push("disposePixels")}}}},
  async createImageDataFromBuffer(bytes,options){return{bytes:new bytes.constructor(bytes),options,dispose(){log.push("dispose:"+options.colorSpace)}}},
  async putPixels(o){if(d.selection.bounds!==null)throw Error("active selection at write");log.push("write:"+o.layerID);if(failWrite)throw Error("injected write error");written=o.imageData.bytes;},
  async putSelection(o){log.push("restore");if(failRestore)throw Error("injected restore error");selection=new Uint8Array(o.imageData.bytes);d.selection.bounds=bounds;},
  async encodeImageData(){return "abc"}
 },core:{executeAsModal:async fn=>fn({get isCancelled(){return cancelAfterDeselect&&log.includes("deselect")},hostControl:{async suspendHistory(){historyState={selection:new Uint8Array(selection),bounds:d.selection.bounds,written};log.push("suspend");return 9},async resumeHistory(_,commit){log.push("commit:"+commit);if(!commit){selection=historyState.selection;d.selection.bounds=historyState.bounds;written=historyState.written;}}}})}};
 const H=makeHost(ps,E),s={smooth:0,even:0,red:0,light:20,amount:100,skin:false};
 const loaded=await H.load("fit");check(eq(loaded.ctx.region,initial),"trimmed selection maps to document");
 check(eq(loaded.p.region,initial),"fit matches full small source");
 check(log.includes("disposeSelectionRead")&&log.includes("disposePixels"),"read buffers disposed");
 const detail=await H.load("detail",loaded.ctx);check(eq(detail.p.region,initial),"detail matches selection");
 log=[];check(await H.apply(loaded.ctx,s)===3,"new layer ID");
 check(log.includes("write:3")&&!log.includes("write:2")&&log.includes("commit:true"),"only new layer committed");
 check(eq(selection,initial)&&d.selection.bounds!==null&&log.includes("restore"),"selection restored");
 check(log.indexOf("suspend")<log.indexOf("deselect")&&log.indexOf("restore")<log.indexOf("commit:true"),"transaction order");
 check(written[0]===original[0]&&written[15]>original[15]&&written[18]>original[18],"output restricted to selection");
 check(log.includes("dispose:RGB")&&log.includes("dispose:Grayscale"),"all output buffers disposed");
 selection[6]=127;log=[];let threw=false;try{await H.apply(loaded.ctx,s)}catch(e){threw=true}check(threw&&!log.includes("create"),"same bounds changed selection rejected");selection=new Uint8Array(initial);
 failWrite=true;log=[];threw=false;try{await H.apply(loaded.ctx,s)}catch(e){threw=true}check(threw&&log.includes("commit:false")&&eq(selection,initial),"write failure rollback");failWrite=false;
 failRestore=true;log=[];threw=false;try{await H.apply(loaded.ctx,s)}catch(e){threw=true}check(threw&&log.includes("commit:false")&&eq(selection,initial),"restore failure rollback");failRestore=false;
 cancelAfterDeselect=true;log=[];threw=false;try{await H.apply(loaded.ctx,s)}catch(e){threw=true}check(threw&&log.includes("commit:false")&&!log.includes("create")&&eq(selection,initial),"cancel after deselect rollback");cancelAfterDeselect=false;
 d.selection.bounds=null;log=[];threw=false;try{await H.load("fit")}catch(e){threw=true}check(threw&&!log.includes("disposePixels"),"no selection rejects before pixels");d.selection.bounds=bounds;
 return n;
};
run(require('../uxp-v0.3/mask'),require('../uxp-v0.3/engine'),require('../uxp-v0.3/host')).then(n=>console.log('PASS '+n+' mocked host checks')).catch(e=>{console.error(e);process.exitCode=1;});
