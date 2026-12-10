# Architecture decision — Rust-first engine migration

Status: approved direction; not implemented in 0.1.0.

Keep the tested C++17 reference engine, Qt native widgets, and UXP development panel intact until the Rust implementation passes equivalence tests. Rust is not a prerequisite for the first runnable Photoshop host smoke test. The long-term target is a Rust image-processing library with a narrow, versioned C ABI, a C++ adapter for Adobe's native Filter SDK, and a Qt workspace. UXP remains an optional host panel; avoid two independent production engines.

- Rust owns safe pixel buffers, segmentation masks, multiscale kernels, tile scheduling and cancellation. Keep unsafe code restricted to documented FFI boundaries.
- C++ owns Photoshop SDK callbacks, host buffer lifetime, color/profile metadata and native dialog integration. Never unwind Rust panics across the ABI; validate dimensions, lengths, stride and ownership.
- Qt owns layout, accessibility, keyboard shortcuts, HiDPI and Orbitron wordmark; Inter/system fallback for control text. No browser shell for the main workbench.
- Start with CPU and byte-for-byte reference tests. Add 16-bit support, GPU providers and licensed segmentation models only after host integration is verified.
- Rust/Cargo, Qt and Adobe native SDK are not available in the current environment. Do not claim compiled Rust or a native Photoshop plugin until real platform build and host QA are complete.
