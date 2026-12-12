import base64
import json
import zipfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont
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
    const src=bytes(SRC),pgm=bytes(PGM);
    const {ps,state} = portraitHost(WIDTH, HEIGHT, src);
    window.testHost = state;
    const storage={formats:{binary:'binary'},localFileSystem:{getFileForOpening:async()=>({getMetadata:async()=>({size:pgm.length}),read:async()=>pgm.buffer}),
      getPluginFolder:async()=>({getEntry:async()=>({read:async()=>bytes(WASM).buffer})})}};
    const modules=MODULES,cache={};
    window.require=k=>{
      if(k==='photoshop')return ps;if(k==='uxp')return {storage};
      k=k.replace('./','');if(k in cache)return cache[k];let m={exports:{}};
      new Function('module','exports','require',modules[k])(m,m.exports,window.require);return cache[k]=m.exports
    };
    for(const name of ['sp-slider','sp-checkbox'])customElements.define(name,class extends HTMLElement{
      get value(){return this.getAttribute('value')} set value(v){this.setAttribute('value',v)}
    });
    """
    head=head.replace('=MODULES,','='+json.dumps(modules)+',').replace('WIDTH',str(size['width'])).replace('HEIGHT',str(size['height'])).replace('bytes(SRC)','bytes('+json.dumps(b64((fixture / 'source.rgb').read_bytes()))+')').replace('bytes(PGM)','bytes('+json.dumps(b64(pgm))+')').replace('bytes(WASM)','bytes('+json.dumps(b64(zipped.read('touchx_core.wasm')))+')')
    head = Path(__file__).with_name('portrait-host-fixture.js').read_text() + '\n' + head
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
        assert page.locator('.version').inner_text()==json.loads(zipped.read('manifest.json'))['version']
        assert not errors,errors
        print(page.locator('#source').inner_text(),page.locator('#status').inner_text())
        page.screenshot(path=output)
        width, height = size['width'], size['height']
        source = np.frombuffer((fixture / 'source.rgb').read_bytes(), np.uint8).reshape(height,width,3)
        coverage = np.frombuffer((fixture / 'mask.gray').read_bytes(), np.uint8).reshape(height,width)
        tiles = [('Original', Image.fromarray(source))]
        def array(expression):
            encoded = page.evaluate('''expression => {
              const buffer = Function('return ' + expression)();
              let s = '';
              for (let offset=0; offset<buffer.length; offset+=16384)
                s += String.fromCharCode(...buffer.subarray(offset,offset+16384));
              return btoa(s);
            }''', expression)
            return np.frombuffer(base64.b64decode(encoded), np.uint8)
        def next_preview(count, mode):
            page.wait_for_function('''([count,mode]) => testHost.previews > count &&
              document.getElementById('status').textContent.startsWith(mode)''', arg=[count,mode])
        for index, preset in enumerate(['Natural','Editorial','Beauty']):
            if index:
                page.evaluate('testHost.selectOriginal()')
                page.locator('#load').click()
                page.wait_for_function("document.querySelector('#source').textContent.startsWith('Portrait')")
            count = page.evaluate('testHost.previews')
            page.locator('#'+preset.lower()).dispatch_event('click')
            page.locator('#result').dispatch_event('click')
            next_preview(count, 'Result')
            expected = array('testHost.preview').reshape(source.shape)
            if index == 0:
                page.locator('#compare').dispatch_event('click')
                for percent in (0, 37, 50, 100):
                    count = page.evaluate('testHost.previews')
                    page.locator('#splitPosition').evaluate('''(el, v) => {
                      el.value=v; el.dispatchEvent(new Event('input'));
                    }''', percent)
                    next_preview(count, 'Original / Result')
                    split = array('testHost.preview').reshape(source.shape)
                    col = width * percent // 100
                    assert np.array_equal(split[:,:col],source[:,:col])
                    assert np.array_equal(split[:,col:],expected[:,col:])
                    if percent == 37:
                        page.screenshot(path=output.with_name('panel-split.png'))
                # Apply at 100% original in Split mode must still write the complete result.
            page.locator('#apply').dispatch_event('click')
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('Done.')")
            assert page.evaluate('testHost.writes') == page.evaluate('testHost.commits') == index + 1
            applied = array('testHost.output').reshape(source.shape)
            assert np.array_equal(applied,expected)
            assert np.array_equal(array('testHost.selection()').reshape(coverage.shape),coverage)
            changed = np.any(applied != source, axis=2)
            assert changed.any() and not changed[coverage == 0].any()
            assert page.locator('#renderEngine').inner_text().startswith('Apply · Rust')
            print(f'{preset}: {changed.sum()} edited pixels, 0 outside mask, preview equals applied layer bytes')
            tiles.append((preset, Image.fromarray(applied)))
        assert not errors,errors
        sheet = Image.new('RGB',(4*250,288),'#191b20')
        draw = ImageDraw.Draw(sheet)
        font = ImageFont.truetype('DejaVuSans.ttf',18)
        for i,(label,im) in enumerate(tiles):
            draw.text((8+i*250,7),label,font=font,fill='white')
            sheet.paste(im.crop((155,145,377,367)).resize((238,238)),(6+i*250,37))
        sheet.save(output.with_name('panel-presets.png'))
        browser.close()
