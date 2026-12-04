/* D10: the lab FIFO and its testbenches, run with real Icarus Verilog in the page (see assets/sims/lib/vlogrun.js). */
(function () {
  var BUG = { label: "DUT bug (define)", kind: "define", value: "", choices: [
    ["none: correct FIFO", ""], ["BUG_1: full one entry early", "BUG_1"], ["BUG_2: count wraps to 0 when full", "BUG_2"],
    ["BUG_3: pop while empty accepted with push", "BUG_3"], ["BUG_4: push while full accepted with pop", "BUG_4"]] };
  var PINS = ["clk", "rst_n", "push", "pop", "wdata", "rdata", "full", "empty", "count"];
  VlogRun.register("d10", {
    base: "../labs/d10/",
    files: [{ path: "rtl/sync_fifo.sv" }, { path: "tb/tb_basic.sv" }, { path: "tb/tb_layered.sv" },
            { path: "vectors/directed.vec" }, { path: "vectors/random.vec" }],
    dirs: ["build"],
    experiments: [
      { id: "basic", name: "tb_basic: vectors from a file",
        about: "Section 4 in action: the testbench reads each cycle's inputs and expected outputs from a vector file written by the Python model, drives the pins at the falling edge and checks every output. Pick a bug and run it again: which vector catches it, and with which file?",
        top: "tb_basic", sources: ["rtl/sync_fifo.sv", "tb/tb_basic.sv"], file: "tb/tb_basic.sv",
        opts: [BUG, { label: "Vector file (+VEC)", kind: "plusarg", name: "VEC", value: "vectors/directed.vec",
                      choices: [["directed.vec (30 cycles)", "vectors/directed.vec"], ["random.vec (500 cycles)", "vectors/random.vec"]] }],
        vcd: "build/tb_basic.vcd", view: 320e-9, texts: ["build/tb_basic.log"], wave: PINS.map(function (s) { return "tb_basic." + s; }) },
      { id: "layered", name: "tb_layered: generator, driver, monitor, scoreboard",
        about: "Sections 5 to 7: the layered testbench with directed, random and biased generators, a reference model in the scoreboard and coverage counters for the verification plan items F1 to F8. Change the seed and length, switch on a bug, and compare the first mismatch cycle with the bug matrix.",
        top: "tb_layered", sources: ["rtl/sync_fifo.sv", "tb/tb_layered.sv"], file: "tb/tb_layered.sv",
        opts: [BUG,
          { label: "Test (+TEST)", kind: "plusarg", name: "TEST", value: "random", choices: [["directed", "directed"], ["random", "random"], ["biased", "biased"]] },
          { label: "Seed (+SEED)", kind: "plusarg", name: "SEED", type: "number", value: 1, min: 1 },
          { label: "Cycles (+N)", kind: "plusarg", name: "N", type: "number", value: 2000, min: 10, max: 200000, step: 100 },
          { label: "Waveform (+VCD)", kind: "flag", name: "VCD", value: true }],
        vcd: "build/tb_layered.vcd", view: 500e-9, wave: PINS.map(function (s) { return "tb_layered." + s; }) }
    ]
  });
})();
