// F01 lab: wrapper that runs the same design on a Digilent Arty A7 (Xilinx Artix-7) in Vivado.
// The Arty has a 100 MHz clock and active-HIGH buttons and LEDs, so this wrapper inverts
// them and sets CLK_HZ. Everything else is the same RTL as on the iCE40.
`default_nettype none

module arty_top (
  input  logic CLK100MHZ,
  input  logic btn0,              // active high on the Arty
  output logic uart_rxd_out,      // FPGA TX -> the PC's RX (named from the PC's side)
  output logic led0, led1
);
  logic ledg_n, ledr_n;
  top #(.CLK_HZ(100_000_000), .PERIOD(100_000_000), .BLINK_BIT(25)) u_top (
    .clk(CLK100MHZ), .btn_n(~btn0), .tx(uart_rxd_out), .ledg_n(ledg_n), .ledr_n(ledr_n));
  assign led0 = ~ledg_n;
  assign led1 = ~ledr_n;
endmodule

`default_nettype wire
