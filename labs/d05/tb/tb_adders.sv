// D05 lab: self-checking testbench for the three adders.
//   W = 8 : exhaustive, every a x every b x both cin = 131,072 vectors per adder
//   W = 16: corner cases (long carry chains) + N random vectors
//   W = 32: corner cases + N random vectors   (N = 200,000, or +N=... on the command line)
// Reference: the '+' operator on W+1 bits.
`timescale 1ns/1ps

module tb_adders;
  int errors = 0, checks = 0;

  // one checker per width; each instantiates rca, cla and ks side by side
  task automatic report(string name, logic [32:0] got, logic [32:0] exp, logic [31:0] a, b, logic cin);
    checks++;
    if (got !== exp) begin
      errors++;
      if (errors <= 10) $display("FAIL %-6s a=%h b=%h cin=%b : got %h expected %h", name, a, b, cin, got, exp);
    end
  endtask

  // ---------------------------------------------------------------- W = 8
  logic [7:0] a8, b8;  logic c8;
  logic [7:0] s8_r, s8_c, s8_k;  logic co8_r, co8_c, co8_k;
  rca #(.W(8)) r8 (.a(a8), .b(b8), .cin(c8), .s(s8_r), .cout(co8_r));
  cla #(.W(8)) c8u(.a(a8), .b(b8), .cin(c8), .s(s8_c), .cout(co8_c));
  ks  #(.W(8)) k8 (.a(a8), .b(b8), .cin(c8), .s(s8_k), .cout(co8_k));

  // ---------------------------------------------------------------- W = 16
  logic [15:0] a16, b16;  logic c16;
  logic [15:0] s16_r, s16_c, s16_k;  logic co16_r, co16_c, co16_k;
  rca #(.W(16)) r16 (.a(a16), .b(b16), .cin(c16), .s(s16_r), .cout(co16_r));
  cla #(.W(16)) c16u(.a(a16), .b(b16), .cin(c16), .s(s16_c), .cout(co16_c));
  ks  #(.W(16)) k16 (.a(a16), .b(b16), .cin(c16), .s(s16_k), .cout(co16_k));

  // ---------------------------------------------------------------- W = 32
  logic [31:0] a32, b32;  logic c32;
  logic [31:0] s32_r, s32_c, s32_k;  logic co32_r, co32_c, co32_k;
  rca #(.W(32)) r32 (.a(a32), .b(b32), .cin(c32), .s(s32_r), .cout(co32_r));
  cla #(.W(32)) c32u(.a(a32), .b(b32), .cin(c32), .s(s32_c), .cout(co32_c));
  ks  #(.W(32)) k32 (.a(a32), .b(b32), .cin(c32), .s(s32_k), .cout(co32_k));

  task automatic check16;
    logic [16:0] e;
    #1 e = {1'b0, a16} + {1'b0, b16} + 17'(c16);
    report("rca16", 33'({co16_r, s16_r}), 33'(e), 32'(a16), 32'(b16), c16);
    report("cla16", 33'({co16_c, s16_c}), 33'(e), 32'(a16), 32'(b16), c16);
    report("ks16",  33'({co16_k, s16_k}), 33'(e), 32'(a16), 32'(b16), c16);
  endtask
  task automatic check32;
    logic [32:0] e;
    #1 e = {1'b0, a32} + {1'b0, b32} + 33'(c32);
    report("rca32", {co32_r, s32_r}, e, a32, b32, c32);
    report("cla32", {co32_c, s32_c}, e, a32, b32, c32);
    report("ks32",  {co32_k, s32_k}, e, a32, b32, c32);
  endtask

  int n_rand = 200000;
  initial begin
    void'($value$plusargs("N=%d", n_rand));
    // exhaustive 8-bit
    for (int i = 0; i < 256; i++)
      for (int j = 0; j < 256; j++)
        for (int k = 0; k < 2; k++) begin
          logic [8:0] e;
          a8 = 8'(i); b8 = 8'(j); c8 = 1'(k);
          #1 e = 9'(i) + 9'(j) + 9'(k);
          report("rca8", 33'({co8_r, s8_r}), 33'(e), 32'(i), 32'(j), c8);
          report("cla8", 33'({co8_c, s8_c}), 33'(e), 32'(i), 32'(j), c8);
          report("ks8",  33'({co8_k, s8_k}), 33'(e), 32'(i), 32'(j), c8);
        end

    // corners: the longest carry chain is all-propagate (a ^ b = all ones) with cin = 1
    {a16, b16, c16} = {16'hFFFF, 16'h0000, 1'b1}; check16;
    {a16, b16, c16} = {16'h5555, 16'hAAAA, 1'b1}; check16;
    {a16, b16, c16} = {16'hFFFF, 16'hFFFF, 1'b1}; check16;
    {a16, b16, c16} = {16'h8000, 16'h8000, 1'b0}; check16;
    {a32, b32, c32} = {32'hFFFF_FFFF, 32'h0, 1'b1};          check32;
    {a32, b32, c32} = {32'h5555_5555, 32'hAAAA_AAAA, 1'b1}; check32;
    {a32, b32, c32} = {32'h7FFF_FFFF, 32'h0000_0001, 1'b0}; check32;

    repeat (n_rand) begin
      a16 = 16'($urandom); b16 = 16'($urandom); c16 = 1'($urandom); check16;
      a32 = $urandom;      b32 = $urandom;      c32 = 1'($urandom); check32;
    end

    if (errors == 0) $display("PASS: adders, %0d checks (rca, cla, ks at 8, 16, 32 bits), 0 errors", checks);
    else             $display("FAIL: adders, %0d errors in %0d checks", errors, checks);
    $finish;
  end
endmodule
