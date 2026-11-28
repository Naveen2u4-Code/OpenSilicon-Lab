// D01 lab: gate-level adders.
// Every gate has a 1-time-unit delay (#1) so the carry ripple and the
// glitches it causes are visible in GTKWave.
`timescale 1ns/1ps

// Half adder: s = a ^ b, c = a & b
module half_adder (
  input  wire a,
  input  wire b,
  output wire s,
  output wire c
);
  xor #1 g_s (s, a, b);
  and #1 g_c (c, a, b);
endmodule

// Full adder built from two half adders and an OR gate
//   s    = a ^ b ^ cin
//   cout = a&b | cin&(a^b)
module full_adder (
  input  wire a,
  input  wire b,
  input  wire cin,
  output wire s,
  output wire cout
);
  wire s1, c1, c2;
  half_adder ha1 (.a(a),  .b(b),   .s(s1), .c(c1));
  half_adder ha2 (.a(s1), .b(cin), .s(s),  .c(c2));
  or #1 g_cout (cout, c1, c2);
endmodule

// N-bit ripple-carry adder (default 4 bits)
module rca #(
  parameter N = 4
) (
  input  wire [N-1:0] a,
  input  wire [N-1:0] b,
  input  wire         cin,
  output wire [N-1:0] s,
  output wire         cout
);
  wire [N:0] c;
  assign c[0] = cin;
  genvar i;
  generate
    for (i = 0; i < N; i = i + 1) begin : g_fa
      full_adder fa (.a(a[i]), .b(b[i]), .cin(c[i]), .s(s[i]), .cout(c[i+1]));
    end
  endgenerate
  assign cout = c[N];
endmodule
