# TouchX v0.7.0 — Rust native foundation (development)

The UXP v0.6.0 remains the current source-loadable Photoshop panel. This milestone adds a separate dependency-free Rust CPU library and versioned C ABI for **texture-only** processing, not a native Photoshop plugin. It ports the three-band kernel at full source scale, explicit mask, RGB/RGBA 8/16-bit and master amount. No color/local/AI/GPU port yet. No preview scaling or C++ Adobe host adapter. No cancellation in the initial synchronous C ABI; safe Rust API supports cooperative cancellation and may leave a partial output, which must be discarded.

## Build and test
Install Rust stable with rustup, Python 3, Node 22. From repo root:
```sh
cargo test --locked --manifest-path rust-core/Cargo.toml
cargo build --release --locked --manifest-path rust-core/Cargo.toml
python3 tests/rust_abi_smoke.py
```
Library and header are developer artifacts only. The ABI accepts packed native-endian full-range RGB/RGBA 8 or 16 bit and explicit one-byte-per-pixel mask, with caller-managed storage. Output must not alias input/mask. A nonzero result invalidates output. Photoshop adapter must convert host 16-bit range, stride, channel order, ICC and selections correctly. No proprietary SDK or assets included.

## Audit and release gates
Rust toolchain unavailable in authoring environment; source reviewed but compile/test/benchmark not yet executed. CI is configured to run Rust tests, release builds and ctypes parity checks on Windows, macOS and Linux. Sixteen deterministic fixtures cover bit depth, alpha, selections, settings and tolerance of one code value versus JS texture-only reference. No parity claimed until CI passes. Rust tests cover validation, cancellation, identity, alpha, hard edges and malformed FFI. The C ABI cannot validate allocation provenance or all invalid addresses; caller contract is mandatory. No speedup claims before benchmarks.

Next: verify CI, add color/local parity, C++ bridge integration, benchmark and CPU parallelism, validate licensed segmentation and GPU backends; Adobe native SDK and actual Photoshop host QA remain release blockers. Prior source baselines preserved.

မြန်မာလို: v0.7.0 က developer အတွက် Rust library ဖြစ်ပြီး Photoshop တွင် တိုက်ရိုက်ထည့်သုံးနိုင်သော plugin မဟုတ်သေးပါ။ လက်ရှိ UXP သုံးနည်းကို docs/INSTALL-v0.6.md မှာကြည့်ပါ။
