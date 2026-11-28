// D03 lab: self-checking testbench for shift_reg.
// 1) serial-in / parallel-out: shift the byte 8'hB5 in, MSB first, and read it
// 2) parallel-in / serial-out: load 8'h3C and shift it out LSB first
// 3) 2000 random cycles checked against a one-line model
`timescale 1ns/1ps

module tb_shift_reg;
  localparam W = 8;
  reg          clk = 0, rst_n = 0, sin_r = 0, sin_l = 0;
  reg  [1:0]   mode = 0;
  reg  [W-1:0] d = 0;
  wire [W-1:0] q;

  shift_reg #(.WIDTH(W)) dut (.clk(clk), .rst_n(rst_n), .mode(mode),
                              .sin_r(sin_r), .sin_l(sin_l), .d(d), .q(q));

  always #5 clk = ~clk;

  // ---------------- model ----------------
  reg [W-1:0] mq = 0;
  always @(posedge clk or negedge rst_n)
    if (!rst_n) mq <= 0;
    else case (mode)
      2'b00: mq <= mq;
      2'b01: mq <= {sin_r, mq[W-1:1]};
      2'b10: mq <= {mq[W-2:0], sin_l};
      2'b11: mq <= d;
    endcase

  integer errors = 0, checks = 0;
  always @(negedge clk) begin
    checks = checks + 1;
    if (q !== mq) begin
      errors = errors + 1;
      if (errors <= 10) $display("FAIL t=%0t mode=%b : q=%b expected %b", $time, mode, q, mq);
    end
  end

  task cycles(input integer nc);
    repeat (nc) @(posedge clk) #1;
  endtask

  integer i;
  reg [W-1:0] word, got;
  initial begin
    $dumpfile("shift_reg.vcd");
    $dumpvars(0, tb_shift_reg);
    cycles(2); rst_n = 1;

    // 1) serial in, shift left, MSB first
    word = 8'hB5; mode = 2'b10;
    for (i = W - 1; i >= 0; i = i - 1) begin sin_l = word[i]; cycles(1); end
    mode = 2'b00; cycles(1);
    if (q !== word) begin errors = errors + 1; $display("FAIL SIPO: got %h expected %h", q, word); end
    else $display("SIPO : shifted in %h, read %h", word, q);

    // 2) parallel load, then shift right and collect q[0]
    d = 8'h3C; mode = 2'b11; cycles(1);
    mode = 2'b01; sin_r = 0; got = 0;
    for (i = 0; i < W; i = i + 1) begin got[i] = q[0]; cycles(1); end
    if (got !== 8'h3C) begin errors = errors + 1; $display("FAIL PISO: got %h expected 3c", got); end
    else $display("PISO : loaded 3c, shifted out %h", got);

    // 3) random
    for (i = 0; i < 2000; i = i + 1) begin
      mode = $random; sin_r = $random; sin_l = $random; d = $random;
      cycles(1);
    end

    if (errors == 0) $display("PASS: shift_reg, %0d checks, 0 errors", checks);
    else             $display("FAIL: shift_reg, %0d errors in %0d checks", errors, checks);
    $finish;
  end
endmodule
