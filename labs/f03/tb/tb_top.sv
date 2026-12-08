// F03 lab: top.sv against a model. The ADC clock is not related to clk48, and its data comes late, as a real chip's does.
`timescale 1ns/1ps
module tb_top;
  parameter int MODE = 0;
  parameter bit NEG = 0;
  logic clk = 0, adc_clk = 0;
  logic [7:0] adc_d = 8'd128;
  logic [1:0] range_sw = 2'd2;
  logic dac_clk, alarm;
  logic [7:0] dac_d;
  always #10.4167 clk = ~clk;
  always #50.0    adc_clk = ~adc_clk;

  top #(.MODE(MODE), .NEG(NEG)) dut (.clk12(clk), .adc_clk, .adc_d, .range_sw, .dac_clk, .dac_d, .alarm);

  // model: the samples in order; acc must follow them, one update for each
  int q[$], acc = 0, n = 0, bad = 0, v;
  always @(adc_clk) if (adc_clk == !NEG) q.push_back(int'(adc_d));     // what the design captures
  always @(posedge adc_clk) begin
    adc_d <= #8 (n < 400) ? 8'(128 + $signed(8'($urandom_range(0, 20))) - 10) : 8'($urandom);   // quiet, then loud
  end
  logic [18:0] last = 0;
  logic en_d = 0;
  wire  upd = dut.u_en.en;
  always @(posedge clk) begin
    #1;
    if (en_d) begin
      v = q.pop_front();
      acc = acc - (acc >> 4) + (v - 128) * (v - 128);
      n++;
      if (dut.acc !== 19'(acc)) begin bad++; if (bad < 4) $display("sample %0d: acc = %0d, expected %0d", n, dut.acc, acc); end
      if (n == 400) begin $display("quiet: acc = %0d, alarm = %b", dut.acc, alarm); if (alarm) bad++; end
      if (n == 800) begin
        $display("loud:  acc = %0d, alarm = %b", dut.acc, alarm); if (!alarm) bad++;
        if (bad == 0) $display("PASS: MODE %0d, %0d samples", MODE, n); else $display("FAIL: %0d errors", bad);
        $finish;
      end
    end
  end
  always @(negedge clk) en_d <= upd;
  initial begin $dumpfile("tb_top.vcd"); $dumpvars(0, tb_top); end
  initial begin #200000 $display("FAIL: no end"); $finish; end
endmodule
