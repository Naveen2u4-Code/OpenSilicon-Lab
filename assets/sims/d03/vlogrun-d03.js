/* D03: the lab's own files, run with real Icarus Verilog in the page (assets/sims/lib/vlogrun.js).
   Generated; keep in step with labs/d03. */
VlogRun.register("d03", {
 "base": "../labs/d03/",
 "files": [
  {
   "path": "rtl/alu8.v"
  },
  {
   "path": "rtl/updown_counter.v"
  },
  {
   "path": "rtl/shift_reg.v"
  },
  {
   "path": "rtl/mux_styles.v"
  },
  {
   "path": "tb/tb_alu8.v"
  },
  {
   "path": "tb/tb_counter.v"
  },
  {
   "path": "tb/tb_shift_reg.v"
  },
  {
   "path": "tb/tb_mux_styles.v"
  }
 ],
 "experiments": [
  {
   "id": "alu",
   "name": "alu8 (524,288 vectors)",
   "file": "rtl/alu8.v",
   "slow": "about 5 s",
   "about": "<code>make alu</code>: every a, every b and every operation against an integer reference model. It takes a few seconds in the browser.",
   "sources": [
    "rtl/alu8.v",
    "tb/tb_alu8.v"
   ],
   "vcd": "alu8.vcd",
   "view": 2e-06
  },
  {
   "id": "counter",
   "name": "updown_counter",
   "file": "rtl/updown_counter.v",
   "about": "<code>make counter</code>: directed tests (reset, wrap in both directions, load, enable), then 2000 random cycles against a cycle-accurate model.",
   "sources": [
    "rtl/updown_counter.v",
    "tb/tb_counter.v"
   ],
   "vcd": "counter.vcd",
   "view": 1e-06
  },
  {
   "id": "shift",
   "name": "shift_reg",
   "file": "rtl/shift_reg.v",
   "about": "<code>make shift</code>: serial in, parallel out (8'hB5 shifted in MSB first), parallel in, serial out (8'h3C), then 2000 random cycles.",
   "sources": [
    "rtl/shift_reg.v",
    "tb/tb_shift_reg.v"
   ],
   "vcd": "shift_reg.vcd",
   "view": 4e-07
  },
  {
   "id": "styles",
   "name": "mux_styles (x and z)",
   "file": "rtl/mux_styles.v",
   "about": "<code>make styles</code>: the four ways of writing a 2:1 mux agree on all 0/1 inputs, then disagree when sel is x or z. Read the printed table.",
   "sources": [
    "rtl/mux_styles.v",
    "tb/tb_mux_styles.v"
   ],
   "vcd": "mux_styles.vcd"
  }
 ]
});
