// D04 lab: an interface bundling the vending machine's signals.
//
// An interface is a named bundle of signals (and optionally tasks, assertions and
// clocking blocks). One port of type vend_if replaces the four separate ports,
// and adding a signal later changes one file instead of every module in the path.
//
// A modport gives each side its own view: the DUT drives vend/change and reads
// coin; the testbench (or a coin-acceptor block) does the opposite.
//
// Interfaces are fully supported by Verilator. Icarus 12 does not support modport
// ports and Yosys 0.33 has only partial interface support, so in this lab the RTL
// keeps plain ports and the interface is used by the Verilator testbench.
`timescale 1ns/1ps
`default_nettype none

interface vend_if (input logic clk);
  import fsm_pkg::*;

  coin_t coin;
  logic  vend;
  logic  change;

  modport dut (input  clk, coin, output vend, change);
  modport tb  (input  clk, vend, change, output coin);

  // a task inside the interface: the testbench calls bus.insert(COIN_10)
  task automatic insert(input coin_t c);
    coin = c;
    @(posedge clk);
    #1 coin = COIN_NONE;
  endtask
endinterface

`default_nettype wire
