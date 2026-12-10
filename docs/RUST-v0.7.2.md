# TouchX v0.7.2 — full-resolution CPU pipeline migration

Added Rust source for v0.6 texture, local chroma, hue/saturation, tone, bounded spot contrast and local shadow lift. Explicit selection and optional warm-color heuristic, not semantic AI. New pointer-based touchx_render_full_u8/u16 and touchx_full_settings_size; prior ABI v2 texture entrypoints retained. Fixed-width settings 76 bytes, caller-owned live buffers, no aliasing, lengths in elements. Safe Rust supports cancellation; C ABI synchronous. Effects blended once with selection/master. No GPU, preview scaling, brush, healing, ICC accuracy or Adobe SDK adapter.

## Verification
28 JS reference fixtures generated in JS isolate, 20 nonidentity. Four new Rust unit tests and full Rust/JS comparison authored, mandatory alongside prior CI. Rust compiler unavailable here; actual compile, parity and performance pending CI. v0.7.1 CI was running at initial inspection, not assumed fixed. Run cargo test --locked --manifest-path rust-core/Cargo.toml; cargo build --release --locked --manifest-path rust-core/Cargo.toml; python3 tests/rust_abi_smoke.py; python3 tests/rust_full_smoke.py. Also run C++ ABI test from docs/RUST-v0.7.1.md.

Current Photoshop development panel stays UXP v0.6.0; see docs/INSTALL-v0.6.md. No installer or production status. မြန်မာလို: Rust engine source မှာ color/local controls ထည့်ထားသည်။ CI အောင်မြင်မှ အတည်ပြုနိုင်မည်။ Photoshop native plugin မဟုတ်သေးပါ။
