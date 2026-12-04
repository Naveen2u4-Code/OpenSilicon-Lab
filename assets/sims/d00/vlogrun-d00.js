/* D00: the lab's own files, run with real Icarus Verilog in the page (assets/sims/lib/vlogrun.js).
   Generated; keep in step with labs/d00. */
VlogRun.register("d00", {
 "base": "../labs/d00/",
 "files": [
  {
   "path": "counter.v"
  },
  {
   "path": "tb_counter.v"
  },
  {
   "path": "netlist/counter_net.v"
  }
 ],
 "experiments": [
  {
   "id": "rtl",
   "name": "RTL simulation",
   "file": "counter.v",
   "about": "The lab's first step: compile the 4-bit counter and its self-checking testbench, run it and read PASS or FAIL. Change the counter (for example make it count down) and run again: the testbench tells you exactly what broke.",
   "sources": [
    "counter.v",
    "tb_counter.v"
   ],
   "vcd": "counter.vcd"
  },
  {
   "id": "gls",
   "name": "Gate-level simulation (Yosys netlist)",
   "file": "netlist/counter_net.v",
   "about": "The same testbench on the gate-level netlist that Yosys writes after <code>synth</code> (<code>make gls</code>). The design is now gates and flip-flops, yet it must give the same answers as the RTL.",
   "sources": [
    "netlist/counter_net.v",
    "tb_counter.v"
   ],
   "vcd": "counter.vcd"
  }
 ]
});
