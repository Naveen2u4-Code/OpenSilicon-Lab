// Feeds the filter (1) all ones, (2) a first-order modulator's bits for u = 0.3, long enough for i3 to wrap round.
`timescale 1ns/1ps
module tb;
  reg clk = 0, rst_n = 0;
  integer acc = 0, n, words, sum;
  reg dc = 1;
  wire bit_in = dc ? 1'b1 : (acc >= 0);
  wire signed [19:0] out;
  wire valid;
  cic3 #(.R(64)) dut (.clk(clk), .rst_n(rst_n), .bit_in(bit_in), .out(out), .valid(valid));
  always #5 clk = ~clk;
  // first-order modulator in integers: 1.0 = 1000
  always @(posedge clk) if (rst_n && !dc) acc <= acc + 300 - (acc >= 0 ? 1000 : -1000);

  initial begin
    repeat (2) @(negedge clk);
    rst_n = 1;
    repeat (64 * 100) @(negedge clk);
    $display("RESULT cic_dc %0d", out);
    dc = 0; words = 0; sum = 0;
    for (n = 0; n < 64 * 210; n = n + 1) begin
      @(negedge clk);
      if (valid) begin words = words + 1; if (words > 10) sum = sum + out; end
    end
    $display("RESULT cic_mean %0f", sum / 200.0 / 262144.0);
    $finish;
  end
endmodule
