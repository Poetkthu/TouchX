# v0.4.0 texture audit

18 new engine checks and 15 repeated mock-host checks passed in JS isolate. Run node tests/v04_tests.js and node tests/v04_host_tests.js. Static DOM IDs verified. Checked independent band controls, identity, selection protection, 16-bit precision, edge, flat field and cancellation. A duplicate local variable in the first development attempt was corrected before committing. Prior v0.3 GitHub Actions run 48485592564 reported success; v0.4 CI not yet verified.

Retoucher audit: sparse edge-aware scales are approximate, not ideal bandpass filters. Cross-band overlap, possible halos and preview scale differences remain. Natural preset fine 90, medium 45, coarse 25. Real-photo and Photoshop host quality review still required. No AI segmentation, Rust, GPU, native filter or installer yet. Manual selection required. Prior versions preserved.
