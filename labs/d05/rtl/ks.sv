// D05 lab: Kogge-Stone parallel-prefix adder.
//
// Carry computation is a prefix problem: the carry into bit i is the "sum" of
// all (g, p) pairs below it under the associative operator
//     (g_hi, p_hi) o (g_lo, p_lo) = (g_hi | p_hi & g_lo,  p_hi & p_lo)
// Kogge-Stone evaluates it in log2(W) levels. At level l every bit i combines
// with bit i - 2^l, so after log2(W) levels each bit holds the group generate of
// all bits from 0 to i. Fastest prefix network (minimum depth, fanout 2), but it
// has the most operators (W log2 W - W + 1) and long wires at the top levels.
//
// cin is folded into bit 0's generate, so G[i] at the last level is the carry out of bit i.
// W must be a power of 2.
`timescale 1ns/1ps
`default_nettype none

module ks #(
  parameter int W = 16
) (
  input  logic [W-1:0] a,
  input  logic [W-1:0] b,
  input  logic         cin,
  output logic [W-1:0] s,
  output logic         cout
);
  localparam int L = $clog2(W);            // number of prefix levels

  logic [W-1:0] p;                         // bit propagate, kept for the sum
  logic [W-1:0] G [0:L];                   // group generate after each level
  logic [W-1:0] P [0:L];                   // group propagate after each level

  assign p    = a ^ b;
  assign G[0] = (a & b) | {{(W-1){1'b0}}, p[0] & cin};   // bit 0 also generates from cin
  assign P[0] = p;

  for (genvar l = 0; l < L; l++) begin : gen_level
    localparam int D = 1 << l;             // span: 1, 2, 4, 8 ...
    for (genvar i = 0; i < W; i++) begin : gen_bit
      if (i >= D) begin : gen_op           // a black cell: the prefix operator
        assign G[l+1][i] = G[l][i] | (P[l][i] & G[l][i-D]);
        assign P[l+1][i] = P[l][i] & P[l][i-D];
      end else begin : gen_pass            // nothing below to combine with: pass through
        assign G[l+1][i] = G[l][i];
        assign P[l+1][i] = P[l][i];
      end
    end
  end

  // carry into bit i = group generate of bits [i-1:0] (and cin)
  assign s    = p ^ {G[L][W-2:0], cin};
  assign cout = G[L][W-1];
endmodule

`default_nettype wire
