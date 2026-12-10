# TouchX v0.7.11 — Manual mask brush

Download the repository ZIP, extract it and open `mask-brush/index.html` in desktop Chrome or Edge. Keep brush.js alongside the HTML file. The editor runs locally from disk. It needs no server, model or account.

1. Open an opaque 8-bit grayscale mask PNG (up to 24 MP). For the semantic pipeline, use the output of the [mask adapter](AI-MASK-v0.7.8.md) or [mask refinement](AI-MASK-v0.7.10.md).
2. Optionally open an aligned, orientation-normalized reference portrait PNG with the same pixel dimensions. White overlay indicates where retouching applies. Toggle **Show reference** to inspect the grayscale mask alone.
3. Choose **Protect** to paint toward black around eyes, lips or hair. Choose **Include** to paint toward white on missed skin. Include can deliberately override an existing exclusion. Set radius in source pixels. **Undo stroke** restores the mask before the most recent stroke.
4. **Save mask PNG** downloads a new grayscale file. Review the result at document resolution and load it into Photoshop as an alpha channel/selection. The brush is a standalone companion for the existing selection workflow.

မြန်မာလို — မျက်လုံး၊ နှုတ်ခမ်းနဲ့ ဆံပင်တွေကို retouch မထိစေချင်ရင် Protect နဲ့ ခြယ်ပါ။ ကျန်ခဲ့တဲ့ အသားအရေကို Include နဲ့ ပြန်ထည့်ပါ။ Reference ပုံက mask နဲ့ အရွယ်အစား၊ အနေအထား တူရပါမယ်။

## Verification

The PNG encoder was checked locally with all 256 gray levels and decoded in Pillow as mode L. The browser regression opens the actual local page with a generated mask and reference, paints by pointer, undoes a stroke, rejects an invalid replacement and verifies the downloaded image and original pixels. See the Offline mask adapter workflow for the Chromium test result. Photoshop host, real portraits, and native installer validation remain open.
