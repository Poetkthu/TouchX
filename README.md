# TouchX for Photoshop — development preview

TouchX is an independent offline portrait retouching project. The dockable Photoshop 25+ UXP panel is the primary interface; the native filter is a separate entry point. Rust is the engine source of truth.

## Install and verify

- [Windows x64 and Apple Silicon installer CI](https://github.com/Poetkthu/TouchX/actions/workflows/native-filter.yml): choose a successful run and download the matching artifact. Windows EXE and macOS PKG/DMG are development packages, not stable releases.
- Extract the artifact ZIP, compare the payload SHA-256 against its supplied checksum manifest, and follow [native installation instructions](docs/NATIVE-v0.8.md). On macOS open the DMG and use the included PKG. Install the CCX through Adobe Creative Cloud where host policy permits.
- Packages lack verified publisher signing/notarization. Do not disable system-wide security protections. See [external blockers](docs/V1-BLOCKERS.md).

## Quick workflow

1. Open a disposable copy of a portrait in Photoshop 25+.
2. Open **Plugins → TouchX → TouchX Local Retouch** and load the image.
3. Import a TouchX PGM mask or use the supported selection workflow.
4. Adjust retouch settings and use Split to inspect the before/after boundary.
5. Apply as a new layer; verify original pixels and selection are preserved.

The separate native filter is available under **Filter → TouchX → TouchX Natural** where installed. These are intended workflows, not verified real-host acceptance.

## Release status

See [v1 plan](docs/V1-PLAN.md), [host QA checklist](docs/V1-HOST-QA.md), and [CI](https://github.com/Poetkthu/TouchX/actions). Automated builds do not establish real Photoshop compatibility. No v1 stable claim is made.

## Historical development notes

The entries below describe their original snapshots, not current capabilities or current test status.

# TouchX 0.8.0 — Native Photoshop development build

[Install, use, model setup and release evidence](docs/NATIVE-v0.8.md) · [Builds and installers](https://github.com/Poetkthu/TouchX/actions/workflows/native-filter.yml). Windows x64 and Apple Silicon SDK builds connect the Rust engine and platform GPU provider to the native filter. Real Photoshop host acceptance is pending.

# TouchX v0.7.13 — Edit a Photoshop selection in the offline brush

[Selection round trip and host QA](docs/SELECTION-v0.7.13.md). Export an existing selection, refine it in the brush and load it back into the portrait. Actual Photoshop host verification is pending.

# TouchX v0.7.12 — Load a brush mask as a Photoshop selection

[Usage and host QA](docs/SELECTION-v0.7.12.md). Export the painted coverage and load it into the active document using a standalone Photoshop script. Development build; actual Photoshop host QA is pending.

# TouchX v0.7.11 — Offline mask brush (development)

[Open the brush and edit a mask](docs/MASK-BRUSH-v0.7.11.md). Protect or include areas on an existing mask, view a reference portrait and export an 8-bit grayscale PNG.

# TouchX v0.7.10 — Faster offline mask inset (development)

[Usage and QA](docs/AI-MASK-v0.7.10.md). Six local refinement tests passed, including reference comparisons for all supported inset radii.

# TouchX v0.7.9 — Conservative mask refinement (development)

[Usage and QA](docs/AI-MASK-v0.7.9.md). v0.7.8 CI passed; new mask refinement tests pending. No pretrained model or native installer.

# TouchX v0.7.8 — Offline semantic mask adapter (development)

[Model contract, usage & QA](docs/AI-MASK-v0.7.8.md) · [CI](https://github.com/Poetkthu/TouchX/actions). Optional ONNX mask generator source; no pretrained model or automatic face detection. Rust/GPU backend remains v0.7.7; UXP v0.6 unchanged. New mask tests pending CI.

# TouchX v0.7.7 — Hardware dispatch integration (development)

[Backend policy and audit](docs/RUST-v0.7.7.md) · [CI](https://github.com/Poetkthu/TouchX/actions). Opt-in hardware texture route and CPU fallback source added. v0.7.7 CI pending; no native Photoshop installer. Current UXP: docs/INSTALL-v0.6.md.

# TouchX v0.7.6 — Experimental Windows D3D11 texture backend

[Windows compute audit](docs/RUST-v0.7.6.md) · [CI](https://github.com/Poetkthu/TouchX/actions) · [Current UXP](docs/INSTALL-v0.6.md). v0.7.5 Apple Metal parity executed and passed. Windows source added; CI pending; WARP is software. CPU full pipeline preserved. No Photoshop native installer.

# TouchX v0.7.5 — Experimental Apple Metal texture backend

[Metal build and QA](docs/RUST-v0.7.5.md) · [CI](https://github.com/Poetkthu/TouchX/actions) · [Current UXP](docs/INSTALL-v0.6.md). v0.7.4 CI verified; experimental GPU texture source added; GPU execution unverified. Full pipeline remains CPU. No native Photoshop installer.

# TouchX v0.7.4 — Native bridge & backend policy (development)

[Bridge and benchmark evidence](docs/RUST-v0.7.4.md) · [CI](https://github.com/Poetkthu/TouchX/actions) · [Current UXP panel](docs/INSTALL-v0.6.md). v0.7.3 CI verified. SDK-independent C++ bridge added; v0.7.4 CI pending. GPU unavailable, CPU fallback explicit; no native Photoshop installer.

# TouchX v0.7.3 — Parallel CPU engine (development)

[Parallel engine & benchmark guide](docs/RUST-v0.7.3.md) · [CI](https://github.com/Poetkthu/TouchX/actions) · [Current UXP panel](docs/INSTALL-v0.6.md). v0.7.2 CI verified; v0.7.3 source and tests added, build pending. No native Photoshop installer.

# TouchX v0.7.2 — Rust full CPU pipeline (development)

[Native migration & audit](docs/RUST-v0.7.2.md) · [CI](https://github.com/Poetkthu/TouchX/actions) · [Current UXP panel](docs/INSTALL-v0.6.md). Color/local processing source added; Rust build/parity pending. Older ABI preserved. No Photoshop installer.

# TouchX v0.7.1 — Rust ABI compatibility fix (development)

[ABI audit and build](docs/RUST-v0.7.1.md) · [CI](https://github.com/Poetkthu/TouchX/actions) · [Current UXP panel](docs/INSTALL-v0.6.md). macOS ctypes crash observed in v0.7.0; pointer ABI fix awaiting CI. Native library only, no Photoshop installer.

# TouchX v0.7.0 — Rust Native Foundation (development)

[Native build and QA](docs/RUST-v0.7.md) · [Current Photoshop panel v0.6.0 install](docs/INSTALL-v0.6.md) · [CI](https://github.com/Poetkthu/TouchX/actions). Texture-only Rust/C ABI source; build verification pending. UXP and all older versions preserved.

# TouchX v0.6.0 — Manual Local Retouch RC

[Install / Burmese guide](docs/INSTALL-v0.6.md) · [QA](docs/QA-v0.6.md) · [CI](https://github.com/Poetkthu/TouchX/actions). Selection-required local spot contrast and shadow lift. No automatic AI segmentation or healing; Photoshop host unverified. Previous baselines preserved.

# TouchX v0.5.0 — Color Retouch RC

[Install / Burmese guide](docs/INSTALL-v0.5.md) · [QA](docs/QA-v0.5.md) · [CI](https://github.com/Poetkthu/TouchX/actions). Selection-required UXP development panel. Local color and tone controls; Photoshop host unverified. Previous baselines preserved.

# TouchX v0.4.0 — Three-band Texture RC

[Install / Burmese guide](docs/INSTALL-v0.4.md) · [QA](docs/QA-v0.4.md) · [CI](https://github.com/Poetkthu/TouchX/actions). Source-loadable panel; actual Photoshop host unverified. Selection required; independent fine, medium and coarse retention. Earlier baselines preserved.

# TouchX v0.3.0 — Selection Retouch RC

[CI and development artifacts](https://github.com/Poetkthu/TouchX/actions) · Local package: `python scripts/package_uxp.py`.

Latest development candidate: [Installation / Burmese guide](docs/INSTALL-v0.3.md) · [QA](docs/QA-v0.3.md). Required Photoshop selection; optional warm-color restriction. Host verification pending. Previous v0.2 and v0.1 sources remain available.

# TouchX — Portrait Retouch

**v0.2.0 release candidate — Photoshop UXP development panel.** Download the repository ZIP and follow [installation and usage](docs/INSTALL-v0.2.md). This candidate has no signed CCX or native .8bf installer; actual Photoshop host verification is pending.

- [Installation and Burmese quick start](docs/INSTALL-v0.2.md)
- [QA evidence and manual release gates](docs/QA-v0.2.md)
- [Architecture decision](docs/ARCHITECTURE-v0.2.md)
- Run regression checks: `node tests/v02_tests.js` (Node 18+).

The original v0.1.0 native foundation remains below, unchanged as a separate development implementation.

# TouchX 0.1.0 — development foundation

Independent, offline portrait retouching project. This is an early development snapshot, not a production Photoshop filter or a SkinFiner binary modification.

## Implemented
- C++17 RGB/RGBA 8-bit edge-aware smoothing, detail retention, radius, optional experimental warm-color mask, and cancellation.
- Qt 6 Widgets desktop workbench source with split preview, compact Inspector, asynchronous preview/export and new-copy PNG output.
- Photoshop UXP development panel source with layer preview, Original/Result/Compare modes, controls and duplicate-layer output. It uses a separate JavaScript implementation of the same basic algorithm, not the C++ binary.
- Orbitron brand family (install locally if absent), Inter UI family with fallback. Fonts are not bundled.

## Try the UXP development panel
1. Install Photoshop 25.0+ and Adobe UXP Developer Tool. Enable developer mode as required.
2. Add `uxp/manifest.json` in UXP Developer Tool, then Load. Open the TouchX panel in Photoshop's Plugins menu.
3. On a copy of a test image, select a visible, Normal, opaque full-canvas RGB 8-bit raster layer, maximum 8 MP. Deselect any selection. Use an ordinary unlocked layer without masks, effects or clipping for this initial test.
4. Click Load, adjust settings, choose Original/Result/Compare and click Apply as new layer. Verify original pixels remain unchanged. This host integration is NOT yet runtime verified.

## Build the native workbench
Requires a C++17 compiler, CMake 3.20+ and Qt 6.5+ Widgets/Concurrent. Install Orbitron from https://fonts.google.com/specimen/Orbitron and Inter separately. If CMake cannot locate Qt, pass `-DCMAKE_PREFIX_PATH=<Qt installation>`.

```sh
cmake -S . -B build -DTOUCHX_DESKTOP=ON -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
```

For portable engine tests without Qt:

```sh
cmake -S . -B build-core -DCMAKE_BUILD_TYPE=Release
cmake --build build-core --config Release
ctest --test-dir build-core -C Release --output-on-failure
node tests/js_tests.js
```

## Validation status and limitations
C++ core (10 checks) and JS engine (9 assertions) passed in Linux; JavaScript syntax checked. Qt workbench, Photoshop host integration, Windows/macOS builds and installers are untested. No Adobe C++ Filter SDK is available in this environment: there is no .8bf, native Photoshop filter, Smart Filter integration, GPU acceleration, semantic skin/face AI, 16-bit output or production-quality feature parity yet. The warm-color heuristic can affect non-skin areas. This release is a source-only foundation. Desktop output is limited to 32 MP and RGB 8-bit, UXP to 8 MP. Use disposable test documents first.

## Next milestone
Native Photoshop Filter SDK adapter and host smoke tests, then semantic skin masking and multi-scale texture processing. Keep source independent; do not reuse proprietary SkinFiner code or assets.
