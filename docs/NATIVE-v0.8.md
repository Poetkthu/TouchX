# TouchX 0.8.0 native development build

## Open the dockable panel on Windows

From the Windows installer, choose **Install the TouchX Photoshop panel with Creative Cloud** and finish the Creative Cloud installation. You can also open `TouchX-Tools/TouchX-Retouch.ccx` from the shared Adobe Plug-Ins/CC folder. In Photoshop 25+ open **Plugins → TouchX → TouchX Local Retouch** and dock the panel. The native filter has its own entry under **Filter → TouchX → TouchX Natural**.

## Compare the retouch in panel 0.8.6

Load the portrait layer, select a preset and click **Split**. Move **Before / After split** from 0% (all processed) to 100% (all original). The slider sets the width of the original side of the preview. **Apply to new layer** always renders the full selected region at the current retouch settings, including when Split shows 100% original. The panel reuses the current preview pixels when only the split position changes.

## Install and try the filter

Open the GitHub Actions **Native Photoshop filter and installers** run for the commit you are testing. Download the artifact for Windows x64 or Apple Silicon, extract it, close Photoshop, run the installer and restart Photoshop. This update installs the module directly in Adobe’s shared Creative Cloud plug-in folder. If an earlier installer created a nested TouchX folder there, remove that old folder with the uninstaller before installing this update. The Windows installer is unsigned. The Mac module uses an ad-hoc signature; its installer is unsigned and has not been notarized. Managed systems may require a signed distribution. Intel Mac and Windows ARM binaries are not part of this build.

In Photoshop, work on a duplicate opaque RGB 8- or 16-bit raster layer. Select skin (including any desired feather), then use **Filter → TouchX → TouchX Natural**. The parameter dialog offers Natural texture, Even skin tone or Local spot contrast plus an amount. The SDK adapter requests a single RGB region up to 24 MP, preserves padding, and applies coverage through the existing Rust bridge. Texture may use Metal or D3D11 hardware under the existing dispatch policy; color/local effects use CPU. Local spot contrast is intended for a small selection. Verify the layer and Undo on a copy. Live Photoshop discovery, dialog timing, pixel behavior and Smart Filter use remain unverified.

The module is installed directly in Adobe’s shared Creative Cloud plug-in folder so Photoshop can scan it at startup. The TouchX-Tools folder beside it includes the offline brush, mask import/export scripts, RGB8/16 fixtures and a host QA readme. On Windows use the TouchX uninstaller to remove it. On macOS remove just TouchX.plugin and TouchX-Tools from /Library/Application Support/Adobe/Plug-Ins/CC. Restart Photoshop.

မြန်မာလို — Photoshop ပိတ်ပြီး ကိုယ့်စက်အတွက် installer ကို run ပါ။ ပြန်ဖွင့်ပြီး duplicate layer မှာ Filter → TouchX → TouchX Natural ကနေ စမ်းပါ။ Tools ထဲက QA ပုံတွေနဲ့ 8-bit၊ 16-bit နှစ်မျိုးစလုံး စစ်နိုင်ပါတယ်။

## Generate a semantic mask offline

Use a Python 3.11 virtual environment. Run the following once to set up dependencies. Save Google's versioned model from the linked URL as selfie.tflite. TouchX checks its size and SHA-256 before inference. The model card identifies Apache 2.0. Model weights are fetched separately. Inference runs on local files.

```sh
python -m pip install mediapipe==0.10.21 "numpy<2" pillow scipy
curl -fL -o selfie.tflite https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite
python ai-mask/portrait_mask.py --model selfie.tflite --image portrait.png --output skin.png
```

For direct Photoshop selection import, generate the mask at the same size as the open portrait:

```sh
python ai-mask/portrait_mask.py --model selfie.tflite --image portrait.png --protect-eyewear --output skin.pgm
```

In the dockable panel, click **Import mask** and choose the PGM. The panel replaces the document selection, reloads the layer and opens its Mask preview. The standalone route also works. In Photoshop choose **File → Scripts → Browse**, run `TouchX-Tools/Load-TouchX-Mask.psjs`, then select `skin.pgm`. This replaces the active selection. Inspect it in Quick Mask, exit Quick Mask and reload the layer in the TouchX panel for Preview or Apply.

Use curl.exe in Windows PowerShell. Input is an orientation-normalized RGB portrait, up to 24 MP. Face coverage requires a segmented face and matching detected facial oval. Eyes, brows and lips are excluded using landmark hulls. For a portrait with glasses, add `--protect-eyewear` to reserve a band around the lenses, bridge and frames on each detected face. This also excludes skin seen through the lenses. Review the resulting mask for oversized or angled frames. Optional --include-body adds confident body-skin predictions. Faces missed by the detector can produce an empty facial mask. Small or occluded faces, extreme poses, varied lighting and skin tones require visual review. Use the [brush and selection guide](SELECTION-v0.7.13.md) to inspect, correct and import the mask before filtering.

[Google model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Multiclass%20Segmentation.pdf) · [Adobe Photoshop SDK](https://github.com/AdobeDocs/photoshop-cpp-sdk)

## Release evidence

- Native CI uses the pinned Adobe headers, calls real SDK records with padded RGB8/16 buffers and masks, loads the built binary, and checks the exported entry point. It builds the Windows and Apple Silicon artifacts, tests Windows installation and removal, and installs the Mac package on an ephemeral runner. These runners do not run Photoshop.
- The trained-model regression uses scikit-image's public NASA astronaut portrait. The measured cheek patch averaged 233.9/255 mask coverage, the background test patch was zero and both eye centers and the lip test point were excluded. The Rust texture test changed 2,285 pixels with zero changes outside the mask and a maximum RGB difference of 2/255. The suite also checks Matplotlib’s Grace Hopper portrait at three brightness levels. With eyewear protection enabled at the original brightness, zero of 1,425 annotated frame pixels changed under Natural 75%, compared with 354 with the default mask.
- On both desktop hosts, test plugin discovery, parameter controls, apply/cancel/undo, alpha/selection protection, Quick Mask and actual installed UI. Run Tools/Check-TouchX-Result.psjs on the supplied fixtures. Test varied portraits, larger documents, performance and visual results. Distribution signing and macOS notarization remain open. A successful CI build alone does not establish v1 release readiness.

The Windows user subsequently confirmed the panel preview and applied result described in the host check. Photoshop version, channel depth, cancellation and undo were not specified in that confirmation. macOS live panel QA is pending.
