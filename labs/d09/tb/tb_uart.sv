// D09 lab: self-checking testbench for apb_uart.
//   1. loopback: every byte value 0..255 out of TX and back in through RX
//   2. baud-rate tolerance: the testbench sends to RX with its bit time off by -6 % .. +6 %
//   3. a framing error, an overrun and a glitch on the idle line
//   4. the receive interrupt
`timescale 1ns/1ps
`default_nettype none

module tb_uart;
  localparam real TCLK = 10.0;               // 100 MHz
  localparam int  INC  = 16384;              // tick16 every 4 clocks: 1 bit = 64 clocks = 640 ns
  localparam real TBIT = 64 * TCLK;

  logic clk = 0, rst_n = 0;
  always #(TCLK / 2) clk = ~clk;
  logic psel = 0, penable = 0, pwrite = 0, pready, pslverr, irq, tx, rx, loop = 1, rx_drv = 1;
  logic [11:0] paddr = 0;
  logic [31:0] pwdata = 0, prdata, d;
  int errors = 0;

  assign rx = loop ? tx : rx_drv;
  apb_uart #(.BAUD_RESET(16'(INC))) dut (.pclk(clk), .presetn(rst_n), .psel(psel), .penable(penable),
    .pwrite(pwrite), .paddr(paddr), .pwdata(pwdata), .prdata(prdata), .pready(pready), .pslverr(pslverr),
    .tx(tx), .rx(rx), .irq(irq));

  `include "apb_bfm.svh"

  // drive one 8N1 frame onto RX with a given bit time (and stop-bit value)
  task automatic send(input logic [7:0] b, input real tbit, input logic stopbit);
    rx_drv = 0; #(tbit);
    for (int i = 0; i < 8; i++) begin rx_drv = b[i]; #(tbit); end
    rx_drv = stopbit; #(tbit);
    rx_drv = 1;
  endtask

  task automatic wait_rx(output logic ok);
    ok = 0;
    for (int t = 0; t < 400 && !ok; t++) begin apb_read(12'h004, d); if (d[1]) ok = 1; end
  endtask

  initial begin
    logic ok;
    logic [7:0] b;
    int good, total;
    real e;
    if ($test$plusargs("vcd")) begin $dumpfile("tb_uart.vcd"); $dumpvars(0, tb_uart); end
    #(5 * TCLK) rst_n = 1;

    // ---- 1. loopback, all 256 byte values
    for (int v = 0; v < 256; v++) begin
      do apb_read(12'h004, d); while (d[0]);            // wait until TX is idle: writes while busy are ignored
      apb_write(12'h000, v);
      wait_rx(ok);
      apb_read(12'h000, d);
      if (!ok) begin errors++; if (errors <= 5) $display("  FAIL loopback %02h: nothing received", v); end
      else expect_eq("loopback byte", d[7:0], v[7:0]);
    end
    $display("loopback: 256 bytes sent and received, %0d errors", errors);

    // ---- 2. baud-rate tolerance (RX driven by the testbench)
    loop = 0;
    $display("baud error   bytes correct");
    for (int k = -6; k <= 6; k += 1) begin
      e = k / 100.0; good = 0; total = 32;
      for (int n = 0; n < total; n++) begin
        b = $urandom;
        fork send(b, TBIT * (1.0 + e), 1'b1); join_none
        wait_rx(ok);
        apb_read(12'h000, d);
        if (ok && d[7:0] == b) good++;
        apb_write(12'h004, 32'hC);                       // clear sticky error bits
        #(3 * TBIT);
      end
      $display("  %s%0d %%       %2d / %0d%s", (k < 0) ? "-" : "+", (k < 0) ? -k : k, good, total, (k >= -3 && k <= 3) ? "   (must be 32)" : "");
      if (k >= -3 && k <= 3 && good != total) begin errors++; $display("  FAIL: errors at %0d %% baud error", k); end
    end

    // ---- 3a. framing error: stop bit 0
    send(8'h55, TBIT, 1'b0); #(2 * TBIT);
    apb_read(12'h004, d); expect_eq("frame_err set", d[3], 1'b1); expect_eq("no rx_valid on frame error", d[1], 1'b0);
    apb_write(12'h004, 32'h8); apb_read(12'h004, d); expect_eq("frame_err cleared by W1C", d[3], 1'b0);
    // ---- 3b. overrun: two bytes without reading DATA
    send(8'h11, TBIT, 1'b1); send(8'h22, TBIT, 1'b1); #(TBIT);
    apb_read(12'h004, d); expect_eq("overrun set", d[2], 1'b1);
    apb_read(12'h000, d); expect_eq("newest byte kept", d[7:0], 8'h22);
    apb_write(12'h004, 32'h4);
    // ---- 3c. a 300 ns glitch on the idle line is not a start bit
    rx_drv = 0; #300; rx_drv = 1; #(12 * TBIT);
    apb_read(12'h004, d); expect_eq("glitch ignored", d[1], 1'b0);
    // ---- 4. receive interrupt
    apb_write(12'h00C, 32'h1); expect_eq("irq low with nothing received", irq, 1'b0);
    send(8'hA5, TBIT, 1'b1); #(TBIT);
    expect_eq("irq on rx_valid", irq, 1'b1);
    apb_read(12'h000, d); @(posedge clk); expect_eq("irq cleared by reading DATA", irq, 1'b0);
    // ---- unmapped register
    apb_read(12'h010, d); // PSLVERR is checked by watching the bus below

    if (errors == 0) $display("PASS tb_uart");
    else             $display("FAIL tb_uart: %0d errors", errors);
    $finish;
  end

  // PSLVERR must appear for the unmapped offset 0x10 and nowhere else
  always @(posedge clk) if (psel && penable && pready && (pslverr !== (paddr == 12'h010))) begin
    errors++; $display("  FAIL PSLVERR=%b at offset %h", pslverr, paddr);
  end
endmodule
`default_nettype wire
