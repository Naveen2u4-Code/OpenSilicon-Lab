// D05 lab: two-level carry-lookahead adder (blocks of 4 bits).
//
// Level 1: inside each 4-bit block, every carry is computed directly from the
//          block's g/p bits and the block carry-in, as a sum of products:
//            c1 = g0 | p0 c0
//            c2 = g1 | p1 g0 | p1 p0 c0          ... (no rippling inside the block)
//          The block also produces a group generate G and group propagate P.
// Level 2: a lookahead unit computes every block carry-in from the G/P of the
//          blocks below it, with the same sum-of-products formula.
//
// Delay ~ (g/p) + (block G/P) + (lookahead) + (block carries) + (sum XOR):
// roughly constant for W = 16, about 4x faster than ripple, for ~1.5-2x the area.
// W must be a multiple of 4.
`timescale 1ns/1ps
`default_nettype none

module cla #(
  parameter int W = 16
) (
  input  logic [W-1:0] a,
  input  logic [W-1:0] b,
  input  logic         cin,
  output logic [W-1:0] s,
  output logic         cout
);
  localparam int NB = W / 4;               // number of 4-bit blocks

  logic [W-1:0]  g, p, c;                  // bit generate, propagate, carry-in
  logic [NB-1:0] bg, bp;                   // block (group) generate, propagate
  logic [NB:0]   bc;                       // block carry-in; bc[NB] is cout

  assign g = a & b;
  assign p = a ^ b;

  // ---- level 1: group generate/propagate of each block -----------------------
  always_comb begin
    for (int j = 0; j < NB; j++) begin
      bp[j] = &p[4*j +: 4];
      bg[j] = g[4*j+3]
            | (p[4*j+3] & g[4*j+2])
            | (p[4*j+3] & p[4*j+2] & g[4*j+1])
            | (p[4*j+3] & p[4*j+2] & p[4*j+1] & g[4*j]);
    end
  end

  // ---- level 2: lookahead over the blocks -------------------------------------
  //   bc[j+1] = bg[j] | bp[j] bg[j-1] | bp[j] bp[j-1] bg[j-2] | ... | bp[j..0] cin
  always_comb begin
    logic acc, pp;
    bc[0] = cin;
    for (int j = 0; j < NB; j++) begin
      acc = bg[j];
      pp  = bp[j];
      for (int k = 1; k < NB; k++) begin    // blocks j-1 down to 0
        if (k <= j) begin
          acc = acc | (pp & bg[j-k]);
          pp  = pp & bp[j-k];
        end
      end
      bc[j + 1] = acc | (pp & cin);
    end
  end

  // ---- level 1 again: carries inside each block from its block carry-in -------
  always_comb begin
    for (int j = 0; j < NB; j++) begin
      c[4*j]   = bc[j];
      c[4*j+1] = g[4*j]   | (p[4*j]   & bc[j]);
      c[4*j+2] = g[4*j+1] | (p[4*j+1] & g[4*j])   | (p[4*j+1] & p[4*j] & bc[j]);
      c[4*j+3] = g[4*j+2] | (p[4*j+2] & g[4*j+1]) | (p[4*j+2] & p[4*j+1] & g[4*j])
                          | (p[4*j+2] & p[4*j+1] & p[4*j] & bc[j]);
    end
  end

  assign s    = p ^ c;
  assign cout = bc[NB];
endmodule

`default_nettype wire
