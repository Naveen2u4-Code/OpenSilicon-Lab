// D00 lab: self-checking testbench for counter. The same file checks the RTL and the
// gate-level netlist that Yosys produces.
`timescale 1ns/1ps
module tb_counter;
  reg        clk = 0, rst_n = 0, en = 0;
  wire [3:0] q;
  wire       tc;

  counter dut (.clk(clk), .rst_n(rst_n), .en(en), .q(q), .tc(tc));

  always #5 clk = ~clk;            // 100 MHz

  reg [3:0] model = 0;             // what q should be
  integer   errors = 0, checks = 0, i;

  always @(posedge clk or negedge rst_n)
    if (!rst_n)  model <= 0;
    else if (en) model <= model + 1;

  always @(negedge clk) begin       // check half a cycle after each edge
    checks = checks + 1;
    if (q !== model || tc !== (en & (&model))) begin
      errors = errors + 1;
      if (errors <= 5) $display("FAIL t=%0t q=%h expected %h tc=%b", $time, q, model, tc);
    end
  end

  initial begin
    $dumpfile("counter.vcd");
    $dumpvars(0, tb_counter);
    #12 rst_n = 1;
    #10 en = 1;
    for (i = 0; i < 40; i = i + 1) begin
      @(negedge clk);
      en = (i % 7 != 3);            // pause the count now and then
    end
    rst_n = 0; #7 rst_n = 1;        // asynchronous reset in the middle of a cycle
    repeat (5) @(negedge clk);
    if (errors == 0) $display("PASS: counter, %0d checks, 0 errors", checks);
    else             $display("FAIL: counter, %0d errors in %0d checks", errors, checks);
    $finish;
  end
endmodule
