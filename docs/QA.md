# v0.1.0 QA gates

- Passed: Linux C++ core tests and JS engine tests; JS syntax check.
- Pending: compile Qt on Windows x64 and macOS arm64; verify Orbitron installed and rendered; test DPI scaling, 1280x720 and 4K; test actual Photoshop 25+ host.
- Host checks: duplicate layer only, original unchanged, undo returns original history, reject unsupported inputs without mutation, correct preview and output dimensions, color profile preservation, layer mask/effect behavior, cancellation and repeated load/apply.
- Release gate: obtain Adobe native Filter SDK, build and validate actual filter on both hosts before publishing installers or claiming native Photoshop compatibility.
