// D09 lab: self-checking testbench for apb_spi.
// A behavioural SPI slave (one byte per chip-select frame) runs in the same mode as the master.
// For all four modes and four clock dividers, 16 random bytes are exchanged; both directions are
// checked, and so are the SCK idle level and the SCK period.
`timescale 1ns/1ps
`default_nettype none

module tb_spi;
  localparam real TCLK = 10.0;
  logic clk = 0, rst_n = 0;
  always #(TCLK / 2) clk = ~clk;
  logic psel = 0, penable = 0, pwrite = 0, pready, pslverr, sck, mosi, miso = 0, cs_n;
  logic [11:0] paddr = 0;
  logic [31:0] pwdata = 0, prdata, d;
  int errors = 0;

  apb_spi dut (.pclk(clk), .presetn(rst_n), .psel(psel), .penable(penable), .pwrite(pwrite), .paddr(paddr),
    .pwdata(pwdata), .prdata(prdata), .pready(pready), .pslverr(pslverr), .sck(sck), .mosi(mosi), .miso(miso), .cs_n(cs_n));

  `include "apb_bfm.svh"

  // ---------------- SPI slave model ----------------
  logic cpol = 0, cpha = 0;
  logic [7:0] s_tx, s_sh, s_rx;
  always @(negedge cs_n) begin s_sh = s_tx; if (!cpha) miso = s_sh[7]; end
  always @(sck) if (!cs_n) begin
    if ((sck != cpol) ^ cpha) s_rx = {s_rx[6:0], mosi};                  // sample edge
    else if (cpha) begin miso = s_sh[7]; s_sh = {s_sh[6:0], 1'b0}; end   // CPHA 1: shift on leading
    else begin s_sh = {s_sh[6:0], 1'b0}; miso = s_sh[7]; end             // CPHA 0: shift on trailing
  end

  // SCK period measurement
  realtime last_rise = 0, period = 0;
  always @(posedge sck) begin if (last_rise > 0) period = $realtime - last_rise; last_rise = $realtime; end

  initial begin
    logic [7:0] m;
    int good;
    if ($test$plusargs("vcd")) begin $dumpfile("tb_spi.vcd"); $dumpvars(0, tb_spi); end
    #(5 * TCLK) rst_n = 1;
    $display("mode CPOL CPHA  DIV  SCK period   bytes ok");
    for (int mode = 0; mode < 4; mode++) for (int div = 0; div < 4; div++) begin
      cpol = mode[1]; cpha = mode[0]; good = 0;
      apb_write(12'h008, {16'h0, div[7:0], 6'h0, cpha, cpol});
      @(posedge clk); expect_eq("SCK idles at CPOL", sck, cpol);
      for (int n = 0; n < 16; n++) begin
        m = $urandom; s_tx = $urandom;
        apb_write(12'h00C, 32'h1);                               // CS active
        apb_write(12'h000, {24'h0, m});
        do apb_read(12'h004, d); while (d[0]);
        apb_read(12'h000, d);
        apb_write(12'h00C, 32'h0);
        expect_eq("master received", d[7:0], s_tx);
        expect_eq("slave received", s_rx, m);
        expect_eq("SCK back at CPOL", sck, cpol);
        if (d[7:0] == s_tx && s_rx == m) good++;
      end
      if (period != 2 * (div + 1) * TCLK) begin errors++; $display("  FAIL SCK period %0t, expected %0t", period, 2 * (div + 1) * TCLK); end
      $display("  %0d    %0d    %0d    %0d   %5.0f ns      %0d / 16", mode, cpol, cpha, div, period, good);
      last_rise = 0;
    end
    apb_read(12'h010, d);
    if (errors == 0) $display("PASS tb_spi");
    else             $display("FAIL tb_spi: %0d errors", errors);
    $finish;
  end

  always @(posedge clk) if (psel && penable && pready && (pslverr !== (paddr == 12'h010))) begin
    errors++; $display("  FAIL PSLVERR=%b at offset %h", pslverr, paddr);
  end
endmodule
`default_nettype wire
