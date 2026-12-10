'use strict';
const E=require('./rust-render'),H=require('./host')(require('photoshop'),E);
const $=id=>document.getElementById(id);
const presets={"Natural":{"smooth":30,"texture":90,"medium":45,"coarse":25,"radius":3,"even":12,"red":8,"yellow":0,"hue":0,"saturation":0,"contrast":0,"shadows":0,"highlights":0,"light":0,"spot":0,"localShadow":0,"spotScale":5,"amount":100,"skin":false},"Editorial":{"smooth":18,"texture":97,"medium":70,"coarse":55,"radius":2,"even":8,"red":8,"yellow":0,"hue":0,"saturation":0,"contrast":0,"shadows":0,"highlights":0,"light":0,"spot":0,"localShadow":0,"spotScale":5,"amount":100,"skin":false},"Beauty":{"smooth":48,"texture":82,"medium":30,"coarse":15,"radius":4,"even":22,"red":15,"yellow":0,"hue":0,"saturation":0,"contrast":0,"shadows":0,"highlights":0,"light":0,"spot":0,"localShadow":0,"spotScale":5,"amount":100,"skin":false}};
const keys=['smooth','texture','medium','coarse','radius','even','red','yellow','hue','saturation','contrast','shadows','highlights','light','spot','localShadow','spotScale','amount'];
let loaded=null,job=false,stopped=false,mode='compare',zoom='fit',generation=0,timer=null,rendering=false,again=false;
const previewCache = new WeakMap();
const pause=()=>new Promise(r=>setTimeout(r,0));
function status(message){$('status').textContent=message;}
function getSettings(){const o={skin:$('skin').checked};keys.forEach(k=>o[k]=Number($(k).value));return E.settings(o);}
function updateLabels(){const s=getSettings();keys.forEach(k=>{$(k+'Value').textContent=String(s[k])+((k==='radius'||k==='spotScale')?' px':'');});}
function controls(){
 updateSplitControl();
 const busy=job;for(const k of ['load','importMask','fit','detail','natural','editorial','beauty','localOnly','reset','skin',...keys])$(k).disabled=busy||(['fit','detail'].includes(k)&&!loaded);
 for(const k of ['original','result','compare','mask'])$(k).disabled=busy||!loaded;
 $('apply').disabled=busy||!loaded||rendering;
 $('cancel').disabled=!busy;
}
function mark(){updateSplitControl();for(const k of ['original','result','compare','mask'])$(k).setAttribute('aria-pressed',String(mode===k));for(const k of ['fit','detail'])$(k).setAttribute('aria-pressed',String(zoom===k));}
function showEmpty(){ $('image').style.display='none';$('empty').style.display='block';}
function usePreset(p){keys.forEach(k=>{$(k).value=p[k];});$('skin').checked=p.skin;updateLabels();queue();}
function queue(){generation++;clearTimeout(timer);if(!loaded||job)return;timer=setTimeout(preview,100);}
function updateSplitControl() {
  $('splitControl').style.display = loaded && mode === 'compare' ? 'block' : 'none';
  $('splitPosition').disabled = job || !loaded;
  $('splitValue').textContent = $('splitPosition').value + '%';
}

async function previewPixels(p, settings, view, options) {
  if (view === 'original') return p.data;
  if (view === 'mask') return E.render(p, settings, options);
  const key = JSON.stringify(settings);
  let entry = previewCache.get(p);
  if (!entry || entry.key !== key) {
    const pixels = await E.render(p, settings, options);
    entry = {key, pixels};
    previewCache.set(p, entry);
  }
  if (view === 'result') return entry.pixels;
  const originalColumns = Math.floor(p.w * Number($('splitPosition').value) / 100);
  if (originalColumns === 0) return entry.pixels;
  if (originalColumns === p.w) return p.data;
  const output = entry.pixels.slice();
  const rowSize = p.w * p.c;
  for (let offset = 0; offset < output.length; offset += rowSize) {
    output.set(p.data.subarray(offset, offset + originalColumns * p.c), offset);
  }
  return output;
}

for (const evt of ['input', 'change']) {
  $('splitPosition').addEventListener(evt, () => {
    updateSplitControl();
    queue();
  });
}

async function preview(){
 if(job||!loaded)return;if(rendering){again=true;return;}
 rendering=true;again=false;controls();const n=generation,p=loaded.p,s=getSettings(),m=mode;
 try{
  status('Updating preview…');const bytes=await previewPixels(p,s,m,{scale:p.scale,mask:m==='mask',pause,cancel:()=>n!==generation||job});
  const url=await H.encode(p,bytes,m==='mask');
  if(n!==generation||job)return;
  $('image').src=url;$('image').style.display='block';$('empty').style.display='none';
  status((m==='mask'?'Effective selection mask':m==='compare'?'Original / Result':m==='original'?'Original':'Result')+' · '+(zoom==='detail'?'Native-resolution center crop':'Fit preview'));
 }catch(e){if(n===generation&&!job)status(e.message||String(e));}
 finally{rendering=false;controls();if(again||n!==generation){if(loaded&&!job)queue();}}
}
async function load(nextZoom,keep){
 if(job)return;const expected=keep&&loaded?loaded.ctx:null;job=true;stopped=false;generation++;clearTimeout(timer);controls();status('Reading layer…');showEmpty();
 try{const value=await H.load(nextZoom,expected);if(stopped)throw Error('Cancelled');loaded=value;zoom=nextZoom;$('source').textContent=value.ctx.l.name+' · '+value.ctx.w+' × '+value.ctx.h+' · '+value.ctx.bit+' bit · '+(value.coverage*100).toFixed(1)+'% selected';status('Source loaded');mark();}
 catch(e){loaded=null;$('source').textContent='No source loaded';status(e.message||String(e));}
 finally{job=false;controls();if(loaded)queue();}
}
$('load').addEventListener('click',()=>load('fit',false));
$('fit').addEventListener('click',()=>load('fit',true));$('detail').addEventListener('click',()=>load('detail',true));
for(const k of ['original','result','compare','mask'])$(k).addEventListener('click',()=>{mode=k;mark();queue();});
for(const k of keys)for(const evt of ['input','change'])$(k).addEventListener(evt,()=>{updateLabels();queue();});
$('skin').addEventListener('change',queue);
for(const k of ['natural','editorial','beauty'])$(k).addEventListener('click',()=>usePreset(presets[k[0].toUpperCase()+k.slice(1)]));
$('localOnly').addEventListener('click',()=>usePreset({...E.defaults,smooth:0,even:0,red:0,spot:35,localShadow:0}));
$('reset').addEventListener('click',()=>usePreset(E.defaults));
$('cancel').addEventListener('click',()=>{stopped=true;status('Cancelling…');});
$('apply').addEventListener('click',async()=>{
 if(!loaded||job||rendering)return;const source=loaded.ctx,s=getSettings();
 job=true;stopped=false;generation++;clearTimeout(timer);controls();status('Preparing full resolution…');
 try{await H.apply(source,s,{pause,cancel:()=>stopped,progress:v=>status('Rendering '+Math.round(v*100)+'%')});loaded=null;showEmpty();$('source').textContent='Output created — reload a layer';status('Done. Original retained; selection restored. Adjust output opacity in Photoshop.');}
 catch(e){status(e.message||String(e));}
 finally{job=false;controls();}
});
mark();updateLabels();controls();

E.onRender((operation, engine, reason) => {
  const line = document.getElementById('renderEngine');
  line.textContent = operation + ' · ' + engine + (reason ? ' · ' + reason : '');
});
