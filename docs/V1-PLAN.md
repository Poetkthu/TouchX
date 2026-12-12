# TouchX v1.0 release plan

Baseline verified: main 41daf573, panel 0.8.6; existing Rust WASM panel and native filter, offline mask and selection tools, Windows EXE and macOS PKG. Four baseline CI workflows passed; CI does not run Photoshop. No claim of full host acceptance. DMG is an additional approved distribution requirement.

## Definition of done
- M1: Real Photoshop 25+ Windows x64 and Apple Silicon acceptance on real portraits; record OS and Photoshop versions, RGB8/16, load/preview/apply new layer, undo, cancel, unchanged original, restored selection, mask import/reload round trip in V1-HOST-QA.md. Provide exact fixtures/checklist; mark human-only checks pending until executed.
- M2: CI Windows EXE, Apple Silicon PKG and DMG containing installer, CCX and tools; checksums, clean upgrade and uninstall in shared Adobe CC folder. Sign CCX and installers/notarize Mac if credentials available; otherwise document exact credential blockers and explicit unsigned manual install steps in V1-BLOCKERS.md.
- M3: Document pinned MediaPipe URL and SHA check, clear empty-mask warning, per-portrait mask evidence for varied skin tones, lighting, pose, eyewear, small/occluded faces in V1-MASK-QA.md.
- Automated gates: RGB8/16 reference parity within existing tolerance, zero changes outside mask, Natural/Editorial/Beauty presets, split 0/50/100, PGM brush/selection round trip, Metal/D3D11 texture CPU parity and visible fallback reason. All existing CI green; simulated host evidence explicitly labeled.
- M4: Only after M1–M3 pass, version v1.0.0-rc1, full regression, README install and five-step workflow, Burmese guide and V1-KNOWN-LIMITATIONS.md. Fix release blockers only.
- M5: Only after M4 passes, tag v1.0.0 and publish GitHub Release with artifacts, checksums, guide and limitations; download and verify installation/version in real Photoshop. Stop at v1.0.0.

Development versions 0.9.x; provide verified development installers before final release if available. Keep Rust source of truth, dockable panel primary UI, unified preview/apply, independent licensed assets. No Intel Mac, Windows ARM, new Smart Filter implementation, new face detector, healing, cloud, accounts or new presets. Document dependency changes. Small commits, CI evidence, no fabricated host results. Continue independent workstreams when blocked.

## Evidence
- Baseline: https://github.com/Poetkthu/TouchX/commit/41daf57377463ad8f4b84b62ec3bb41a5065b8d4
- Native CI: https://github.com/Poetkthu/TouchX/actions/runs/48511371151
- Portrait CI: https://github.com/Poetkthu/TouchX/actions/runs/48511371073
- M1–M5: pending full acceptance.

## Approved expanded V1 scope (2026-12-12)
Standalone Windows x64 and Apple Silicon macOS desktop application is now required alongside both Photoshop entry points. Preserve M1–M5; standalone acceptance is additive, not a replacement. Reuse the existing Qt workbench where practical, migrate rendering from legacy C++ to the Rust source of truth before claiming parity. Verify RGB8/16 import/export without silent depth loss, non-destructive before/after zoom, AI and manual masks, existing presets, batch cancellation and per-file errors, GPU/CPU parity and visible fallback. Package standalone and plugin with selectable installation, upgrade/uninstall and checksums. Keep host and signing blockers explicit.

Approved Concept 07: monochrome graphite workspace, Orbitron branding, compact inspector, 1 logical px track, 15 x 9 logical px rounded-rectangle thumb, 2.5 px radius, 0.5 px subtle border. No oval/circle, colored accent, heavy glow or bounce. Maintain larger invisible pointer target, keyboard controls, focus indication and accessible labels. Use native host control fallback if UXP cannot render custom styling reliably; do not claim visual parity until actual host inspection. Original preview recovery is optional; this approved specification supersedes earlier concepts.
