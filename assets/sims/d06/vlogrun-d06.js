/* D06: the lab's own files, run with real Icarus Verilog in the page (assets/sims/lib/vlogrun.js).
   Generated; keep in step with labs/d06. */
VlogRun.register("d06", {
 "base": "../labs/d06/",
 "files": [
  {
   "path": "rtl/sync_fifo.sv"
  },
  {
   "path": "rtl/regfile.sv"
  },
  {
   "path": "rtl/sram_sp.sv"
  },
  {
   "path": "rtl/sync_2ff.sv"
  },
  {
   "path": "rtl/async_fifo.sv"
  },
  {
   "path": "rtl/pulse_sync.sv"
  },
  {
   "path": "rtl/hs_sync.sv"
  },
  {
   "path": "tb/tb_sync_fifo.sv"
  },
  {
   "path": "tb/tb_mem.sv"
  },
  {
   "path": "tb/tb_async_fifo.sv"
  },
  {
   "path": "tb/tb_cdc.sv"
  }
 ],
 "experiments": [
  {
   "id": "sfifo",
   "name": "Synchronous FIFO",
   "file": "rtl/sync_fifo.sv",
   "about": "The FIFO against a reference model, with fill-heavy, drain-heavy and balanced phases, so push-while-full and pop-while-empty both happen.",
   "sources": [
    "rtl/sync_fifo.sv",
    "tb/tb_sync_fifo.sv"
   ],
   "opts": [
    {
     "label": "Cycles (+N)",
     "kind": "plusarg",
     "name": "N",
     "type": "number",
     "value": 5000,
     "min": 100,
     "max": 200000,
     "step": 1000
    }
   ],
   "vcd": "sync_fifo.vcd",
   "view": 6e-07
  },
  {
   "id": "mem",
   "name": "Register file and SRAM",
   "file": "rtl/regfile.sv",
   "about": "Two register files (with and without write-to-read bypass) and the single-port SRAM, including read-during-write, which must return the old data.",
   "sources": [
    "rtl/regfile.sv",
    "rtl/sram_sp.sv",
    "tb/tb_mem.sv"
   ],
   "opts": [
    {
     "label": "Random operations (+N)",
     "kind": "plusarg",
     "name": "N",
     "type": "number",
     "value": 5000,
     "min": 100,
     "max": 200000,
     "step": 1000
    }
   ]
  },
  {
   "id": "afifo",
   "name": "Asynchronous FIFO (two clocks)",
   "file": "rtl/async_fifo.sv",
   "about": "Writer and reader on unrelated clocks, with metastability injection in the synchronizers (<code>META_INJECT</code>). Change the two clock periods. Then switch the pointers to binary: the fill levels break, as in <code>make break</code>.",
   "sources": [
    "rtl/sync_2ff.sv",
    "rtl/async_fifo.sv",
    "tb/tb_async_fifo.sv"
   ],
   "defines": {
    "META_INJECT": true
   },
   "opts": [
    {
     "label": "Pointers crossing the clocks",
     "kind": "define",
     "value": "",
     "choices": [
      [
       "Gray code (correct)",
       ""
      ],
      [
       "binary (BINARY_PTR: broken)",
       "BINARY_PTR"
      ]
     ]
    },
    {
     "label": "Write clock period, ns (+WPER)",
     "kind": "plusarg",
     "name": "WPER",
     "type": "number",
     "value": 10,
     "min": 1,
     "max": 100,
     "step": 0.5
    },
    {
     "label": "Read clock period, ns (+RPER)",
     "kind": "plusarg",
     "name": "RPER",
     "type": "number",
     "value": 13,
     "min": 1,
     "max": 100,
     "step": 0.5
    },
    {
     "label": "Words (+N)",
     "kind": "plusarg",
     "name": "N",
     "type": "number",
     "value": 5000,
     "min": 100,
     "max": 100000,
     "step": 1000
    }
   ],
   "vcd": "async_fifo.vcd",
   "view": 8e-07
  },
  {
   "id": "cdc",
   "name": "Pulse synchronizer and handshake",
   "file": "rtl/pulse_sync.sv",
   "about": "A fast pulse into a slow clock domain, and req/ack handshakes in both directions. Lower the pulse spacing: +GAP=4 still works, +GAP=3 loses pulses, because the spacing drops below one destination clock period.",
   "sources": [
    "rtl/sync_2ff.sv",
    "rtl/pulse_sync.sv",
    "rtl/hs_sync.sv",
    "tb/tb_cdc.sv"
   ],
   "defines": {
    "META_INJECT": true
   },
   "opts": [
    {
     "label": "Pulse spacing, source cycles (+GAP)",
     "kind": "plusarg",
     "name": "GAP",
     "type": "number",
     "value": 12,
     "min": 1,
     "max": 40
    }
   ],
   "vcd": "cdc.vcd",
   "view": 5e-07
  }
 ]
});
