import base64
import json
import zipfile
from pathlib import Path
import shutil
import sys
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory

ccx, fixture, output = map(Path, sys.argv[1:])
size = json.loads((fixture / 'size.json').read_text())
def b64(content):
    return base64.b64encode(content).decode('ascii')
pgm = (fixture / 'skin.pgm').read_bytes()
with TemporaryDirectory() as folder, zipfile.ZipFile(ccx) as zipped:
    zipped.extractall(folder)
    modules={p.stem:p.read_text() for p in Path(folder).glob('*.js') if p.stem!='main'}
    head=r"""
    const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)); let mask;
    const doc={id:1,width:WIDTH,height:HEIGHT},src=bytes(SRC),pgm=bytes(PGM);
    const app={activeDocument:doc,documents:[doc]};let modal=false;
    const ps={app,core:{executeAsModal:async f=>{modal=true;try{await f()}finally{modal=false}}},imaging:{
      createImageDataFromBuffer:async a=>({data:a,dispose(){}}),
      putSelection:async args=>{if(!modal||!args.replace||args.documentID!==1)throw Error('Invalid selection write'); mask=args.imageData.data}
    }};
    const storage={formats:{binary:'binary'},localFileSystem:{getFileForOpening:async()=>({getMetadata:async()=>({size:pgm.length}),read:async()=>pgm.buffer}),
      getPluginFolder:async()=>({getEntry:async()=>({read:async()=>bytes(WASM).buffer})})}};
    const host={load:async()=>{
      if(!mask)throw Error('Import a selection');
      return {ctx:{l:{name:'Portrait'},w:WIDTH,h:HEIGHT,bit:8},coverage:mask.reduce((a,b)=>a+b,0)/(255*mask.length),
        p:{w:WIDTH,h:HEIGHT,c:3,scale:1,data:src,region:mask}};
    },encode:async(p,buf)=>{
      const canvas=document.createElement('canvas');canvas.width=p.w;canvas.height=p.h;
      const ctx=canvas.getContext('2d'),rgba=ctx.createImageData(p.w,p.h);
      for(let i=0;i<p.w*p.h;i++){rgba.data.set(buf.subarray(3*i,3*i+3),4*i);rgba.data[4*i+3]=255}
      ctx.putImageData(rgba,0,0);return canvas.toDataURL()
    }};
    const modules=MODULES,cache={};
    window.require=k=>{
      if(k==='photoshop')return ps;if(k==='uxp')return {storage};if(k==='./host')return ()=>host;
      k=k.replace('./','');if(k in cache)return cache[k];let m={exports:{}};
      new Function('module','exports','require',modules[k])(m,m.exports,window.require);return cache[k]=m.exports
    };
    for(const name of ['sp-slider','sp-checkbox'])customElements.define(name,class extends HTMLElement{
      get value(){return this.getAttribute('value')} set value(v){this.setAttribute('value',v)}
    });
    """
    head=head.replace('=MODULES,','='+json.dumps(modules)+',').replace('WIDTH',str(size['width'])).replace('HEIGHT',str(size['height'])).replace('bytes(SRC)','bytes('+json.dumps(b64((fixture / 'source.rgb').read_bytes()))+')').replace('bytes(PGM)','bytes('+json.dumps(b64(pgm))+')').replace('bytes(WASM)','bytes('+json.dumps(b64(zipped.read('touchx_core.wasm')))+')')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--no-sandbox','--allow-file-access-from-files'])
        page=browser.new_page(viewport={'width':420,'height':710},device_scale_factor=1.5)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script(head)
        page.goto((Path(folder)/'index.html').as_uri())
        # Chromium has no Adobe Spectrum controls. Supply their visual skin only.
        page.add_style_tag(content="""html,body{margin:0;background:#242424;color:#eee;font-family:Arial,sans-serif}sp-button{display:inline-block;cursor:pointer;background:#353535;border:1px solid #606060;border-radius:12px;padding:3px 9px;font-size:12px;color:#e5e5e5}sp-button[aria-pressed=true]{border-color:#55bdb9}sp-slider{display:block;height:4px;background:#555;margin:8px 0}""")
        page.locator('#importMask').click()
        page.wait_for_function("document.querySelector('#status').textContent.includes('Effective selection mask')",timeout=16000)
        assert page.locator('#mask').get_attribute('aria-pressed')=='true'
        assert f"{size['width']} × {size['height']}" in page.locator('#source').inner_text()
        assert page.locator('.version').inner_text()=='0.8.5'
        assert not errors,errors
        print(page.locator('#source').inner_text(),page.locator('#status').inner_text())
        page.screenshot(path=output)
        browser.close()
