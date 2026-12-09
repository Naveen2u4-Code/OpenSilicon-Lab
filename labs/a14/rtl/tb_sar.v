// Converts a voltage in the middle of every code and checks the result and the number of clocks.
`timescale 1ns/1ps
module tb;
  reg clk = 0, rst_n = 0, start = 0;
  wire [7:0] dac, result;
  wire busy, done;
  real vin = 0;
  wire comp = vin >= dac / 256.0;   // ideal comparator and DAC, VREF = 1
  integer i, n, errors = 0;

  sar_logic dut (.clk(clk), .rst_n(rst_n), .start(start), .comp(comp),
                 .dac(dac), .result(result), .busy(busy), .done(done));
  always #5 clk = ~clk;

  initial begin
    repeat (2) @(negedge clk);
    rst_n = 1;
    for (i = 0; i < 256; i = i + 1) begin
      vin = (i + 0.5) / 256.0;
      @(negedge clk) start = 1;
      @(negedge clk) start = 0;
      n = 0;
      while (!done && n < 20) begin @(negedge clk); n = n + 1; end
      if (result !== i || n !== 8) begin
        errors = errors + 1;
        $display("code %0d: got %0d after %0d clocks", i, result, n);
      end
    end
    $display("RESULT rtl_good %0d", 256 - errors);
    $finish;
  end
endmodule
