// D05 lab: is the retimed circuit the same circuit?
// retime_demo (the RTL) and retime_demo_rt (the netlist Yosys wrote after
// "abc -dff", with its flops moved into the logic) get the same random inputs.
// After the 3-cycle latency their outputs must match on every clock.
`timescale 1ns/1ps

module tb_retime;
  logic clk = 0;
  logic signed [15:0] a = 0, b = 0;
  logic signed [31:0] c = 0;
  logic signed [31:0] y_rtl, y_rt;
  always #5 clk = ~clk;

  retime_demo    u_rtl (.clk, .a, .b, .c, .y(y_rtl));
  retime_demo_rt u_rt  (.clk, .a, .b, .c, .y(y_rt));

  int errors = 0, checks = 0, cyc = 0;
  always @(negedge clk) begin
    cyc++;
    if (cyc > 4) begin                     // both pipelines full
      checks++;
      if (y_rt !== y_rtl) begin
        errors++;
        if (errors <= 10) $display("FAIL cycle %0d: rtl=%0d retimed=%0d", cyc, y_rtl, y_rt);
      end
    end
  end

  initial begin
    repeat (20000) begin
      @(posedge clk) #1;
      a = 16'($urandom); b = 16'($urandom); c = $urandom;
    end
    if (errors == 0) $display("PASS: retime, %0d checks, retimed netlist matches the RTL", checks);
    else             $display("FAIL: retime, %0d errors in %0d checks", errors, checks);
    $finish;
  end
endmodule
