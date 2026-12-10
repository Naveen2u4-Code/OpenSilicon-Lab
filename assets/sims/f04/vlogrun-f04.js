/* F04: the lab's testbench in real Icarus Verilog (assets/sims/lib/vlogrun.js). Keep in step with labs/f04. */
VlogRun.register("f04", {
 "base": "../labs/f04/",
 "files": [{ "path": "rtl/top.sv" }, { "path": "rtl/jtag_tap.sv" }, { "path": "rtl/ila.sv" }, { "path": "rtl/uart_tx.sv" }, { "path": "tb/tb_top.sv" }],
 "experiments": [{
   "id": "top",
   "name": "Bring-up testbench",
   "top": "tb_top",
   "file": "rtl/top.sv",
   "about": "One run of <code>make sim</code>: the testbench reads the IDCODE over JTAG, checks BYPASS, arms the logic analyzer, presses a bouncing button three times and reads the capture back (shown below the output). Choose <b>BUG</b> for the first version of the design, which counts every bounce. Then repair <code>g_raw</code> in <code>top.sv</code> your own way and run again. The waveform shows the pins only, as a logic analyzer on the board would.",
   "sources": ["rtl/uart_tx.sv", "rtl/jtag_tap.sv", "rtl/ila.sv", "rtl/top.sv", "tb/tb_top.sv"],
   "opts": [{ "label": "version", "kind": "define", "choices": [["DEBOUNCE = 1", ""], ["BUG: DEBOUNCE = 0", "BUG"]], "value": "" }],
   "plusargs": ["+VCD"],
   "vcd": "tb_top.vcd",
   "wave": ["tb_top.btn_n", "tb_top.tx", "tb_top.tck", "tb_top.tms", "tb_top.tdi", "tb_top.tdo"],
   "texts": ["ila_capture.txt"],
   "slow": "about 20 s"
 }]
});
