# TouchX v0.7.1 — ABI compatibility fix (development)

Observed v0.7.0 CI run 48488144144: Windows and Linux regression jobs succeeded; macOS arm64 Rust compilation, release build and eight unit tests succeeded, but Python ctypes smoke process crashed with exit 139. Exact root cause not independently established; passing a 24-byte aggregate by value through a foreign runtime is a plausible interoperability issue. No stable status.

v0.7.1 retains the legacy C symbols (by-value) for native callers, adds pointer-based touchx_render_u8_v2 / touchx_render_u16_v2 and touchx_settings_size, and advertises ABI version 2. The settings object must be live, aligned, initialized, disjoint from output and exactly 24 bytes. The pointer API still cannot validate arbitrary invalid addresses. The Python parity check now uses the pointer API and tests null/size errors. Native C++ smoke test loads the actual library and tests both legacy and new symbols on 8/16-bit data. Both test paths are mandatory in CI; no failure is ignored. Rust tests also cover pointer contract and legacy equivalence.

Run:
```sh
cargo test --locked --manifest-path rust-core/Cargo.toml
cargo build --release --locked --manifest-path rust-core/Cargo.toml
python3 -X faulthandler tests/rust_abi_smoke.py
cmake -S tests/native_abi -B build-abi -DCMAKE_BUILD_TYPE=Release
cmake --build build-abi --config Release
ctest --test-dir build-abi -C Release --output-on-failure
```

This fix is source-reviewed and queued for CI, not yet verified on macOS. The native engine remains texture-only; color, local retouch, AI, GPU, native Adobe SDK, real host QA and installers remain pending. The UXP v0.6.0 panel remains unchanged.

မြန်မာလို: macOS ABI crash ဖြေရှင်းရန် pointer-based API ထည့်ထားသည်။ CI အောင်မြင်မှ အတည်ပြုနိုင်မည်။ Photoshop သုံးရန် ယခင် UXP v0.6.0 ကိုသာ အသုံးပြုပါ။
