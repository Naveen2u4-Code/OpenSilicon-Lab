// D03 lab: self-checking testbench for updown_counter.
// Directed tests (reset, wrap both ways, load, enable) followed by 2000 cycles
// of random stimulus checked against a cycle-accurate model.
`timescale 1ns/1ps

module tb_counter;
  localparam W = 4;
  reg          clk = 0, rst_n = 0, en = 0, up = 1, load = 0;
  reg  [W-1:0] d = 0;
  wire [W-1:0] q;
  wire         tc;

  updown_counter #(.WIDTH(W)) dut (.clk(clk), .rst_n(rst_n), .en(en), .up(up),
                                   .load(load), .d(d), .q(q), .tc(tc));

  always #5 clk = ~clk;                       // 100 MHz

  // ---------------- model ----------------
  reg [W-1:0] mq = 0;
  always @(posedge clk or negedge rst_n)
    if (!rst_n)    mq <= 0;
    else if (load) mq <= d;
    else if (en)   mq <= up ? mq + 1'b1 : mq - 1'b1;

  integer errors = 0, checks = 0;
  // compare on the falling edge, half a period after the outputs changed
  always @(negedge clk) begin
    checks = checks + 1;
    if (q !== mq || tc !== (up ? &mq : ~|mq)) begin
      errors = errors + 1;
      if (errors <= 10)
        $display("FAIL t=%0t en=%b up=%b load=%b d=%0d : q=%0d tc=%b, expected q=%0d", $time, en, up, load, d, q, tc, mq);
    end
  end

  // drive inputs just after a rising edge, like a real synchronous source
  task cycles(input integer nc);
    repeat (nc) @(posedge clk) #1;
  endtask

  integer i;
  initial begin
    $dumpfile("counter.vcd");
    $dumpvars(0, tb_counter);

    cycles(2); rst_n = 1;
    // count up through the wrap 15 -> 0
    en = 1; up = 1;          cycles(20);
    // count down through the wrap 0 -> 15
    up = 0;                  cycles(20);
    // hold
    en = 0;                  cycles(4);
    // load 9, then count up
    load = 1; d = 9;         cycles(1);
    load = 0; en = 1; up = 1; cycles(3);
    // async reset in the middle of a cycle
    #3 rst_n = 0; #4 rst_n = 1; cycles(2);

    // random phase
    for (i = 0; i < 2000; i = i + 1) begin
      en   = $random;
      up   = $random;
      load = ($random % 16) == 0;
      d    = $random;
      cycles(1);
    end

    if (errors == 0) $display("PASS: updown_counter, %0d checks, 0 errors", checks);
    else             $display("FAIL: updown_counter, %0d errors in %0d checks", errors, checks);
    $finish;
  end
endmodule
