// F03 lab: top.sv for a Xilinx 7-series FPGA with a 100 MHz oscillator. The PLL and the clock output are Xilinx's.
module xilinx_top #(parameter int MODE = 2, parameter bit NEG = 1) (
  input  logic       clk100, adc_clk,
  input  logic [7:0] adc_d,
  input  logic [1:0] range_sw,
  output logic       dac_clk,
  output logic [7:0] dac_d,
  output logic       alarm
);
  logic raw48, clk48, fb, adc_g;
  MMCME2_BASE #(                                   // 100 MHz * 9.6 / 20 = 48 MHz
    .CLKIN1_PERIOD(10.0), .CLKFBOUT_MULT_F(9.6), .CLKOUT0_DIVIDE_F(20.0)
  ) mmcm (.CLKIN1(clk100), .CLKFBIN(fb), .CLKFBOUT(fb), .CLKOUT0(raw48), .PWRDWN(1'b0), .RST(1'b0));
  BUFG b48  (.I(raw48),   .O(clk48));
  BUFG badc (.I(adc_clk), .O(adc_g));
  ODDR fwd (.Q(dac_clk), .C(clk48), .CE(1'b1), .D1(1'b1), .D2(1'b0), .R(1'b0), .S(1'b0));

  logic [7:0]  x;
  logic        x_new;
  logic [18:0] acc;
  cdc_sample #(.NEG(NEG)) u_cdc (.adc_clk(adc_g), .adc_d, .clk48, .x, .x_new);
  energy #(.MODE(MODE))   u_en  (.clk(clk48), .x, .x_new, .acc);

  (* ASYNC_REG = "TRUE" *) logic [1:0] sw1, sw2;
  logic [1:0] range;
  always_ff @(posedge clk48) begin
    sw1 <= range_sw; sw2 <= sw1; range <= sw2;
    dac_d <= acc[18:11];
    alarm <= acc >= (19'd2048 << {range, 1'b0});
  end
endmodule
