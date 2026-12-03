// D11 lab: the interface between the class-based testbench and the DUT's pins.
// The driver and monitor classes reach the pins through a *virtual interface*
// (a handle to this interface), because a class cannot have ports.
// The clocking blocks fix the timing: the driver's outputs change 2 ns after the
// rising edge, and the monitor samples its inputs just before the edge (#1step),
// so neither races with the DUT's flip-flops.
`timescale 1ns/1ps

interface alu_if (input logic clk);
  logic       rst_n;
  logic       in_valid;
  logic [7:0] a, b;
  logic [2:0] op;
  logic       out_valid;
  logic [7:0] y;
  logic       z, n, c, v;

  clocking cb_drv @(posedge clk);
    default output #2;
    output in_valid, a, b, op;
  endclocking

  clocking cb_mon @(posedge clk);
    default input #1step;
    input in_valid, a, b, op, out_valid, y, z, n, c, v;
  endclocking
endinterface
