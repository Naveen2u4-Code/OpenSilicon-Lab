// D09 lab: the peripheral subsystem. One APB slave port in, three peripherals out.
//
//   memory map (APB address, 16 bits)
//   0x0000 - 0x0FFF   UART
//   0x1000 - 0x1FFF   SPI master
//   0x2000 - 0x2FFF   GPIO, timer, interrupt status
//   0x3000 - 0xFFFF   unmapped: the default slave answers with PSLVERR
//
// The decoder turns PSEL into one select per peripheral from PADDR[15:12] and returns the
// selected slave's PRDATA/PREADY/PSLVERR (D08: two-level decoding, default slave).
`default_nettype none

module apb_soc #(
  parameter logic [15:0] BAUD_RESET = 16'd10066
) (
  input  logic        pclk,
  input  logic        presetn,
  // APB slave port (from the bus master)
  input  logic        psel,
  input  logic        penable,
  input  logic        pwrite,
  input  logic [15:0] paddr,
  input  logic [31:0] pwdata,
  output logic [31:0] prdata,
  output logic        pready,
  output logic        pslverr,
  // pins
  output logic        uart_tx,
  input  logic        uart_rx,
  output logic        spi_sck,
  output logic        spi_mosi,
  input  logic        spi_miso,
  output logic        spi_cs_n,
  output logic [7:0]  gpio_out,
  input  logic [7:0]  gpio_in,
  output logic [2:0]  irq          // {gpio/timer, spi (none), uart}
);
  wire [3:0] page = paddr[15:12];
  wire sel_u = psel && page == 4'h0;
  wire sel_s = psel && page == 4'h1;
  wire sel_g = psel && page == 4'h2;
  wire sel_d = psel && page > 4'h2;

  logic [31:0] rd_u, rd_s, rd_g;
  logic        rdy_u, rdy_s, rdy_g, err_u, err_s, err_g;

  apb_uart #(.BAUD_RESET(BAUD_RESET)) u_uart (
    .pclk(pclk), .presetn(presetn), .psel(sel_u), .penable(penable), .pwrite(pwrite), .paddr(paddr[11:0]), .pwdata(pwdata),
    .prdata(rd_u), .pready(rdy_u), .pslverr(err_u), .tx(uart_tx), .rx(uart_rx), .irq(irq[0]));

  apb_spi u_spi (
    .pclk(pclk), .presetn(presetn), .psel(sel_s), .penable(penable), .pwrite(pwrite), .paddr(paddr[11:0]), .pwdata(pwdata),
    .prdata(rd_s), .pready(rdy_s), .pslverr(err_s), .sck(spi_sck), .mosi(spi_mosi), .miso(spi_miso), .cs_n(spi_cs_n));
  assign irq[1] = 1'b0;

  apb_gpio_timer u_gpio (
    .pclk(pclk), .presetn(presetn), .psel(sel_g), .penable(penable), .pwrite(pwrite), .paddr(paddr[11:0]), .pwdata(pwdata),
    .prdata(rd_g), .pready(rdy_g), .pslverr(err_g), .gpio_out(gpio_out), .gpio_in(gpio_in), .irq(irq[2]));

  always_comb begin
    prdata = 32'h0; pready = 1'b1; pslverr = 1'b0;
    if (sel_u)      begin prdata = rd_u; pready = rdy_u; pslverr = err_u; end
    else if (sel_s) begin prdata = rd_s; pready = rdy_s; pslverr = err_s; end
    else if (sel_g) begin prdata = rd_g; pready = rdy_g; pslverr = err_g; end
    else if (sel_d) pslverr = penable;          // default slave: error in the ACCESS cycle
  end
endmodule
`default_nettype wire
