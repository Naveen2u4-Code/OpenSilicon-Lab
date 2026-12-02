// D09 lab: the whole SoC (boot-ROM sequencer + APB peripherals) and the iCEBreaker top level.
`default_nettype none

module soc #(
  parameter ROMFILE = "build/boot.hex",
  parameter logic [15:0] BAUD_RESET = 16'd10066
) (
  input  logic       clk,
  input  logic       rst_n,
  output logic       uart_tx,
  input  logic       uart_rx,
  output logic       spi_sck,
  output logic       spi_mosi,
  input  logic       spi_miso,
  output logic       spi_cs_n,
  output logic [7:0] gpio_out,
  input  logic [7:0] gpio_in,
  output logic [2:0] irq,
  output logic       halted,
  output logic       err
);
  logic        psel, penable, pwrite, pready, pslverr;
  logic [15:0] paddr;
  logic [31:0] pwdata, prdata;

  seq_master #(.ROMFILE(ROMFILE)) u_master (
    .clk(clk), .rst_n(rst_n), .psel(psel), .penable(penable), .pwrite(pwrite), .paddr(paddr),
    .pwdata(pwdata), .prdata(prdata), .pready(pready), .pslverr(pslverr), .halted(halted), .err(err));

  apb_soc #(.BAUD_RESET(BAUD_RESET)) u_periph (
    .pclk(clk), .presetn(rst_n), .psel(psel), .penable(penable), .pwrite(pwrite), .paddr(paddr),
    .pwdata(pwdata), .prdata(prdata), .pready(pready), .pslverr(pslverr),
    .uart_tx(uart_tx), .uart_rx(uart_rx), .spi_sck(spi_sck), .spi_mosi(spi_mosi), .spi_miso(spi_miso),
    .spi_cs_n(spi_cs_n), .gpio_out(gpio_out), .gpio_in(gpio_in), .irq(irq));
endmodule

// iCEBreaker (iCE40UP5K-SG48) top level; pins in constraints/icebreaker.pcf.
// The SPI master drives the board's configuration flash, which the FPGA may use freely once
// it has loaded its bitstream; the program reads the flash's JEDEC ID.
module top (
  input  logic clk,          // 12 MHz
  input  logic btn_n,        // user button, active low: reset
  output logic tx,           // to the FTDI chip (second USB serial port)
  input  logic rx,
  output logic flash_sck,
  output logic flash_ssb,
  output logic flash_io0,    // MOSI
  input  logic flash_io1,    // MISO
  input  logic btn1,         // break-off board button 1 (GPIO_IN[0])
  output logic ledg_n,       // green: GPIO_OUT[0], toggled by the timer loop
  output logic ledr_n        // red: a bus error (PSLVERR) happened
);
  // reset: asynchronous assert from the button, synchronous release (D04)
  logic [1:0] rsync;
  always_ff @(posedge clk or negedge btn_n)
    if (!btn_n) rsync <= 2'b00; else rsync <= {rsync[0], 1'b1};

  logic [7:0] gout;
  logic       err, halted;
  logic [2:0] irq;
  soc #(.ROMFILE("build/boot.hex")) u_soc (
    .clk(clk), .rst_n(rsync[1]), .uart_tx(tx), .uart_rx(rx),
    .spi_sck(flash_sck), .spi_mosi(flash_io0), .spi_miso(flash_io1), .spi_cs_n(flash_ssb),
    .gpio_out(gout), .gpio_in({7'h0, ~btn1}), .irq(irq), .halted(halted), .err(err));
  assign ledg_n = ~gout[0];
  assign ledr_n = ~err;
endmodule
`default_nettype wire
