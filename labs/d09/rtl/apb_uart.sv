// D09 lab: APB UART (8N1, 16x oversampling, fractional baud generator).
//
//   offset  name    access  bits
//   0x00    DATA    W       write: send a byte (ignored while TX is busy; poll STATUS.tx_busy)
//                   R       read : the last received byte; reading clears STATUS.rx_valid
//   0x04    STATUS  R/W1C   [0] tx_busy  [1] rx_valid  [2] overrun (sticky)  [3] frame_err (sticky)
//                           write 1 to bit 2 or 3 to clear it
//   0x08    BAUD    RW      [15:0] phase increment INC: tick16 = f_clk * INC / 65536
//   0x0C    IE      RW      [0] interrupt when rx_valid   [1] interrupt when TX is idle
//   other   -       -       PSLVERR
// No wait states: PREADY is 1 in every ACCESS cycle.
`default_nettype none

module apb_uart #(
  parameter logic [15:0] BAUD_RESET = 16'd10066      // 115200 baud from 12 MHz
) (
  input  logic        pclk,
  input  logic        presetn,
  input  logic        psel,
  input  logic        penable,
  input  logic        pwrite,
  input  logic [11:0] paddr,
  input  logic [31:0] pwdata,
  output logic [31:0] prdata,
  output logic        pready,
  output logic        pslverr,
  output logic        tx,
  input  logic        rx,
  output logic        irq
);
  logic [15:0] inc;
  logic [1:0]  ie;
  logic        tick16, tx_busy, rx_v, rx_valid, overrun, ferr_p, ferr;
  logic [7:0]  rx_byte, rx_data;

  wire access = psel && penable;
  wire [9:0] idx = paddr[11:2];
  wire bad   = idx > 10'd3;
  assign pready  = 1'b1;
  assign pslverr = access && bad;
  wire wr = access && pwrite && !bad;
  wire rd = access && !pwrite && !bad;

  baud_gen u_baud (.clk(pclk), .rst_n(presetn), .inc(inc), .tick16(tick16));
  uart_tx  u_tx   (.clk(pclk), .rst_n(presetn), .tick16(tick16), .start(wr && idx == 10'd0),
                   .data(pwdata[7:0]), .tx(tx), .busy(tx_busy));
  uart_rx  u_rx   (.clk(pclk), .rst_n(presetn), .tick16(tick16), .rx(rx),
                   .data(rx_byte), .valid(rx_v), .ferr(ferr_p));

  always_ff @(posedge pclk or negedge presetn) begin
    if (!presetn) begin
      inc <= BAUD_RESET; ie <= '0; rx_valid <= 1'b0; overrun <= 1'b0; ferr <= 1'b0; rx_data <= '0;
    end else begin
      if (wr && idx == 10'd2) inc <= pwdata[15:0];
      if (wr && idx == 10'd3) ie  <= pwdata[1:0];
      if (wr && idx == 10'd1) begin
        if (pwdata[2]) overrun <= 1'b0;
        if (pwdata[3]) ferr    <= 1'b0;
      end
      if (rd && idx == 10'd0) rx_valid <= 1'b0;          // read clears
      if (rx_v) begin                                    // a new byte wins over the clear
        if (rx_valid && !(rd && idx == 10'd0)) overrun <= 1'b1;
        rx_data <= rx_byte; rx_valid <= 1'b1;
      end
      if (ferr_p) ferr <= 1'b1;
    end
  end

  always_comb begin
    case (idx)
      10'd0:   prdata = {24'h0, rx_data};
      10'd1:   prdata = {28'h0, ferr, overrun, rx_valid, tx_busy};
      10'd2:   prdata = {16'h0, inc};
      10'd3:   prdata = {30'h0, ie};
      default: prdata = 32'h0;
    endcase
  end

  assign irq = (ie[0] && rx_valid) || (ie[1] && !tx_busy);
endmodule
`default_nettype wire
