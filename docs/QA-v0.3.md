# v0.3.0 QA

Executed in JS isolate: 16 checks (mask and integrated engine). Tests: `node tests/v03_tests.js`. Mask pack/crop/fit, snapshot equality, fractional coverage and malformed input; integrated engine tests cover selection identity, feathering, effective mask display, 16-bit and missing-mask rejection. If integrated tests were not executable in isolate, run the Node suite before promoting. No host test was performed. Source is reviewed against Adobe Imaging API and Selection docs: https://developer.adobe.com/photoshop/uxp/2022/ps-reference/media/imaging and https://developer.adobe.com/photoshop/uxp/ps_reference/classes/selection/.

Release gates: host selection get/put round-trip including feathered and disjoint selections; full-canvas vs trimmed bounds; masks near all four edges; 8/16-bit exact outside-mask pixel identity; native selection preserved after success and rollback; cancellation after deselect; stale selection with same bounds; undo; compare at 100%; large-image memory; deep and light skin; Photoshop 25+ Windows/macOS. Test source layer and new output with real portraits. No production release or automatic AI claims.

Architecture decision: user-guided region mask closes a major uncontrolled warm-background risk without a proprietary or unverified model. AI segmentation, multi-face, built-in brush and native Rust/C++ integration remain open. Previous version code is untouched.

## Second audit: actual adapter against fake host
15 additional mock checks passed in JS isolate: trimmed selection mapping, pixel/mask disposal, detail/fit alignment, new-layer-only transaction, exact mask restoration, same-bounds stale selection, injected write/restore errors, cancellation after deselect, no-selection rejection. Run `node tests/v03_host_tests.js`. A fake Photoshop API is not a real host test. Total v0.3: 31 checks. Previous v0.1/v0.2 files were verified still present on main.

## Automated CI configuration
GitHub Actions matrix added for Windows, macOS and Linux, with JS regressions, C++ reference build/test and source-loadable ZIP packaging after all jobs succeed. Workflow execution and artifact availability are not verified at the time of authoring. Host QA remains required.
