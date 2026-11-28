// D05 lab: the '+' operator, for comparison. Yosys maps $add through its own
// carry-lookahead template (techmap $lcu) and then optimizes it with ABC.
`timescale 1ns/1ps
`default_nettype none

module plus #(
  parameter int W = 16
) (
  input  logic [W-1:0] a,
  input  logic [W-1:0] b,
  input  logic         cin,
  output logic [W-1:0] s,
  output logic         cout
);
  assign {cout, s} = {1'b0, a} + {1'b0, b} + {{W{1'b0}}, cin};
endmodule

`default_nettype wire
