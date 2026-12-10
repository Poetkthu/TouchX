# TouchX v0.7.8 — offline semantic mask adapter (development)

This optional Python CLI integrates a separately obtained, trusted and appropriately licensed self-contained ONNX segmentation model. No face weights, automatic face detector, training data or proprietary assets shipped. Not a working out-of-box face segmentation feature. The common CelebAMask-HQ dataset is restricted to non-commercial research; do not assume code licensing covers trained weights. Model-specific label order, normalization, size, license and SHA256 must be verified. Example manifest intentionally invalid until customized. See https://mmlab.ie.cuhk.edu.hk/projects/CelebA/CelebAMask_HQ.html and https://onnxruntime.ai/docs/get-started/with-python.

Contract: one float32 NCHW RGB input, one float32 NCHW logits output. Full-image resize to configured size (no aspect-ratio preservation), explicit skin label allowlist, winner confidence threshold, zero outside approved winning classes. Optional grayscale selection intersection. Nearest upsampling deliberately avoids leakage from interpolation but may produce jagged boundaries. No guaranteed facial feature exclusion: depends entirely on correct model labels and accuracy. No auto face cropping or multi-face detection, no ICC conversion. Export an orientation-normalized RGB image in model-expected color space with identical pixel dimensions to Photoshop document. 24 MP cap. Use only trusted models; hashing is integrity, not authenticity or model security. No downloading, network inference or photo uploads. Model/runtime may consume significant memory; output cap checked after inference.

## Development use
Python 3.11 venv, pip install -r ai-mask/requirements.txt.
Copy ai-mask/manifest.example.json to a local manifest; set all parameters to real model contract and SHA256. Then:
```sh
python ai-mask/mask_adapter.py --model local.onnx --manifest local.json --image portrait.png --output skin-mask.png
```
Optionally supply --selection selection.png, matching dimensions and grayscale L mode.
Review PNG manually; in Photoshop use it as a channel/selection (paste mask into a new alpha channel, load that channel as selection). Keep original image and verify alignment; then use existing UXP v0.6 selection retouch. This is a manual bridge, not integrated Photoshop UI. No raw mask automatically applied.

## Verification
Seven unittest methods authored, including actual ONNX Runtime inference with a generated identity graph (not a trained model), protection, threshold, resize, selection, invalid metadata and model hash. Separate Linux CI runs dependencies and tests. Dependency ranges are development-only; lock and security audit before release. Local execution not yet verified. Real licensed model evaluation across skin tones, eye/lip/hair boundaries, multiple people and Photoshop host remain release gates. v0.7.7 backend CI was in progress at initial inspection. Native Rust and UXP versions unchanged.

မြန်မာလို: ခွင့်ပြုချက်ရှိ ONNX model ကို သီးသန့်ထည့်သုံးနိုင်သော mask adapter ဖြစ်သည်။ AI model မပါဝင်သေးပါ။ ထွက်လာသော mask ကို Photoshop selection အဖြစ် စစ်ဆေးပြီး သုံးပါ။
