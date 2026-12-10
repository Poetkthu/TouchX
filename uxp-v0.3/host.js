'use strict';
const M=require('./mask');
module.exports = (ps,E)=>{
  const {app,constants:C,imaging,core,action}=ps;
  const fail=msg=>{throw Error(msg);};
  function current(){
    if(!app.documents.length)fail('Open a photo in Photoshop.');
    const d=app.activeDocument;
    const bit=d.bitsPerChannel===C.BitsPerChannelType.EIGHT?8:d.bitsPerChannel===C.BitsPerChannelType.SIXTEEN?16:0;
    if(d.mode!==C.DocumentMode.RGB||!bit)fail('Use RGB 8-bit or 16-bit.');
    if(d.activeLayers.length!==1)fail('Select one full-canvas pixel layer.');
    const l=d.activeLayers[0],w=Number(d.width),h=Number(d.height),b=l.boundsNoEffects;
    if(l.kind!==C.LayerKind.NORMAL||!l.visible||l.opacity!==100||l.fillOpacity!==100||l.blendMode!==C.BlendMode.NORMAL||l.isClippingMask||l.parent)fail('Use a visible, top-level, Normal pixel layer at 100% opacity and fill.');
    if(!d.selection||d.selection.bounds===null||d.quickMaskMode)fail('Select the skin in Photoshop and exit Quick Mask first.');
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>E.LIMIT||!b||b.left!==0||b.top!==0||b.right!==w||b.bottom!==h)fail('Use a full-canvas image up to 24 MP.');
    const profile=d.colorProfileName;if(!profile||profile==='None')fail('Assign the correct RGB color profile first.');
    const history=d.activeHistoryState&&d.activeHistoryState.id;if(!Number.isInteger(history))fail('Cannot verify document history.');
    const bsel=d.selection.bounds;
    if(!bsel||![bsel.left,bsel.top,bsel.right,bsel.bottom].every(Number.isFinite))fail('Cannot verify selection bounds.');
    return {d,l,w,h,bit,profile,history,docId:d.id,layerId:l.id,selectionKey:[bsel.left,bsel.top,bsel.right,bsel.bottom].join(',')};
  }
  function same(a,b){return ['docId','layerId','w','h','bit','profile','history','selectionKey'].every(k=>a[k]===b[k]);}
  async function validateLayer(ctx){
    const [desc]=await action.batchPlay([{_obj:'get',_target:[{_ref:'layer',_id:ctx.layerId},{_ref:'document',_id:ctx.docId}],_options:{dialogOptions:'dontDisplay'}}],{});
    if(!desc||desc._obj==='error')fail('Cannot inspect layer safely.');
    if(desc.hasUserMask||desc.hasVectorMask||desc.hasFilterMask||desc.layerEffects||desc.group)fail('Use a plain pixel layer without masks, styles or clipping. Create a merged copy first.');
  }
  function assertCurrent(ctx){if(!same(ctx,current()))fail('Document or layer changed. Reload source.');}
  async function readSelection(ctx){
    const v=await imaging.getSelection({documentID:ctx.docId,sourceBounds:{left:0,top:0,right:ctx.w,bottom:ctx.h}});
    try{
      const p=v.imageData,raw=await p.getData({chunky:true});
      if(p.components!==1||!(raw instanceof Uint8Array))fail('Unexpected selection format; use an 8-bit selection.');
      const m=M.pack(raw,ctx.w,ctx.h,v.sourceBounds,p.width,p.height);
      if(M.coverage(m)===0)fail('Selection is empty.');
      return m;
    }finally{v.imageData.dispose();}
  }
  async function read(ctx,mode='full',region){
    M.valid(region,ctx.w,ctx.h);
    const o={documentID:ctx.docId,layerID:ctx.layerId,colorSpace:'RGB',colorProfile:ctx.profile,componentSize:mode==='full'?ctx.bit:8,applyAlpha:false};
    if(mode==='fit')o.targetSize={width:Math.max(1,Math.round(ctx.w*Math.min(1,720/Math.max(ctx.w,ctx.h)))),height:Math.max(1,Math.round(ctx.h*Math.min(1,720/Math.max(ctx.w,ctx.h))))};
    if(mode==='detail'){const w=Math.min(480,ctx.w),h=Math.min(480,ctx.h),x=Math.floor((ctx.w-w)/2),y=Math.floor((ctx.h-h)/2);o.sourceBounds={left:x,top:y,right:x+w,bottom:y+h};}
    const v=await imaging.getPixels(o);
    try{
      const p=v.imageData,raw=await p.getData({chunky:true,fullRange:true});
      const Type=o.componentSize===16?Uint16Array:Uint8Array;
      if(!(raw instanceof Type))fail('Unexpected pixel depth.');
      const data=new Type(raw),out={data,w:p.width,h:p.height,c:p.components,profile:p.colorProfile||ctx.profile,scale:mode==='fit'?Math.min(p.width/ctx.w,p.height/ctx.h):1};
      if(mode==='detail'){
        const b=v.sourceBounds,request=o.sourceBounds;
        if(!b||b.left!==request.left||b.top!==request.top||out.w!==request.right-request.left||out.h!==request.bottom-request.top)fail('Unexpected detail crop bounds.');
        out.region=M.crop(region,ctx.w,ctx.h,request.left,request.top,out.w,out.h);
      }else if(mode==='fit'){
        if(out.w!==o.targetSize.width||out.h!==o.targetSize.height)fail('Unexpected fit preview dimensions.');
        out.region=M.fit(region,ctx.w,ctx.h,out.w,out.h);
      }else out.region=region;
      E.validate(out);
      if(out.profile!==ctx.profile)fail('Pixel color profile differs from document.');
      if(out.c===4){const max=Type===Uint16Array?65535:255;for(let i=3;i<data.length;i+=4)if(data[i]!==max)fail('Transparent pixels not supported. Create an opaque merged copy.');}
      if(mode==='full'&&(out.w!==ctx.w||out.h!==ctx.h||!v.sourceBounds||v.sourceBounds.left!==0||v.sourceBounds.top!==0))fail('Unexpected full-resolution bounds.');
      return out;
    }finally{v.imageData.dispose();}
  }
  async function load(mode,expected){const ctx=current();if(expected&&!same(ctx,expected))fail('Source changed. Reload source.');await validateLayer(ctx);const region=await readSelection(ctx);if(expected&&(!expected.region||!M.equal(region,expected.region)))fail('Selection changed. Reload layer.');const p=await read(ctx,mode,region);assertCurrent(ctx);ctx.region=region;return {ctx,p,coverage:M.coverage(region)};}
  async function encode(p,bytes,mask=false){
    const c=mask?3:p.c,rgb=new Uint8Array(p.w*p.h*3);for(let a=0,b=0;a<bytes.length;a+=c,b+=3){rgb[b]=bytes[a];rgb[b+1]=bytes[a+1];rgb[b+2]=bytes[a+2];}
    const img=await imaging.createImageDataFromBuffer(rgb,{width:p.w,height:p.h,components:3,colorSpace:'RGB',colorProfile:p.profile});
    try{return 'data:image/jpeg;base64,'+await imaging.encodeImageData({imageData:img,base64:true});}finally{img.dispose();}
  }
  async function apply(expected,s,hooks={}){
    const pause=hooks.pause||(()=>Promise.resolve()),notify=hooks.progress||(()=>{}),userCancel=hooks.cancel||(()=>false);
    return core.executeAsModal(async ex=>{
      const ctx=current();if(!same(expected,ctx))fail('Source changed. Reload source.');
      await validateLayer(ctx);
      const check=()=>{if(ex.isCancelled||userCancel())fail('Cancelled');};
      check();const region=await readSelection(ctx);if(!expected.region||!M.equal(region,expected.region))fail('Selection changed. Reload layer.');const p=await read(ctx,'full',region);check();
      const report=(v)=>{notify(v);if(typeof ex.reportProgress==='function')ex.reportProgress({value:v,commandName:'TouchX Retouch'});};
      const output=await E.render(p,s,{pause,cancel:()=>ex.isCancelled||userCancel(),progress:v=>report(v*.9)});
      check();assertCurrent(ctx);
      const img=await imaging.createImageDataFromBuffer(output,{width:p.w,height:p.h,components:p.c,colorSpace:'RGB',colorProfile:p.profile,fullRange:true});
      let history=null,selectionImage=null;
      try{
        selectionImage=await imaging.createImageDataFromBuffer(region,{width:ctx.w,height:ctx.h,components:1,colorSpace:'Grayscale',colorProfile:'Gray Gamma 2.2',chunky:false});
        check();history=await ex.hostControl.suspendHistory({documentID:ctx.docId,name:'TouchX Retouch'});
        await ctx.d.selection.deselect();check();
        const layer=await ctx.d.createLayer({name:'TouchX Retouch'});check();
        await layer.move(ctx.l,C.ElementPlacement.PLACEBEFORE);check();
        await imaging.putPixels({documentID:ctx.docId,layerID:layer.id,imageData:img,replace:true,targetBounds:{left:0,top:0}});
        check();await imaging.putSelection({documentID:ctx.docId,imageData:selectionImage,replace:true,targetBounds:{left:0,top:0}});check();await ex.hostControl.resumeHistory(history,true);history=null;
        return layer.id;
      }catch(e){if(history!==null)await ex.hostControl.resumeHistory(history,false);throw e;}
      finally{if(selectionImage)selectionImage.dispose();img.dispose();}
    },{commandName:'TouchX Retouch'});
  }
  return {current,same,load,encode,apply};
};
