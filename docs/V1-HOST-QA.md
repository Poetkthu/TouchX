# v1 real Photoshop host acceptance

Status: awaiting real host execution. CI and simulated UXP tests are not host acceptance. No user QA is expected; this checklist is retained for any independently available licensed host.

## Fixture preparation
Use a licensed real portrait with opaque RGB raster pixels, and the existing portrait-model CI fixtures (NASA S92-40463 and Grace Hopper) as reproducible supplemental inputs. Download the matching CCX, native installer and tools from the same native-filter CI run. Record commit, artifact SHA-256, portrait provenance, dimensions, OS and Photoshop exact versions. Create RGB8 and RGB16 copies; preserve a baseline layer and save a PSD before testing. Use the offline mask tool to export a PGM matching the full canvas; retain its SHA-256 and mask preview.

## Execute separately on Windows x64 and macOS Apple Silicon, Photoshop 25+
1. Close Photoshop, install native module and CCX, reopen. Confirm Plugins > TouchX and Filter > TouchX > TouchX Natural. Record screenshots and version.
2. On each depth, select skin with feathered edges, excluding eyes, lips and background. Save selection as an alpha channel. Load layer in panel; inspect Mask, Before, After, and Split at 0/50/100. Exercise Natural, Editorial and Beauty.
3. Apply to new layer. Verify original layer pixels unchanged by comparing a pre-test duplicate with the original using Difference blend and histogram (all zero). Compare output outside the saved selection with baseline; require zero differences. Verify selection restored by comparing saved and current selection channels.
4. Undo Apply; confirm original layer and selection restored. Reload, start a render and Cancel; confirm no output layer or original pixel changes. Record layer stack before/after.
5. Import matching PGM, inspect selection, reload panel and compare selection with expected mask; test wrong-sized PGM rejection. Repeat for both depths.
6. Run native filter on a duplicate with selection active; inspect output and compare protected pixels. Record visible backend/fallback information where available.
7. Upgrade from prior build, verify no nested plugin directories, reopen Photoshop and repeat discovery. Uninstall and confirm TouchX is absent without removing unrelated plugins.

## Evidence matrix
| Check | Windows RGB8 | Windows RGB16 | macOS RGB8 | macOS RGB16 |
|---|---|---|---|---|
| Load/preview/presets/split | PENDING | PENDING | PENDING | PENDING |
| Apply/new layer/original unchanged | PENDING | PENDING | PENDING | PENDING |
| Outside selection unchanged/restored selection | PENDING | PENDING | PENDING | PENDING |
| Undo and Cancel | PENDING | PENDING | PENDING | PENDING |
| PGM import/reload | PENDING | PENDING | PENDING | PENDING |
| Native filter | PENDING | PENDING | PENDING | PENDING |

Record each result with date, host version, fixture ID, screenshot or pixel comparison evidence, and failure details. Installer discovery, upgrade and uninstall also remain PENDING on both real hosts. Do not mark PASS based on CI alone.
