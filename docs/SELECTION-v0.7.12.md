# TouchX v0.7.12 — Brush to Photoshop selection

1. Open the [offline brush](../mask-brush/index.html) from the extracted repository. Paint or open the aligned grayscale mask for your portrait. Choose **Photoshop selection (.pgm)** and **Save mask**. The grayscale PNG export is also available.
2. In Photoshop 25+ activate a duplicate of the intended portrait. The mask and document must share pixel dimensions and orientation, up to 24 MP. Import replaces the current selection. Save an existing selection first if needed.
3. Choose **File → Scripts → Browse** and run **photoshop-scripts/Load-TouchX-Mask.psjs**. Select the exported PGM in the file picker.
4. Check the selection in Quick Mask, exit Quick Mask, then use **Load layer** in the [TouchX UXP panel](INSTALL-v0.6.md). Reload the layer after importing a different selection. Use Undo immediately after import to restore the prior selection.

မြန်မာလို — Brush မှာ Photoshop selection (.pgm) ရွေးပြီး သိမ်းပါ။ Photoshop မှာ သက်ဆိုင်ရာ portrait ကိုဖွင့်ပြီး script ကို run ပါ။ သိမ်းထားတဲ့ PGM ကို ရွေးလိုက်ရင် လက်ရှိ selection နေရာမှာ mask ဝင်ပါမယ်။

The script accepts the exact binary P5 header produced by the brush. Source pixels are one byte of coverage each. Import checks byte count and dimensions before the selection write. A same-size mask from a different portrait can still pass those checks. The script targets the active document ID and requests a named selection history entry. It performs no layer writes.

## Verification

Run `node photoshop-scripts/test-selection.cjs` for six mocked Adobe API cases covering success, cancel, size mismatch, swapped dimensions, switched document, and host write failure. The Chromium regression in `mask-brush/test_brush.py` also checks an actual downloaded PGM byte-for-byte against the edited PNG. Adobe host smoke testing remains pending. On Windows and macOS, check 8-bit and 16-bit RGB portraits, feathered selection values, original layer integrity, Undo, cancellation and TouchX panel reload. Use a grayscale ramp mask to check intermediate coverage.

[Adobe UXP scripting](https://developer.adobe.com/photoshop/uxp/ps_reference/media/uxpscripting/) · [Adobe Imaging API](https://developer.adobe.com/photoshop/uxp/2022/ps-reference/media/imaging/)
