// D05 lab: the signed '*' operator, for comparison with booth_wallace.sv.
// Yosys 0.33 maps $mul to an array of partial products summed by adders.
`timescale 1ns/1ps
`default_nettype none

module mul_star #(
  parameter int W = 16
) (
  input  logic signed [W-1:0]   a,
  input  logic signed [W-1:0]   b,
  output logic signed [2*W-1:0] y
);
  assign y = a * b;
endmodule

`default_nettype wire
