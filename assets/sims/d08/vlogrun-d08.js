/* D08: the lab's own files, run with real Icarus Verilog in the page (assets/sims/lib/vlogrun.js).
   Generated; keep in step with labs/d08. */
VlogRun.register("d08", {
 "base": "../labs/d08/",
 "dirs": [
  "build"
 ],
 "files": [
  {
   "path": "rtl/axil_regs.sv"
  },
  {
   "path": "rtl/ahb2apb.sv"
  },
  {
   "path": "rtl/apb_regs.sv"
  },
  {
   "path": "rtl/rr_arbiter.sv"
  },
  {
   "path": "tb/tb_axil.sv"
  },
  {
   "path": "tb/tb_ahb2apb.sv"
  },
  {
   "path": "tb/tb_arb.sv"
  }
 ],
 "experiments": [
  {
   "id": "axil",
   "name": "AXI4-Lite register block",
   "file": "rtl/axil_regs.sv",
   "about": "An AXI4-Lite master with random channel ordering and ready delays, a register model and protocol checks (VALID must hold until READY). <code>BUG_W_ORDER</code> is the bug <code>make break</code> uses. Tick WAVES for the waveform.",
   "sources": [
    "rtl/axil_regs.sv",
    "tb/tb_axil.sv"
   ],
   "opts": [
    {
     "label": "Bug (define)",
     "kind": "define",
     "value": "",
     "choices": [
      [
       "none",
       ""
      ],
      [
       "BUG_W_ORDER",
       "BUG_W_ORDER"
      ]
     ]
    },
    {
     "label": "Random transfers (+N)",
     "kind": "plusarg",
     "name": "N",
     "type": "number",
     "value": 400,
     "min": 1,
     "max": 20000,
     "step": 100
    },
    {
     "label": "Waveform (-DWAVES)",
     "kind": "defflag",
     "name": "WAVES",
     "value": true
    }
   ],
   "vcd": "build/axil.vcd",
   "view": 6e-07
  },
  {
   "id": "ahb",
   "name": "AHB-Lite to APB bridge",
   "file": "rtl/ahb2apb.sv",
   "about": "A pipelined AHB-Lite master drives two APB slaves (one with wait states) and an unmapped region; AHB and APB protocol checkers run on every clock. <code>BUG_NO_SETUP</code> skips the APB setup phase.",
   "sources": [
    "rtl/ahb2apb.sv",
    "rtl/apb_regs.sv",
    "tb/tb_ahb2apb.sv"
   ],
   "opts": [
    {
     "label": "Bug (define)",
     "kind": "define",
     "value": "",
     "choices": [
      [
       "none",
       ""
      ],
      [
       "BUG_NO_SETUP",
       "BUG_NO_SETUP"
      ]
     ]
    },
    {
     "label": "Transfers (+N)",
     "kind": "plusarg",
     "name": "N",
     "type": "number",
     "value": 500,
     "min": 1,
     "max": 20000,
     "step": 100
    },
    {
     "label": "Waveform (-DWAVES)",
     "kind": "defflag",
     "name": "WAVES",
     "value": true
    }
   ],
   "vcd": "build/ahb2apb.vcd",
   "view": 6e-07
  },
  {
   "id": "arb",
   "name": "Round-robin arbiter",
   "file": "rtl/rr_arbiter.sv",
   "about": "Four masters: first all requesting at once, then random requests. Checks: one-hot grant, work-conserving, nobody waits more than three grants. <code>BUG_FIXED_PRIO</code> turns it into a fixed-priority arbiter: watch master 0 take everything.",
   "sources": [
    "rtl/rr_arbiter.sv",
    "tb/tb_arb.sv"
   ],
   "opts": [
    {
     "label": "Bug (define)",
     "kind": "define",
     "value": "",
     "choices": [
      [
       "none",
       ""
      ],
      [
       "BUG_FIXED_PRIO",
       "BUG_FIXED_PRIO"
      ]
     ]
    },
    {
     "label": "Random cycles (+N)",
     "kind": "plusarg",
     "name": "N",
     "type": "number",
     "value": 2000,
     "min": 10,
     "max": 100000,
     "step": 500
    }
   ]
  }
 ]
});
