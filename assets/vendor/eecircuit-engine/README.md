# eecircuit-engine 1.9.0 (vendored)

ngspice compiled to WebAssembly, used by the "Run it in your browser" boxes on the analog module pages.

- Source: npm package `eecircuit-engine@1.9.0` (https://github.com/eelab-dev/EEcircuit-engine), MIT licence (see LICENSE).
- ngspice itself is distributed under the modified BSD licence (https://ngspice.sourceforge.io).
- Only `dist/eecircuit-engine.mjs` is kept. The npm tarball matched its registry sha512 integrity hash when downloaded on 2026-11-28.
- sha256 of eecircuit-engine.mjs: 312b5504a87f0fd6f9d79c48734eeba8eb7aea1e8069916ecd4606cb6575db0b
- The WebAssembly binary is embedded in the file as a data URL; the engine makes no network requests of its own.

To update: download the new tarball from the npm registry, check its integrity hash, replace the .mjs, update this file.
