# TouchX v0.7.10 mask refinement

The square inset uses separable minimum passes. This keeps the v0.7.9 grayscale, edge replication and protection behavior. The v0.7.9 regression fixture sampled a pixel exactly eight pixels diagonally from the protected hole. Radius-eight square erosion correctly clears it. Tests now check both a surviving interior pixel and that excluded boundary pixel.

Use Python 3.11 with the [mask dependencies](../ai-mask/requirements.txt). From the repository root:

```sh
python -m pip install -r ai-mask/requirements.txt
python ai-mask/refine_mask.py --mask skin.png --protect features.png --inset 2 --feather 3 --output refined.png
python ai-mask/test_refine_mask.py
```

Use aligned grayscale masks. White in the protection mask excludes that area. Choose a new output filename. Inspect eye, lip and hair edges at 100% before loading the result as a Photoshop selection.

Six synthetic test methods passed locally, including pixel parity against Pillow across 16 radii and four shapes. In a single 512 × 512 synthetic radius-16 run, Pillow MinFilter took 1.373 s and the new refinement path took 0.007 s. This is a local kernel comparison. Photoshop, installer and real portrait quality verification remain pending.
