/* D01: the lab's own files, run with real Icarus Verilog in the page (assets/sims/lib/vlogrun.js).
   Generated; keep in step with labs/d01. */
VlogRun.register("d01", {
 "base": "../labs/d01/",
 "files": [
  {
   "path": "rtl/adders.v"
  },
  {
   "path": "rtl/mux_dec_cmp.v"
  },
  {
   "path": "tb/tb_d01.v"
  }
 ],
 "experiments": [
  {
   "id": "all",
   "name": "Exhaustive test of every block",
   "file": "rtl/adders.v",
   "about": "<code>make sim</code>: every input combination of the adders, multiplexers, decoder and comparator is applied and compared with a behavioural model. Put a mistake into one gate (swap an AND for an OR) and run again to see the test catch it.",
   "sources": [
    "tb/tb_d01.v",
    "rtl/adders.v",
    "rtl/mux_dec_cmp.v"
   ],
   "vcd": "d01.vcd"
  }
 ]
});
