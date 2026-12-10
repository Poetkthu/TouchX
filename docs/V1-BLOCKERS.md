# v1 external blockers

- Real Photoshop 25+ on Windows x64 and Apple Silicon: no licensed interactive host available in the current execution environment. User will not supply host QA. All host-only acceptance remains pending; see V1-HOST-QA.md. CI and simulated host evidence are not substitutes.
- Windows Authenticode: no publisher code-signing certificate/private key or authorized signing service. EXE is unsigned; Windows may warn. Verify published SHA-256 and use the documented installer only if trusted.
- macOS: no Developer ID Application/Installer identities and private keys or authorized notarization credentials (Apple team and notarytool authentication). Native module is ad-hoc signed; PKG/DMG distribution is not Developer ID signed or notarized. Gatekeeper may reject installation. Do not disable system-wide security protections.
- CCX: no verified publisher signing/distribution credentials; do not describe the package as signed. Use Adobe Creative Cloud's supported local installation workflow, subject to host policy.

These external constraints are not requests for the user to provide credentials. Continue all independent implementation, packaging, CI and documentation. Publish verified development artifacts with explicit limitations; do not tag stable v1 while real-host acceptance is missing.
