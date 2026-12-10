# Native Photoshop host test

The installer includes two synthetic RGB portraits of a textured patch, an aligned feathered mask, and scripts. Run the checks in a licensed Photoshop desktop host on Windows x64 and Apple Silicon.

1. Restart Photoshop after installation. Open TouchX-QA-8.png. Duplicate its background once and select the top copy.
2. Choose File → Scripts → Browse and run Load-TouchX-Mask.psjs. Pick TouchX-QA.pgm.
3. Run Filter → TouchX → TouchX Natural. Select Natural texture at 75% if prompted. Open the History panel and confirm one filter operation. Inspect the edge of the selection at 100%.
4. Run Check-TouchX-Result.psjs and save the JSON. It compares the original and filtered layers and counts differences inside and outside the test mask.
5. Undo the filter. Check the duplicate matches the original. Invoke the filter again and cancel the dialog; check the layer and selection. Repeat the full test on TouchX-QA-16.png. Record OS, Photoshop version, architecture, and whether restart, menu discovery, settings, cancel and Undo worked.
6. Test a disposable representative real portrait separately. Verify pores and fine lines, eye and lip edges, shadows, and color across skin tones before release. A passing synthetic report only certifies the measured pixel conditions.

မြန်မာလို — မူရင်း layer ကို duplicate လုပ်ပြီး အပေါ်က layer မှာ စမ်းပါ။ 8-bit နဲ့ 16-bit စမ်းသပ်ပုံ နှစ်ခုလုံးအတွက် JSON report ကို သီးခြားသိမ်းပါ။
