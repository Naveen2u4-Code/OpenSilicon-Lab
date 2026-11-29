// D00 lab: a 4-bit counter with enable and terminal count, the design we take through
// the open-source flow: RTL simulation -> synthesis -> gate-level simulation.
`timescale 1ns/1ps
`default_nettype none
module counter (
  input  wire       clk,
  input  wire       rst_n,   // active-low asynchronous reset
  input  wire       en,
  output reg  [3:0] q,
  output wire       tc       // terminal count: high when q = 15 and en = 1
);
  always @(posedge clk or negedge rst_n)
    if (!rst_n)  q <= 4'd0;
    else if (en) q <= q + 4'd1;

  assign tc = en & (&q);
endmodule
`default_nettype wire
