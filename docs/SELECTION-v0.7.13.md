# TouchX v0.7.13 — Photoshop selection round trip

Extract the repository ZIP. In Photoshop 25+ create a feathered selection on a duplicate portrait, then use **File → Scripts → Browse** to run `photoshop-scripts/Save-TouchX-Selection.psjs`. Pick a destination for the PGM.

Open `mask-brush/index.html` in desktop Chrome or Edge. Open the exported PGM and optionally an aligned reference portrait PNG. Protect or include areas, choose **Photoshop selection (.pgm)** and save the edited mask. Reactivate the intended portrait and run `photoshop-scripts/Load-TouchX-Mask.psjs` to replace its selection. Check Quick Mask and reload the layer in the TouchX panel. Keep the first PGM to restore the original 8-bit coverage later.

မြန်မာလို — Photoshop မှာ ရွေးထားတဲ့အပိုင်းကို Save-TouchX-Selection နဲ့ ထုတ်ပါ။ Brush မှာ PGM ဖွင့်ပြီး လိုတဲ့နေရာတွေ ပြင်ပါ။ ပြီးရင် Load-TouchX-Mask နဲ့ portrait ထဲ ပြန်ထည့်ပါ။

Masks cover the full document at its original dimensions, up to 24 MP. When Photoshop returns a cropped selection, the export places it at its reported pixel offset. Pixels outside the returned bounds are zero. The PGM stores 256 coverage levels. A 16-bit selection is rounded to these levels, so retain the original PSD for full precision. Both scripts operate locally.

## Evidence and host check

Eight Node mock cases cover 8- and 16-bit selection readback, cropped bounds, empty data, invalid bounds, and save cancellation. Six existing mock cases exercise import. The Chromium test opens an exported PGM and compares the PNG pixels after another export. The [Adobe imaging reference](https://developer.adobe.com/photoshop/uxp/2022/ps-reference/media/imaging) defines the full-range readback convention.

For live host QA, export an off-center feathered selection, reimport it without editing, then export a second PGM. Compare the two files byte-for-byte. On Windows use `fc.exe /b before.pgm after.pgm`; on macOS use `cmp before.pgm after.pgm`. Repeat with RGB 8-bit and 16-bit documents and record Photoshop version, OS and results. Also verify Undo restores the preceding selection and Quick Mask remains aligned near the document edges. These live host checks and real portrait quality evaluation are pending.
