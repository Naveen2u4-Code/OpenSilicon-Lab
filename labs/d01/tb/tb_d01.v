// D01 lab: exhaustive self-checking testbench.
// Applies every input combination to each block, compares against a
// behavioural reference model and prints PASS/FAIL with an error count.
`timescale 1ns/1ps

module tb_d01;
  integer errors = 0;
  integer k;

  // ---------------- 4-bit ripple-carry adder ----------------
  reg  [3:0] a, b;
  reg        cin;
  wire [3:0] s;
  wire       cout;
  reg  [4:0] expected;
  rca #(.N(4)) dut_add (.a(a), .b(b), .cin(cin), .s(s), .cout(cout));

  // ---------------- 4:1 mux ----------------
  reg  [3:0] mi;
  reg  [1:0] msel;
  wire       my;
  mux4 dut_mux (.i(mi), .sel(msel), .y(my));

  // ---------------- 2:4 decoder ----------------
  reg        den;
  reg  [1:0] da;
  wire [3:0] dy;
  dec2to4 dut_dec (.en(den), .a(da), .y(dy));

  // ---------------- 4-bit comparator ----------------
  reg  [3:0] ca, cb;
  wire       gt, eq, lt;
  cmp4 dut_cmp (.a(ca), .b(cb), .gt(gt), .eq(eq), .lt(lt));

  // Each block has a worst-case delay well under 20 ns (gates are #1),
  // so every check waits 20 ns after applying the inputs.
  localparam SETTLE = 20;

  initial begin
    $dumpfile("d01.vcd");
    $dumpvars(0, tb_d01);
    {a, b, cin, mi, msel, den, da, ca, cb} = 0;

    // adder: 2^9 = 512 combinations
    for (k = 0; k < 512; k = k + 1) begin
      {a, b, cin} = k[8:0];
      expected = {1'b0, a} + {1'b0, b} + {4'b0000, cin};
      #SETTLE;
      if ({cout, s} !== expected) begin
        errors = errors + 1;
        $display("ADD FAIL: %0d + %0d + %0d = %0d, expected %0d", a, b, cin, {cout, s}, expected);
      end
    end
    $display("adder      : 512 vectors checked");

    // mux: 2^6 = 64 combinations
    for (k = 0; k < 64; k = k + 1) begin
      {mi, msel} = k[5:0];
      #SETTLE;
      if (my !== mi[msel]) begin
        errors = errors + 1;
        $display("MUX FAIL: i=%b sel=%0d y=%b", mi, msel, my);
      end
    end
    $display("mux4       : 64 vectors checked");

    // decoder: 2^3 = 8 combinations
    for (k = 0; k < 8; k = k + 1) begin
      {den, da} = k[2:0];
      #SETTLE;
      if (dy !== (den ? (4'b0001 << da) : 4'b0000)) begin
        errors = errors + 1;
        $display("DEC FAIL: en=%b a=%0d y=%b", den, da, dy);
      end
    end
    $display("dec2to4    : 8 vectors checked");

    // comparator: 2^8 = 256 combinations
    for (k = 0; k < 256; k = k + 1) begin
      {ca, cb} = k[7:0];
      #SETTLE;
      if ({gt, eq, lt} !== {ca > cb, ca == cb, ca < cb}) begin
        errors = errors + 1;
        $display("CMP FAIL: a=%0d b=%0d gt=%b eq=%b lt=%b", ca, cb, gt, eq, lt);
      end
    end
    $display("cmp4       : 256 vectors checked");

    if (errors == 0) $display("PASS: all 840 vectors correct");
    else             $display("FAIL: %0d errors", errors);
    $finish;
  end
endmodule
