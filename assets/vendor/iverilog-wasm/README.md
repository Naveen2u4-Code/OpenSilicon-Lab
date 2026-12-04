# Icarus Verilog for the browser (vendored)

Used by `assets/sims/lib/vlog-worker.js` and `assets/sims/lib/vlogrun.js` (the "Run it in your
browser: real Icarus Verilog" boxes). Everything runs in the reader's browser; nothing is sent
to a server.

- Upstream package: npm `@veriflow/iverilog-wasm` 0.1.4 (GPL-2.0-or-later; the tarball matched its registry sha512 on 2026-12-04), files from its
  `dist/runtime/` folder. Icarus Verilog itself is GPL-2.0-or-later; see `LICENSE`.
- Corresponding source: see `SOURCE.md` (repository https://github.com/AlexMercer12138/iverilog,
  revision 75c777c993c2bbc6ffe7f9138f25a76e14db5325, built with emscripten/emsdk:6.0.6).
- The package targets Node.js only. Our single change, in each of `ivlpp.mjs`, `ivl.mjs` and
  `vvp.mjs`, makes the Emscripten loader take its browser paths:

      var ENVIRONMENT_IS_NODE=true;   ->   var ENVIRONMENT_IS_NODE=false;

  The `.wasm` files are unchanged. The worker passes the wasm bytes in as `Module.wasmBinary`.

## sha256

Upstream (package `dist/runtime/`):
a5de57be4fea21ed8814ef544ea5cb4eb144115c7e907b6084474e1ce0f65698   ivl.mjs
c1f1eb747893eda430fad5adaf118f54e7c4a5304f2a2c1bf10377f87322fcc1   ivl.wasm
e4d8ad66ec34183042915c17befd200a0e4abdcc5051581515c64bfc1e84cc92   ivlpp.mjs
5d2105d522d580739caeda3fd04e389bf4db935fe6439cfc4102aebb59092c81   ivlpp.wasm
3006b778416a6a25c4d83c44d4e12dff90d6763493a5ccdfbc2e92d51f689788   vvp.mjs
de2730fc7d0c25a5e998fa103c932651b12eebd4b6ee6d7923a57de52edc7fd8   vvp.wasm

Vendored here (after the patch):
6643b98619aa03398bb2d95f2b5b2265cc47e091f08ef6c338e87a4d5a87e100   ivl.mjs
fb126ccefae247a3565299cf316fc69db03a1aa82d3f30b607a14e853c5fe31c   ivlpp.mjs
34d1c27293d47c1423021d9ad8731f725fa7e9006457f403c8473b3319b67f1b   vvp.mjs
c1f1eb747893eda430fad5adaf118f54e7c4a5304f2a2c1bf10377f87322fcc1   ivl.wasm
5d2105d522d580739caeda3fd04e389bf4db935fe6439cfc4102aebb59092c81   ivlpp.wasm
de2730fc7d0c25a5e998fa103c932651b12eebd4b6ee6d7923a57de52edc7fd8   vvp.wasm

## Update

    curl -sL https://registry.npmjs.org/@veriflow/iverilog-wasm/-/iverilog-wasm-<ver>.tgz | tar xz
    for f in ivlpp ivl vvp; do
      cp package/dist/runtime/$f.wasm .
      sed 's/var ENVIRONMENT_IS_NODE=true;/var ENVIRONMENT_IS_NODE=false;/' package/dist/runtime/$f.mjs > $f.mjs
    done
    cp package/LICENSE package/dist/SOURCE.md .

Then check that the D10 box still prints "first mismatch at cycle 27" for BUG_1, seed 1.
