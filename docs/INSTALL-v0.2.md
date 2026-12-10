# TouchX v0.2.0 — Photoshop UXP release candidate

This is a source-loadable development panel, not a signed CCX or native .8bf. No accounts, cloud services, external assets, or proprietary SkinFiner code are used. Actual Photoshop host QA remains required. v0.1 source is preserved under uxp/, core/ and desktop/.

## Download and load (Windows / macOS)
1. Open https://github.com/Poetkthu/TouchX and choose Code → Download ZIP; extract it.
2. Install Adobe Photoshop 25.0 or newer and UXP Developer Tool (UDT) from Creative Cloud Desktop. Enable developer mode in UDT and Photoshop as prompted by Adobe, then restart Photoshop if requested.
3. In UDT choose Add Plugin, select `uxp-v0.2/manifest.json`, then click Load while Photoshop is running.
4. Open Plugins → TouchX Retouch (panel). Dock or float it. If not listed, check UDT's Load/Debug log.
5. Install Orbitron and Inter locally if desired. UXP may substitute a system font; font files are not bundled.

Official guide: https://developer.adobe.com/photoshop/uxp/guides/devtool/
Packaging: https://developer.adobe.com/photoshop/uxp/guides/distribution/packaging-your-plugin/

## Use safely
Open a disposable duplicate PSD or image. RGB 8 or 16 bit, tagged RGB, maximum 24 MP. Select a visible, full-canvas, opaque, top-level Normal raster layer, opacity/fill 100%, no masks/effects/clipping. Deselect any selection; use a stamped/merged copy if needed. Load layer → Natural preset → compare → inspect Detail crop (center, native source sampling; not necessarily 1:1 display) → Mask → tune values → Apply to new layer. Adjust the resulting layer opacity and add a Photoshop layer mask to protect eyes, lips, hair, clothing or background. Undo should be one history operation; verify on your host. Cancel before commit when necessary. Reload after changing the source layer/document or history. The original should remain unchanged.
 
- Natural and Editorial are restrained; Beauty is stronger, not a guarantee of commercial quality.
- Detail retention preserves more high-frequency contrast; avoid over-smoothing. Detail scale is in source pixels.
- Even color and Local redness correct local chroma deviations, not global skin whitening. Midtone light defaults to zero.
- The mask is a warm-color confidence estimate, not face/skin AI. It can miss some skin tones and select warm objects. Inspect it first; use manual Photoshop masking.
- Fit preview is approximate due to resizing and 8-bit JPEG display; Detail crop is a 480 px center sample; full apply retains 8/16-bit input depth and source profile. Algorithm is RGB-profile-dependent; perceptual accuracy across profiles is not validated.

## မြန်မာလို အသုံးပြုနည်း
ZIP ဖြည်ပြီး Photoshop နှင့် Adobe UXP Developer Tool ဖွင့်ပါ။ Add Plugin မှာ uxp-v0.2/manifest.json ရွေး၍ Load နှိပ်ပါ။ Photoshop Plugins ထဲက TouchX Retouch ကိုဖွင့်ပါ။ စမ်းသပ်မည့်ပုံ၏ copy ကိုသုံးပါ။ Load layer → Natural → Split → Detail crop → Mask → Apply to new layer။ မလိုသောနေရာများကို Photoshop layer mask ဖြင့် ဖယ်ပါ။ မူရင်း layer မပြောင်းသင့်ပါ။ Photoshop ထဲတွင် Undo၊ output နှင့် color profile ကိုစစ်ပါ။

## Important limitations
Actual Photoshop, Windows/macOS UX, ICC fidelity, photo-quality A/B vs SkinFiner, 24 MP runtime and memory, installer signing, Smart Filter and native Filter SDK integration remain unverified. There is no AI segmentation, face landmark protection, GPU or Rust implementation in this release candidate. No production-readiness claim. Report UDT logs and host/version when filing a bug.
