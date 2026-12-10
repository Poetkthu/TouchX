# TouchX v0.7.3 — CPU parallel processing

Previous v0.7.2 CI run 48489290893 completed successfully (Windows, macOS, Linux full pipeline and JS parity). This increment retains all prior ABI symbols and adds pointer-based touchx_render_full_parallel_u8/u16 plus safe Rust APIs. Workers 0 auto, 1 serial, 2–32 upper bound; capped to available parallelism and image rows; small images under 262,144 pixels stay serial. Source and mask shared read-only, output disjoint whole-row slices. Each worker reads full original coordinates; no per-worker image copy or tile edge truncation. Cancellation via AtomicBool in Rust only, partial output discarded. C ABI remains synchronous. No GPU yet.

## Verification
Three new Rust tests: exact row-partition comparison across boundaries, serial/parallel equivalence with a large enough fixture, pre-cancellation and invalid worker validation, worker policy. Existing 28 full JS fixtures additionally check all parallel ABI entrypoints and invalid workers (small fixtures intentionally serial). CI adds 1 MP synthetic serial/parallel exact comparison benchmark. Manual benchmark workflow runs 12/24 MP RGB16 across three OSes. No benchmark results claimed until runs finish. Source reviewed; local Rust compiler unavailable. CI is mandatory, no ignored failures. Native integration, real portrait quality and host QA remain pending.

Commands:
cargo test --locked --manifest-path rust-core/Cargo.toml
cargo run --release --locked --manifest-path rust-core/Cargo.toml --example benchmark -- 12
cargo run --release --locked --manifest-path rust-core/Cargo.toml --example benchmark -- 24

Benchmark reports single-run wall time, speedup and allocated image-buffer bytes, not peak RSS or Photoshop performance. Three image buffers and one mask may require 456 MB at 24 MP RGB16; avoid concurrent runs on memory-limited devices. CPU timings depend on runner. Actual host performance not measured. Current UXP v0.6 install: docs/INSTALL-v0.6.md. No native installer. 
