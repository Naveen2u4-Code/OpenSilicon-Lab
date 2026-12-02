// D09 lab: the whole SoC running the boot program (build/boot_sim.hex, assembled with -D SIM).
// Models on the pins: a UART receiver and transmitter (a terminal), a SPI flash that answers
// the JEDEC ID command 0x9F with EF 40 18 (a Winbond W25Q128, as on the iCEBreaker), and a button.
// Checks: the printed text, the echo, the button message, the LED blink period, no bus errors.
`timescale 1ns/1ps
`default_nettype none

module tb_soc;
  localparam real TCLK = 10.0;
  localparam real TBIT = 64 * TCLK;            // BAUD 16384 -> 64 clocks per bit
  logic clk = 0, rst_n = 0;
  always #(TCLK / 2) clk = ~clk;

  logic tx, rx = 1, sck, mosi, miso = 0, cs_n, halted, err;
  logic [7:0] gout, gin = 8'h01;
  logic [2:0] irq;
  int errors = 0;

  soc #(.ROMFILE("build/boot_sim.hex"), .BAUD_RESET(16'd16384)) dut (
    .clk(clk), .rst_n(rst_n), .uart_tx(tx), .uart_rx(rx), .spi_sck(sck), .spi_mosi(mosi), .spi_miso(miso),
    .spi_cs_n(cs_n), .gpio_out(gout), .gpio_in(gin), .irq(irq), .halted(halted), .err(err));

  // ---------------- terminal: UART receiver model ----------------
  byte text [$];
  initial forever begin
    logic [7:0] ch;
    @(negedge tx);
    #(TBIT / 2);
    if (tx == 0) begin
      for (int i = 0; i < 8; i++) begin #(TBIT); ch[i] = tx; end
      #(TBIT);
      if (tx !== 1) begin errors++; $display("  FAIL framing error from the SoC"); end
      text.push_back(ch);
      if (ch == 8'h0A) $write("\n"); else if (ch != 8'h0D) $write("%c", ch);
    end
  end
  task automatic send(input logic [7:0] b);
    rx = 0; #(TBIT);
    for (int i = 0; i < 8; i++) begin rx = b[i]; #(TBIT); end
    rx = 1; #(TBIT);
  endtask

  // ---------------- SPI flash model (mode 0) ----------------
  logic [7:0] cmd;
  int nbit;
  logic [23:0] id = 24'hEF4018;
  always @(negedge cs_n) begin nbit = 0; cmd = 0; end
  always @(posedge sck) if (!cs_n) begin if (nbit < 8) cmd = {cmd[6:0], mosi}; nbit++; end
  always @(negedge sck) if (!cs_n && nbit >= 8)
    miso = (cmd == 8'h9F && nbit < 32) ? id[23 - (nbit - 8)] : 1'b0;

  // ---------------- LED period ----------------
  int cyc = 0, t_prev = -1, n_toggle = 0, pmin = 1 << 30, pmax = 0;
  logic led_q = 0;
  always @(posedge clk) begin
    cyc++;
    if (gout[0] != led_q) begin
      if (t_prev >= 0) begin pmin = (cyc - t_prev) < pmin ? cyc - t_prev : pmin; pmax = (cyc - t_prev) > pmax ? cyc - t_prev : pmax; end
      t_prev = cyc; n_toggle++;
    end
    led_q <= gout[0];
  end

  // compare the received characters with a packed string (Icarus 12 mishandles string indexing)
  function automatic bit text_is(input logic [8*32-1:0] s, input int n);
    text_is = (text.size() == n);
    for (int i = 0; i < n; i++) if (text_is && text[i] != s[8*(n-1-i) +: 8]) text_is = 0;
  endfunction

  initial begin
    if ($test$plusargs("vcd")) begin $dumpfile("tb_soc.vcd"); $dumpvars(0, tb_soc); end
    #(5 * TCLK) rst_n = 1;
    while (text.size() < 23) #(TBIT);         // (Icarus does not re-evaluate wait() on a queue size)
    #(20 * TBIT);
    if (!text_is("D09 SoC\015\012JEDEC EF4018\015\012", 23)) begin errors++; $display("  FAIL boot text (%0d characters)", text.size()); end
    else $display("boot text OK");
    // echo
    text.delete();
    send("A"); send("z");
    #(25 * TBIT);
    if (!text_is("Az", 2)) begin errors++; $display("  FAIL echo: %0d characters back", text.size()); end
    else $display("\necho OK");
    // button: falling edge on GPIO_IN[0]
    text.delete();
    gin[0] = 0; #(20 * TBIT); gin[0] = 1; #(20 * TBIT);
    if (!text_is("!", 1)) begin errors++; $display("  FAIL button message"); end
    else $display("\nbutton OK");
    // LED: PRESCALE 9, COMPARE 49 -> a timer match, and so a toggle, every 500 clocks.
    // Measure in a quiet window (no UART traffic delaying the loop).
    n_toggle = 0; t_prev = -1; pmin = 1 << 30; pmax = 0;
    #(6000 * TCLK);
    $display("LED toggled %0d times, period %0d..%0d clocks (timer: 500)", n_toggle, pmin, pmax);
    if (n_toggle < 10 || pmin < 480 || pmax > 520) begin errors++; $display("  FAIL LED period"); end
    if (err) begin errors++; $display("  FAIL a bus transfer got PSLVERR"); end
    if (halted) begin errors++; $display("  FAIL the sequencer halted"); end
    if (errors == 0) $display("PASS tb_soc");
    else             $display("FAIL tb_soc: %0d errors", errors);
    $finish;
  end
  initial begin #(5ms); $display("FAIL tb_soc: timeout"); $finish; end
endmodule
`default_nettype wire
