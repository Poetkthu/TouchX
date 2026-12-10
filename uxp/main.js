'use strict';
const {app,core,imaging,constants}=require('photoshop');
const {retouch}=require('./engine.js');
const $=id=>document.getElementById(id);
const MAX=8000000, DEFAULT={strength:35,detail:70,radius:2,skinOnly:true};
let loaded=null, busy=false, mode='compare', revision=0, timer=null;
const settings=()=>({strength:Number($('strength').value),detail:Number($('detail').value),radius:Number($('radius').value),skinOnly:$('skin').checked});
const status=s=>{$('status').textContent=s;};
function setBusy(b){busy=b;for(const id of ['load','apply','reset','original','result','compare','strength','detail','radius','skin'])$(id).disabled=b||(id==='apply'&&!loaded);}
function current(){
 if(!app.documents.length)throw Error('Open an RGB document first.');const d=app.activeDocument;
 if(d.mode!==constants.DocumentMode.RGB||d.bitsPerChannel!==constants.BitsPerChannelType.EIGHT)throw Error('Use RGB 8-bit mode.');
 if(d.activeLayers.length!==1)throw Error('Select exactly one pixel layer.');const l=d.activeLayers[0];
 if(l.kind!==constants.LayerKind.NORMAL)throw Error('Select a raster pixel layer.');
 if(!l.visible||l.opacity!==100||l.blendMode!==constants.BlendMode.NORMAL)throw Error('Use a visible, opaque, Normal pixel layer.');
 if(!d.selection||!('bounds' in d.selection))throw Error('Selection API unavailable; use Photoshop 25.0 or newer.');
 if(d.selection.bounds!==null)throw Error('Deselect the active selection first.');
 const b=l.boundsNoEffects,w=Number(d.width),h=Number(d.height);
 if(w*h>MAX||b.left!==0||b.top!==0||b.right!==w||b.bottom!==h)throw Error('Use a full-canvas layer, maximum 8 MP.');
 return {d,l,w,h};
}
async function pixels(ctx,preview){
 const o={documentID:ctx.d.id,layerID:ctx.l.id,componentSize:8,colorSpace:'RGB',colorProfile:'sRGB IEC61966-2.1',applyAlpha:false};
 if(preview){const scale=Math.min(1,640/Math.max(ctx.w,ctx.h));o.targetSize={width:Math.max(1,Math.round(ctx.w*scale)),height:Math.max(1,Math.round(ctx.h*scale))};}
 const v=await imaging.getPixels(o);try{const p=v.imageData,data=new Uint8Array(await p.getData({chunky:true}));if(![3,4].includes(p.components))throw Error('Unsupported channels');if(p.components===4)for(let i=3;i<data.length;i+=4)if(data[i]!==255)throw Error('Transparent layers are not supported in v0.1.');return {data,w:p.width,h:p.height,c:p.components,profile:p.colorProfile,bounds:v.sourceBounds};}finally{v.imageData.dispose();}
}
async function encode(p,bytes){const rgb=new Uint8Array(p.w*p.h*3);for(let a=0,b=0;a<bytes.length;a+=p.c,b+=3){rgb[b]=bytes[a];rgb[b+1]=bytes[a+1];rgb[b+2]=bytes[a+2];}const obj=await imaging.createImageDataFromBuffer(rgb,{width:p.w,height:p.h,components:3,colorSpace:'RGB',colorProfile:p.profile||'sRGB IEC61966-2.1'});try{return 'data:image/jpeg;base64,'+await imaging.encodeImageData({imageData:obj,base64:true});}finally{obj.dispose();}}
async function preview(){if(!loaded||busy)return;const n=++revision,p=loaded.p,s=settings();try{s.radius=Math.max(1,Math.round(s.radius*p.w/loaded.w));let bytes=mode==='original'?p.data:retouch(p.data,p.w,p.h,p.c,s);if(mode==='compare'){for(let y=0;y<p.h;y++){const start=y*p.w*p.c;bytes.set(p.data.subarray(start,start+Math.floor(p.w/2)*p.c),start);}}const url=await encode(p,bytes);if(n!==revision)return;$('image').src=url;$('image').style.display='block';$('empty').style.display='none';status(`${mode==='compare'?'Original / Result':mode==='original'?'Original':'Result'} · ${p.w} × ${p.h} preview`);}catch(e){if(n===revision)status(e.message||String(e));}}
function queue(){++revision;clearTimeout(timer);timer=setTimeout(preview,100);}
$('load').addEventListener('click',async()=>{if(busy)return;loaded=null;++revision;setBusy(true);$('image').style.display='none';$('empty').style.display='block';$('layername').textContent='No layer loaded';status('Reading pixel layer…');try{const ctx=current(),p=await pixels(ctx,true);loaded={doc:ctx.d.id,layer:ctx.l.id,w:ctx.w,h:ctx.h,p};$('layername').textContent=ctx.l.name;status('Layer loaded');}catch(e){status(e.message||String(e));}finally{setBusy(false);}if(loaded)queue();});
for(const id of ['strength','detail','radius','skin']){for(const evt of ['input','change'])$(id).addEventListener(evt,queue);}
for(const id of ['original','result','compare'])$(id).addEventListener('click',()=>{mode=id;queue();});
$('reset').addEventListener('click',()=>{for(const id of ['strength','detail','radius'])$(id).value=DEFAULT[id];$('skin').checked=true;queue();});
$('apply').addEventListener('click',async()=>{if(!loaded||busy)return;const ref=loaded,s=settings();++revision;setBusy(true);status('Rendering full resolution…');try{
 await core.executeAsModal(async execution=>{
  const ctx=current();if(ctx.d.id!==ref.doc||ctx.l.id!==ref.layer||ctx.w!==ref.w||ctx.h!==ref.h)throw Error('Layer changed. Load it again.');
  const p=await pixels(ctx,false);if(p.w!==ctx.w||p.h!==ctx.h||p.bounds.left!==0||p.bounds.top!==0)throw Error('Unexpected pixel bounds; no changes made.');
  const bytes=retouch(p.data,p.w,p.h,p.c,s,()=>execution.isCancelled);if(execution.isCancelled)throw Error('Cancelled');
  const img=await imaging.createImageDataFromBuffer(bytes,{width:p.w,height:p.h,components:p.c,colorSpace:'RGB',colorProfile:p.profile||'sRGB IEC61966-2.1'});
  let history=null;try{history=await execution.hostControl.suspendHistory({documentID:ctx.d.id,name:'TouchX Retouch'});const layer=await ctx.l.duplicate();layer.name='TouchX Retouch';await imaging.putPixels({documentID:ctx.d.id,layerID:layer.id,imageData:img,replace:true,targetBounds:{left:0,top:0}});await execution.hostControl.resumeHistory(history,true);history=null;}catch(e){if(history!==null)await execution.hostControl.resumeHistory(history,false);throw e;}finally{img.dispose();}
 },{commandName:'TouchX Retouch'});loaded=null;$('layername').textContent='Output created — load layer again';status('Applied to a duplicate layer. Original retained.');
 }catch(e){status(e.message||String(e));}finally{setBusy(false);}});
