// F04 lab, bring-up stage 1: the smallest design that proves the board is alive.
//
// Load this before anything else. If the green LED blinks once a second, the FPGA was
// configured, the oscillator runs, and the clock reaches the logic. Measure tp with an
// oscilloscope: 1.000 kHz means the oscillator really is 12 MHz. The red LED follows the
// button, which checks an input pin with no logic in between.
// There is no reset at all: the flip-flops start at 0 after configuration.
`default_nettype none

module blink (
  input  logic clk,
  input  logic btn_n,
  output logic ledg_n, ledr_n, tp
);
  logic [12:0] a = '0;          // 0 .. 5999
  logic [9:0]  b = '0;          // 0 .. 999
  logic        t = 1'b0, led = 1'b0;
  always_ff @(posedge clk)
    if (a == 13'd5999) begin
      a <= '0;
      t <= ~t;                                       // 12 MHz / 12000 = 1 kHz
      if (b == 10'd999) begin b <= '0; led <= ~led; end  // 1 kHz / 2000 = 0.5 s on, 0.5 s off
      else b <= b + 1'b1;
    end else a <= a + 1'b1;
  assign tp     = t;
  assign ledg_n = ~led;
  assign ledr_n = btn_n;
endmodule

`default_nettype wire
