/* F02: the mixed design in real Icarus Verilog (assets/sims/lib/vlogrun.js). gen/top_vhdl.v is GHDL's Verilog
   translation of the lab's VHDL (make mixed); keep it in step with labs/f02/rtl. */
VlogRun.register("f02", {
 "base": "../labs/f02/",
 "files": [{ "path": "tb/tb_mixed.sv" }, { "path": "rtl/uart_tx.sv" }, { "path": "gen/top_vhdl.v" }],
 "experiments": [{
   "id": "mixed",
   "name": "The mixed design",
   "file": "tb/tb_mixed.sv",
   "about": "<code>make mixed</code>: the testbench types five commands on <code>rx</code> and checks the answers and the LEDs. Add a <code>try(...)</code> line with a command of your own. <code>gen/top_vhdl.v</code> is the VHDL after GHDL has translated it: find the <code>uart_tx</code> instance near its end.",
   "sources": ["gen/top_vhdl.v", "rtl/uart_tx.sv", "tb/tb_mixed.sv"],
   "vcd": "tb_mixed.vcd"
 }]
});
