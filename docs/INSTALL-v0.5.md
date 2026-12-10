# TouchX v0.5.0 RC — controlled retouching

Independent source-loadable UXP panel; not native .8bf or signed installer. Photoshop 25+; Windows/macOS actual host testing remains pending. Preserve v0.1 and v0.2.

## Install
Download repository via Code → Download ZIP, extract, open Photoshop and Adobe UXP Developer Tool, add `uxp-v0.5/manifest.json`, Load, then open Plugins → TouchX Color Retouch. See [Adobe developer guide](https://developer.adobe.com/photoshop/uxp/guides/). Orbitron brand / Inter UI; fonts may fall back.

## Texture controls
Fine, Medium and Coarse retention separately attenuate three edge-aware bands. 100 retains each band; 0 permits smoothing. Start with Natural, inspect Detail crop. This is not frequency separation layer output or an AI model.

## Color and light controls
Local redness/yellow reduce positive local color deviations. Hue and saturation act on approximate RGB opponent axes. Shadows, highlights, contrast and midtone light are explicit code-value adjustments. New controls default to zero in presets. Inspect at 100%; not perceptual or ICC-aware color processing. Gamut compression can desaturate strong edits.

မြန်မာလို: Local redness / Local yellow ကို အရောင်မညီတဲ့နေရာတွေအတွက် သုံးပါ။ Tone & Light ကို သုညမှာထားပြီး လိုအပ်မှ တဖြည်းဖြည်း တိုးပါ။ Detail crop မှာ စစ်ပြီး Apply လုပ်ပါ။

## Retouch
Use a duplicate test PSD, tagged RGB 8/16-bit, full-canvas opaque top-level Normal pixel layer, maximum 24 MP. Select skin using Photoshop Quick Selection, Lasso, Select and Mask or Quick Mask tools. Subtract eyes, eyebrows, lips, hair, clothing and background; feather selection to taste. Exit Quick Mask without deselecting. Load layer → Natural → Mask → Split → Detail crop → adjust → Apply to new layer. The selection is required; optional color restriction is OFF by default. If selection or source changes, reload. The code captures a selection snapshot, weights the effect by selection coverage, excludes zero-weight neighbors and rechecks the full selection before writing. It temporarily deselects inside a history transaction, writes a new layer and restores the selection. Verify original, selection restoration and Undo on a disposable file. If any error occurs, rollback is attempted.

မြန်မာလို: Photoshop မှာ အသားအရေကို အရင် Select လုပ်ပါ။ မျက်လုံး၊ နှုတ်ခမ်း၊ ဆံပင်၊ Background ကို selection ထဲက ဖယ်ပါ။ Feather ချပြီး Load layer → Mask → Natural → Split → Apply to new layer သုံးပါ။ မူရင်း layer နှင့် selection ပြန်ရှိမရှိ စစ်ပါ။

## Scope
No AI skin/face detection, built-in brush, GPU, Rust or native filter yet. Use Photoshop's mature manual selection tools. Fit preview averages selection pixels and is approximate; detail crop samples center; display is 8-bit JPEG. No color-profile quality or real host claims. See QA and previous version guides.

## Development ZIP
After successful GitHub Actions checks, the workflow artifact contains a source-loadable ZIP. Extract the artifact and its inner development ZIP, then add uxp-v0.5/manifest.json to UXP Developer Tool. Alternatively run `python scripts/package_uxp_v05.py` from the repo. Neither artifact is a signed CCX or .8bf installer.
