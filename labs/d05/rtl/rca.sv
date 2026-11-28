// D05 lab: ripple-carry adder.
//
// W full adders in a chain. Each carry waits for the one below it, so the
// worst-case delay grows linearly with W: about 2 gate delays per bit
// (the carry path is AND-OR: c[i+1] = g[i] | p[i] & c[i]).
// Smallest possible adder; fine up to about 8 bits, too slow for 32.
`timescale 1ns/1ps
`default_nettype none

module rca #(
  parameter int W = 16
) (
  input  logic [W-1:0] a,
  input  logic [W-1:0] b,
  input  logic         cin,
  output logic [W-1:0] s,
  output logic         cout
);
  logic [W:0] c;
  assign c[0] = cin;

  for (genvar i = 0; i < W; i++) begin : gen_fa
    logic g, p;
    assign g        = a[i] & b[i];        // generate: this bit makes a carry
    assign p        = a[i] ^ b[i];        // propagate: this bit passes a carry on
    assign s[i]     = p ^ c[i];
    assign c[i + 1] = g | (p & c[i]);
  end

  assign cout = c[W];
endmodule

`default_nettype wire
