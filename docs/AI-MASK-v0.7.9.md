# v0.7.9 — conservative mask refinement
Prior v0.7.8 CI: [offline mask](https://github.com/Poetkthu/TouchX/actions/runs/48494114918) and [regression](https://github.com/Poetkthu/TouchX/actions/runs/48494114942) both completed successfully. Synthetic ONNX only, no trained face model.
New independent CLI supports grayscale skin masks, optional protection mask (white protects), selection intersection, inward erosion and conservative feather. Output never exceeds combined input mask; no expansion across zero-valued exclusions. No brush UI or actual Photoshop integration. Pixel radius is document resolution dependent. Review edges at 100% zoom; excessive inset can remove narrow skin areas. No personal images or weights included.
Install Python 3.11 and dependencies per AI-MASK-v0.7.8.md. Run:
```sh
python ai-mask/refine_mask.py --mask skin-mask.png --protect features.png --inset 2 --feather 3 --output refined.png
python ai-mask/test_refine_mask.py
```
Protection and selection optional. Output must be new PNG. Import as Photoshop alpha channel/selection and use existing v0.6 panel on a duplicate layer. Five synthetic tests cover identity, protection, selection, no leakage, inset and invalid inputs. New CI pending; no real portrait QA. Licensed face model and Adobe SDK/host remain blockers. Native core unchanged.
