/* D04: the lab's own files, run with real Icarus Verilog in the page (assets/sims/lib/vlogrun.js).
   Generated; keep in step with labs/d04. */
VlogRun.register("d04", {
 "base": "../labs/d04/",
 "files": [
  {
   "path": "rtl/fsm_pkg.sv"
  },
  {
   "path": "rtl/seq1011_moore.sv"
  },
  {
   "path": "rtl/seq1011_mealy.sv"
  },
  {
   "path": "rtl/reset_sync.sv"
  },
  {
   "path": "rtl/traffic.sv"
  },
  {
   "path": "tb/tb_seq1011.sv"
  },
  {
   "path": "tb/tb_traffic.sv"
  }
 ],
 "experiments": [
  {
   "id": "seq",
   "name": "1011 detectors (Moore and Mealy)",
   "file": "rtl/seq1011_moore.sv",
   "about": "Five detectors run side by side on one input stream: Moore and Mealy, overlapping and not, and a Mealy with a registered output. In the waveform, compare when each <code>det</code> rises after the final 1.",
   "sources": [
    "rtl/fsm_pkg.sv",
    "rtl/seq1011_moore.sv",
    "rtl/seq1011_mealy.sv",
    "tb/tb_seq1011.sv"
   ],
   "vcd": "seq1011.vcd",
   "view": 4e-07
  },
  {
   "id": "traffic",
   "name": "Traffic-light controller",
   "file": "rtl/traffic.sv",
   "about": "The testbench checks the rules on every clock instead of copying the FSM: never green both ways, GREEN → YELLOW → RED order, timer limits and a bounded wait. Break a rule in <code>traffic.sv</code> and run again. (The vending-machine testbench uses enum methods that Icarus does not support; run it with Verilator, <code>make vending</code>.)",
   "sources": [
    "rtl/fsm_pkg.sv",
    "rtl/reset_sync.sv",
    "rtl/traffic.sv",
    "tb/tb_traffic.sv"
   ],
   "vcd": "traffic.vcd",
   "view": 2e-06
  }
 ]
});
