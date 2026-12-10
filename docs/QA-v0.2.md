# TouchX v0.2.0 — systematic audit

## Automated checks executed in JavaScript isolate
27 checks passed, including 8/16-bit precision, identity, input integrity, flat fields, hard edge, cool mask, transparent pixels, comparison halves, invalid inputs, cooperative cancellation, progress, retention and mocked Photoshop adapter load, new-layer write, stale history rejection, buffer disposal and rollback. Synthetic 1 MP CPU benchmark: 11604 ms in this environment (not Photoshop; not a cross-platform performance promise). Static DOM IDs checked. Test suite: `node tests/v02_tests.js`. Previous v0.1 C++ and JS regressions were rerun in Linux: 10/10 and 9/9. No real Photoshop host or human retouching review was available.

## Audit passes
1. Retouching: conservative presets, local chroma correction, no automatic global whitening, mask display, higher-detail center sample. Tests use synthetic images; no commercial-image quality sign-off.
2. Data safety: immutable source buffer; source/history/profile validation; new layer; rollback on failed write; cooperative cancellation; no network or file permissions. Mock is not host validation.
3. UI: compact, single column, separated groups, persistent apply/cancel, numeric controls, accessible labels and mode states; no unsupported canvas, webview, drag-drop or font-face. Actual host layout and keyboard/accessibility pending.
4. Compatibility: reviewed Adobe Imaging, selection, layer, history, executeAsModal and developer-tool documentation. RGB 8/16, profile-tagged, max 24 MP. Actual 16-bit Photoshop round trip pending.
5. Release gate: run real host matrix below before labeling stable or shipping CCX.

## Manual host QA checklist
- Photoshop 25+, Windows x64 and macOS Apple Silicon: load/reload, resize/dock/float, 100/150/200% scaling, native Spectrum controls, font fallback, keyboard order and focus.
- 8/16-bit portraits: light/deep skin, warm backgrounds, glasses, textured hair, group portraits, different ICC profiles. Inspect at 100% in Photoshop, confirm natural pores, no halos, no banding or unwanted hue shifts, no unwanted background changes after masking.
- Full-resolution 1, 12, 24 MP; track wall time and peak memory. Try Cancel on render, injected write error, switch layer/document, undo, redo, and repeated apply. Compare original layer pixels and document profile before/after.
- Reject non-RGB, 32 bit, oversized, partial canvas, transparent, masked or clipped layers, active selections; verify no unintended mutations.
- Build and validate native Filter SDK adapter separately. Rust migration requires compiler and equivalence tests. Do not distribute .8bf or signed CCX before these gates.

## Follow-up visual and local CPU audit

The same engine implementation was reproduced locally in Node.js 22.16.0 and tested on the bundled scikit-image astronaut sample (512×512; NASA photograph). The Natural result was intentionally very subtle (whole-image mean absolute RGB code-value change 0.1023/255, maximum 2/255). Visual inspection found the warm-color confidence mask selected substantial parts of the orange suit, hair and background, not only skin. This is a material quality limitation: use a manually refined Photoshop layer mask; do not describe the heuristic as AI or assume it is safe on warm backgrounds. Semantic or user-drawn region segmentation is a release blocker for automatic commercial retouching. One small portrait is not a representative quality evaluation.

Local Node-only synthetic benchmark: 1 MP RGB8 ~242 ms; 6000×4000 RGB16 (24 MP, full-frame processing with skin filter disabled) ~5,041 ms; source and output arrays 144 MB each, RSS ~323 MB after render. These are isolated engine measurements, not Photoshop host or peak-memory benchmarks. Adobe host buffers and extra copies can consume substantially more memory, especially in 16-bit documents. Start with a small disposable 8-bit photo before attempting 12–24 MP. Real host memory limits and ICC behavior remain open. No real retoucher or Photoshop host sign-off.
