// D01 lab: gate-level multiplexer, decoder and magnitude comparator.
`timescale 1ns/1ps

// 4:1 multiplexer: y = s1's0'i0 + s1's0 i1 + s1 s0'i2 + s1 s0 i3
module mux4 (
  input  wire [3:0] i,
  input  wire [1:0] sel,
  output wire       y
);
  wire s0n, s1n, t0, t1, t2, t3;
  not #1 n0 (s0n, sel[0]);
  not #1 n1 (s1n, sel[1]);
  and #1 a0 (t0, s1n,    s0n,    i[0]);
  and #1 a1 (t1, s1n,    sel[0], i[1]);
  and #1 a2 (t2, sel[1], s0n,    i[2]);
  and #1 a3 (t3, sel[1], sel[0], i[3]);
  or  #1 o0 (y, t0, t1, t2, t3);
endmodule

// 2:4 decoder with active-high enable: y[k] = en & (a == k)
module dec2to4 (
  input  wire       en,
  input  wire [1:0] a,
  output wire [3:0] y
);
  wire a0n, a1n;
  not #1 n0 (a0n, a[0]);
  not #1 n1 (a1n, a[1]);
  and #1 g0 (y[0], en, a1n,  a0n);
  and #1 g1 (y[1], en, a1n,  a[0]);
  and #1 g2 (y[2], en, a[1], a0n);
  and #1 g3 (y[3], en, a[1], a[0]);
endmodule

// 4-bit magnitude comparator.
// x[k] = a[k] XNOR b[k] (bit k equal). The first unequal bit from the MSB decides.
module cmp4 (
  input  wire [3:0] a,
  input  wire [3:0] b,
  output wire       gt,
  output wire       eq,
  output wire       lt
);
  wire [3:0] x, an, bn;
  wire g3, g2, g1, g0, l3, l2, l1, l0;

  xnor #1 x0 (x[0], a[0], b[0]);
  xnor #1 x1 (x[1], a[1], b[1]);
  xnor #1 x2 (x[2], a[2], b[2]);
  xnor #1 x3 (x[3], a[3], b[3]);
  not  #1 na[3:0] (an, a);   // array of 4 inverters
  not  #1 nb[3:0] (bn, b);

  and #1 ag3 (g3, a[3], bn[3]);
  and #1 ag2 (g2, x[3], a[2], bn[2]);
  and #1 ag1 (g1, x[3], x[2], a[1], bn[1]);
  and #1 ag0 (g0, x[3], x[2], x[1], a[0], bn[0]);
  or  #1 og  (gt, g3, g2, g1, g0);

  and #1 al3 (l3, an[3], b[3]);
  and #1 al2 (l2, x[3], an[2], b[2]);
  and #1 al1 (l1, x[3], x[2], an[1], b[1]);
  and #1 al0 (l0, x[3], x[2], x[1], an[0], b[0]);
  or  #1 ol  (lt, l3, l2, l1, l0);

  and #1 ae  (eq, x[3], x[2], x[1], x[0]);
endmodule
