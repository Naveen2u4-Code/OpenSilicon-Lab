// D12 lab: the design under test. One UART: a transmitter, a receiver and a baud generator
// behind two interfaces.
//
//   host side   tx_start + tx_data start a byte (ignored while tx_busy);
//               rx_valid pulses with rx_data for a good byte, rx_ferr for a bad stop bit
//   line side   txd and rxd, idle high, 8N1, 32 clocks per bit (INC = 32768: a tick every 2 clocks)
//
//   BUG_5  a byte received while the transmitter is busy has bit 0 inverted
`default_nettype none
module uart_dut (
  input  wire        clk, rst_n,
  input  wire        tx_start,
  input  wire  [7:0] tx_data,
  output wire        tx_busy,
  output wire  [7:0] rx_data,
  output wire        rx_valid, rx_ferr,
  output wire        txd,
  input  wire        rxd
);
  wire tick16;
  wire [7:0] rx_raw;
  baud_gen u_baud (.clk, .rst_n, .inc(16'd32768), .tick16);
  uart_tx  u_tx   (.clk, .rst_n, .tick16, .start(tx_start), .data(tx_data), .tx(txd), .busy(tx_busy));
  uart_rx  u_rx   (.clk, .rst_n, .tick16, .rx(rxd), .data(rx_raw), .valid(rx_valid), .ferr(rx_ferr));
`ifdef BUG_5
  assign rx_data = rx_raw ^ {7'd0, tx_busy};
`else
  assign rx_data = rx_raw;
`endif
endmodule
`default_nettype wire
