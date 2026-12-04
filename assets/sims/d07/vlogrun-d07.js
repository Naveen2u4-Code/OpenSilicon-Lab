/* D07: the lab's own files, run with real Icarus Verilog in the page (assets/sims/lib/vlogrun.js).
   Generated; keep in step with labs/d07. */
VlogRun.register("d07", {
 "base": "../labs/d07/",
 "dirs": [
  "build"
 ],
 "files": [
  {
   "path": "rtl/rv32i_core.sv"
  },
  {
   "path": "rtl/mem.sv"
  },
  {
   "path": "tb/tb_core.sv"
  },
  {
   "path": "build/isa_test.hex",
   "src": "hex/isa_test.hex",
   "hidden": true
  },
  {
   "path": "build/hello.hex",
   "src": "hex/hello.hex",
   "hidden": true
  },
  {
   "path": "build/sort.hex",
   "src": "hex/sort.hex",
   "hidden": true
  },
  {
   "path": "build/primes.hex",
   "src": "hex/primes.hex",
   "hidden": true
  }
 ],
 "experiments": [
  {
   "id": "core",
   "name": "Run a program on the core",
   "file": "rtl/rv32i_core.sv",
   "about": "The single-cycle RV32I core running programs compiled with riscv64-unknown-elf-gcc (the hex images are prebuilt, so no compiler is needed here). The testbench plays the operating system: <code>write</code> prints, <code>exit</code> ends the run. The trace has one line per retired instruction (pc, rd, value), the file <code>make run</code> compares with QEMU. Switch on <code>BUG_SRA</code> and run isa_test.",
   "sources": [
    "rtl/rv32i_core.sv",
    "rtl/mem.sv",
    "tb/tb_core.sv"
   ],
   "opts": [
    {
     "label": "Program (+HEX)",
     "kind": "plusarg",
     "name": "HEX",
     "value": "build/hello.hex",
     "choices": [
      [
       "isa_test: 34 self-checking tests",
       "build/isa_test.hex"
      ],
      [
       "hello: text and Fibonacci",
       "build/hello.hex"
      ],
      [
       "sort",
       "build/sort.hex"
      ],
      [
       "primes",
       "build/primes.hex"
      ]
     ]
    },
    {
     "label": "Core bug (define)",
     "kind": "define",
     "value": "",
     "choices": [
      [
       "none",
       ""
      ],
      [
       "BUG_SRA: SRA shifts in zeros",
       "BUG_SRA"
      ]
     ]
    },
    {
     "label": "Cycle limit (+MAXCYC)",
     "kind": "plusarg",
     "name": "MAXCYC",
     "type": "number",
     "value": 2000000,
     "min": 100,
     "max": 10000000,
     "step": 1000
    }
   ],
   "plusargs": [
    "+TRACE=build/trace.txt"
   ],
   "texts": [
    "build/trace.txt"
   ]
  }
 ]
});
