/* F01: the lab's own files, run with real Icarus Verilog in the page (assets/sims/lib/vlogrun.js).
   Generated; keep in step with labs/f01. */
VlogRun.register("f01", {
 "base": "../labs/f01/",
 "files": [
  {
   "path": "rtl/uart_tx.sv"
  },
  {
   "path": "rtl/top.sv"
  },
  {
   "path": "tb/tb_top.sv"
  }
 ],
 "experiments": [
  {
   "id": "top",
   "name": "UART hello: top.sv",
   "file": "rtl/top.sv",
   "about": "<code>make sim</code>: a UART receiver model decodes <code>tx</code> and checks the first three messages, \"Hello FPGA 0000\" to \"0002\". The clock and baud rate are scaled down (12 clocks per bit) so the run is quick. Change the message in <code>top.sv</code>, run again, and see which check fails.",
   "sources": [
    "rtl/uart_tx.sv",
    "rtl/top.sv",
    "tb/tb_top.sv"
   ],
   "vcd": "top.vcd"
  }
 ]
});
