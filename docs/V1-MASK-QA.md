# M3 portrait mask QA

Status: development preview; M3 is not accepted. Automated Linux native/WASM and simulated panel evidence is not real Photoshop host QA.

## Reproduction and evidence

Run the [portrait workflow](../.github/workflows/portrait-model.yml). Its `TouchX-portrait-preview` artifact contains generated comparison sheets and simulated import UI evidence; `TouchX-eyewear-selection` contains the exported PGM. Review the artifacts from the exact commit being evaluated, not a previous build.

| Fixture | Automated coverage | Remaining review |
|---|---|---|
| scikit-image astronaut | cheek coverage, background and feature protection, native masked render | visual boundary quality |
| Grace Hopper | baseline, dim and bright exposure variants | visual boundary quality |
| Grace Hopper eyewear | annotated frame protection, PGM export and simulated selection import | actual host import and visual review |
| NASA S92-40463 (Mae Jemison) | nonempty interior face bounds, minimum selected area, native masked render | visual quality and skin-tone coverage |

All fixtures assert nonempty face masks, matching body mask dimensions, body mask containment and unchanged pixels outside the face mask. These are regression assertions, not a quantitative segmentation accuracy benchmark. Pose diversity, small faces and occlusion remain insufficiently evidenced. Do not infer demographic coverage from fixture names alone.

## Model integrity

The current workflow uses the official versioned MediaPipe model URL: https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite . The workflow enforces SHA-256 `c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0` before inference using `sha256sum --check`. The Python loader also checks model size and digest. The workflow includes an empty portrait mask export rejection test; this does not establish a Photoshop panel warning.

## Outstanding acceptance

- Preserve the implemented SHA-256 fail-closed check and verify CI for each candidate.
- Verify customer-visible empty-mask warning and safe apply behavior, separately from test assertions.
- Record per-fixture visual review with commit, artifact, observed defects and result; extend lawful fixture coverage for pose, small faces and occlusion.
- Preserve RGB8/16, selection protection and native/WASM parity gates in V1-PLAN.md. Real host acceptance and signing limitations remain in V1-BLOCKERS.md.
