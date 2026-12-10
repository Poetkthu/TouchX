# v0.5.0 color audit

31 color checks, 18 texture regressions, 15 mocked host checks passed in JS isolate. UI syntax and DOM IDs checked. Prior v0.4 CI run 48486308199 reported success. v0.5 CI pending verification.

Checks: weighted RGB code luma preservation, four uniform skin tones unchanged by local correction, explicit tone controls, gamut bounds, 16-bit and selection/feather integrity. RGB code-value luma is not physical luminance or perceptual color fidelity. Hue rotation is approximate, strong corrections can desaturate or shift skin tones. Real photo review, actual Photoshop host and ICC round-trip remain release gates. First development script syntax error corrected before commit. No AI, Rust/GPU, native filter or installer claim. Prior baselines preserved.
