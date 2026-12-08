// F03 lab: a small data-acquisition design with two unrelated clocks.
//   adc_clk  10 MHz, made by the ADC, which sends a sample with each rising edge
//   clk48    48 MHz, made by the FPGA's PLL from the board's 12 MHz oscillator
module top #(parameter int MODE = 0, parameter bit NEG = 0) (
  input  logic       clk12,
  input  logic       adc_clk,
  input  logic [7:0] adc_d,
  input  logic [1:0] range_sw,         // switches: choose the alarm level
  output logic       dac_clk,          // clk48, for the chip that takes the result
  output logic [7:0] dac_d,
  output logic       alarm
);
  logic clk48;
`ifdef SIM
  assign clk48 = clk12;                // the testbench drives 48 MHz straight in
  assign dac_clk = clk48;
`else
  SB_PLL40_PAD #(                      // 12 MHz * 64 / 16 = 48 MHz (from: icepll -i 12 -o 48)
    .FEEDBACK_PATH("SIMPLE"), .DIVR(4'd0), .DIVF(7'd63), .DIVQ(3'd4), .FILTER_RANGE(3'b001)
  ) pll (.PACKAGEPIN(clk12), .PLLOUTGLOBAL(clk48), .RESETB(1'b1), .BYPASS(1'b0));
  SB_IO #(.PIN_TYPE(6'b010000)) fwd (  // a double-data-rate output sends the clock out: 1, then 0
    .PACKAGE_PIN(dac_clk), .OUTPUT_CLK(clk48), .CLOCK_ENABLE(1'b1), .D_OUT_0(1'b1), .D_OUT_1(1'b0));
`endif

  logic [7:0]  x;
  logic        x_new;
  logic [18:0] acc;
  cdc_sample #(.NEG(NEG)) u_cdc (.adc_clk, .adc_d, .clk48, .x, .x_new);
  energy #(.MODE(MODE))   u_en  (.clk(clk48), .x, .x_new, .acc);

  (* ASYNC_REG = "TRUE" *) logic [1:0] sw1, sw2;       // switches: slow, and unrelated to any clock
  logic [1:0] range;
  always_ff @(posedge clk48) begin
    sw1 <= range_sw; sw2 <= sw1; range <= sw2;
    dac_d <= acc[18:11];
    alarm <= acc >= (19'd2048 << {range, 1'b0});       // 2048, 8192, 32768 or 131072
  end
endmodule
