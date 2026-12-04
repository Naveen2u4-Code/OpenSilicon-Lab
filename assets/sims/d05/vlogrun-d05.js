/* D05: the lab's own files, run with real Icarus Verilog in the page (assets/sims/lib/vlogrun.js).
   Generated; keep in step with labs/d05. */
VlogRun.register("d05", {
 "base": "../labs/d05/",
 "files": [
  {
   "path": "rtl/rca.sv"
  },
  {
   "path": "rtl/cla.sv"
  },
  {
   "path": "rtl/ks.sv"
  },
  {
   "path": "rtl/booth_wallace.sv"
  },
  {
   "path": "rtl/mac.sv"
  },
  {
   "path": "rtl/retime_demo.sv"
  },
  {
   "path": "netlist/retime_demo_rt.v"
  },
  {
   "path": "tb/tb_adders.sv"
  },
  {
   "path": "tb/tb_mul.sv"
  },
  {
   "path": "tb/tb_mac.sv"
  },
  {
   "path": "tb/tb_retime.sv"
  }
 ],
 "experiments": [
  {
   "id": "adders",
   "name": "Adders: ripple, look-ahead, Kogge-Stone",
   "file": "rtl/ks.sv",
   "about": "All three adders at 8 bits (exhaustive, 131,072 vectors each), then corner cases and +N random vectors at 16 and 32 bits. The lab default is +N=20000 for Icarus; 2000 keeps the browser run short.",
   "sources": [
    "rtl/rca.sv",
    "rtl/cla.sv",
    "rtl/ks.sv",
    "tb/tb_adders.sv"
   ],
   "opts": [
    {
     "label": "Random vectors (+N)",
     "kind": "plusarg",
     "name": "N",
     "type": "number",
     "value": 2000,
     "min": 0,
     "max": 200000,
     "step": 1000
    }
   ],
   "slow": "about 10 s",
   "timeout": 120
  },
  {
   "id": "mul",
   "name": "Booth / Wallace multiplier",
   "file": "rtl/booth_wallace.sv",
   "about": "65,536 signed 8-bit products (exhaustive), then 16-bit corners and +N random products against the '*' operator.",
   "sources": [
    "rtl/ks.sv",
    "rtl/booth_wallace.sv",
    "tb/tb_mul.sv"
   ],
   "opts": [
    {
     "label": "Random 16-bit vectors (+N)",
     "kind": "plusarg",
     "name": "N",
     "type": "number",
     "value": 2000,
     "min": 0,
     "max": 500000,
     "step": 1000
    }
   ],
   "slow": "about 10 s",
   "timeout": 120
  },
  {
   "id": "mac",
   "name": "Pipelined MAC",
   "file": "rtl/mac.sv",
   "about": "Two MACs on one stream: pipelined Booth (latency 3) and single-cycle '*' (latency 1), checked against a longint model with Q1.15 rounding and saturation. 20,000 random cycles: allow about 20 s.",
   "sources": [
    "rtl/ks.sv",
    "rtl/booth_wallace.sv",
    "rtl/mac.sv",
    "tb/tb_mac.sv"
   ],
   "vcd": "mac.vcd",
   "view": 5e-07,
   "slow": "about 20 s",
   "timeout": 120
  },
  {
   "id": "retime",
   "name": "Retimed netlist vs RTL",
   "file": "rtl/retime_demo.sv",
   "about": "<code>make retime</code>: Yosys moved the flip-flops through the logic (<code>abc -dff</code>); the testbench runs the RTL and the retimed netlist side by side and checks they still agree cycle for cycle.",
   "sources": [
    "rtl/retime_demo.sv",
    "netlist/retime_demo_rt.v",
    "tb/tb_retime.sv"
   ],
   "slow": "about 8 s",
   "timeout": 120
  }
 ]
});
