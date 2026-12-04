/* D09: the lab's own files, run with real Icarus Verilog in the page (assets/sims/lib/vlogrun.js).
   Generated; keep in step with labs/d09. */
VlogRun.register("d09", {
 "base": "../labs/d09/",
 "dirs": [
  "build"
 ],
 "includeDirs": [
  "tb"
 ],
 "files": [
  {
   "path": "rtl/uart.sv"
  },
  {
   "path": "rtl/apb_uart.sv"
  },
  {
   "path": "rtl/apb_spi.sv"
  },
  {
   "path": "rtl/apb_gpio_timer.sv"
  },
  {
   "path": "rtl/apb_soc.sv"
  },
  {
   "path": "rtl/seq_master.sv"
  },
  {
   "path": "rtl/soc.sv"
  },
  {
   "path": "tb/apb_bfm.svh"
  },
  {
   "path": "tb/tb_uart.sv"
  },
  {
   "path": "tb/tb_spi.sv"
  },
  {
   "path": "tb/tb_gpio.sv"
  },
  {
   "path": "tb/tb_soc.sv"
  },
  {
   "path": "boot.s"
  },
  {
   "path": "build/boot_sim.hex",
   "src": "hex/boot_sim.hex",
   "hidden": true
  }
 ],
 "experiments": [
  {
   "id": "tb_uart",
   "name": "UART",
   "about": "Loopback of every byte 0..255, receive with the bit time off by -6 % to +6 %, a framing error, an overrun, a glitch, and the receive interrupt.",
   "file": "rtl/apb_uart.sv",
   "top": "tb_uart",
   "sources": [
    "rtl/uart.sv",
    "rtl/apb_uart.sv",
    "rtl/apb_spi.sv",
    "rtl/apb_gpio_timer.sv",
    "rtl/apb_soc.sv",
    "rtl/seq_master.sv",
    "rtl/soc.sv",
    "tb/tb_uart.sv"
   ],
   "opts": [
    {
     "label": "Waveform (+vcd)",
     "kind": "flag",
     "name": "vcd",
     "value": true
    }
   ],
   "vcd": "tb_uart.vcd",
   "slow": "about 7 s"
  },
  {
   "id": "tb_spi",
   "name": "SPI master",
   "about": "All four SPI modes at four clock dividers against a behavioural slave: data both ways, SCK idle level and period.",
   "file": "rtl/apb_spi.sv",
   "top": "tb_spi",
   "sources": [
    "rtl/uart.sv",
    "rtl/apb_uart.sv",
    "rtl/apb_spi.sv",
    "rtl/apb_gpio_timer.sv",
    "rtl/apb_soc.sv",
    "rtl/seq_master.sv",
    "rtl/soc.sv",
    "tb/tb_spi.sv"
   ],
   "opts": [
    {
     "label": "Waveform (+vcd)",
     "kind": "flag",
     "name": "vcd",
     "value": true
    }
   ],
   "vcd": "tb_spi.vcd"
  },
  {
   "id": "tb_gpio",
   "name": "GPIO and timer",
   "about": "GPIO out and in (with the synchronizer delay), the timer period, write-one-to-clear status, interrupt enable and the button edge detector.",
   "file": "rtl/apb_gpio_timer.sv",
   "top": "tb_gpio",
   "sources": [
    "rtl/uart.sv",
    "rtl/apb_uart.sv",
    "rtl/apb_spi.sv",
    "rtl/apb_gpio_timer.sv",
    "rtl/apb_soc.sv",
    "rtl/seq_master.sv",
    "rtl/soc.sv",
    "tb/tb_gpio.sv"
   ],
   "opts": [
    {
     "label": "Waveform (+vcd)",
     "kind": "flag",
     "name": "vcd",
     "value": true
    }
   ],
   "vcd": "tb_gpio.vcd"
  },
  {
   "id": "tb_soc",
   "name": "Whole SoC running boot.s",
   "about": "The SoC executes the boot program (<code>boot.s</code>, assembled with -D SIM; the hex image is prebuilt). Pin models act as terminal, SPI flash (JEDEC ID EF 40 18) and button. The testbench checks the printed text, the echo, the button message and the LED blink.",
   "file": "boot.s",
   "top": "tb_soc",
   "sources": [
    "rtl/uart.sv",
    "rtl/apb_uart.sv",
    "rtl/apb_spi.sv",
    "rtl/apb_gpio_timer.sv",
    "rtl/apb_soc.sv",
    "rtl/seq_master.sv",
    "rtl/soc.sv",
    "tb/tb_soc.sv"
   ],
   "opts": [
    {
     "label": "Waveform (+vcd)",
     "kind": "flag",
     "name": "vcd",
     "value": true
    }
   ],
   "vcd": "tb_soc.vcd"
  }
 ]
});
