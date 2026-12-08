/* F03: the lab's simulation in real Icarus Verilog (assets/sims/lib/vlogrun.js). */
VlogRun.register("f03", {
 "base": "../labs/f03/",
 "files": [{ "path": "rtl/energy.sv" }, { "path": "rtl/cdc_sample.sv" }, { "path": "rtl/top.sv" }, { "path": "tb/tb_top.sv" }, { "path": "gen/sim.sv" }],
 "experiments": [{
   "id": "top",
   "name": "The whole design",
   "file": "rtl/energy.sv",
   "about": "One run of <code>make sim</code>. Set <code>MODE</code> and <code>NEG</code> at the top of <code>tb_top.sv</code>. All versions pass, and MODE 0 is no exception: <b>a simulation of the RTL has no delays, so it cannot find a timing problem.</b> Only timing analysis can. Then break MODE 3: take <code>v[0]</code> in place of <code>v[1]</code>. It still passes, but now the multicycle constraint of 3 is false.",
   "sources": ["gen/sim.sv", "rtl/cdc_sample.sv", "rtl/energy.sv", "rtl/top.sv", "tb/tb_top.sv"],
   "vcd": "tb_top.vcd"
 }]
});
