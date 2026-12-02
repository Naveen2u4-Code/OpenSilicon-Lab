// D09 lab: self-checking testbench for apb_gpio_timer.
// GPIO out/in (with the synchroniser delay), timer period, write-one-to-clear status,
// interrupt enable, and the button falling-edge detector.
`timescale 1ns/1ps
`default_nettype none

module tb_gpio;
  localparam real TCLK = 10.0;
  logic clk = 0, rst_n = 0;
  always #(TCLK / 2) clk = ~clk;
  logic psel = 0, penable = 0, pwrite = 0, pready, pslverr, irq;
  logic [11:0] paddr = 0;
  logic [31:0] pwdata = 0, prdata, d;
  logic [7:0] gout, gin = 8'h01;
  int errors = 0;

  apb_gpio_timer dut (.pclk(clk), .presetn(rst_n), .psel(psel), .penable(penable), .pwrite(pwrite), .paddr(paddr),
    .pwdata(pwdata), .prdata(prdata), .pready(pready), .pslverr(pslverr), .gpio_out(gout), .gpio_in(gin), .irq(irq));

  `include "apb_bfm.svh"

  // record the clock cycle of every timer match
  int cyc = 0, m1 = -1, m2 = -1;
  always @(posedge clk) begin
    cyc++;
    if (dut.match) begin m1 = m2; m2 = cyc; end
  end

  initial begin
    if ($test$plusargs("vcd")) begin $dumpfile("tb_gpio.vcd"); $dumpvars(0, tb_gpio); end
    #(5 * TCLK) rst_n = 1;
    // GPIO
    apb_write(12'h000, 32'hA5); expect_eq("GPIO_OUT pins", gout, 8'hA5);
    apb_read(12'h000, d); expect_eq("GPIO_OUT readback", d, 32'hA5);
    gin = 8'h3C; repeat (3) @(posedge clk);
    apb_read(12'h004, d); expect_eq("GPIO_IN after synchroniser", d, 32'h3C);
    // timer: PRESCALE 3, COMPARE 9 -> a match every 4 * 10 = 40 clocks
    apb_write(12'h008, 3); apb_write(12'h00C, 9);
    repeat (130) @(posedge clk);
    expect_eq("timer period (clocks)", m2 - m1, 40);
    $display("timer: PRESCALE=3 COMPARE=9 -> match every %0d clocks (expected 40)", m2 - m1);
    apb_read(12'h014, d); expect_eq("STATUS.match set", d[0], 1'b1);
    expect_eq("irq off while disabled", irq, 1'b0);
    apb_write(12'h018, 32'h1); @(posedge clk); expect_eq("irq when enabled", irq, 1'b1);
    apb_write(12'h014, 32'h1); apb_read(12'h014, d); expect_eq("W1C clears match", d[0], 1'b0);
    @(posedge clk); expect_eq("irq drops after clear", irq, 1'b0);
    apb_write(12'h014, 32'h0); // writing 0 changes nothing
    // the button: a falling edge on GPIO_IN[0]
    apb_write(12'h00C, 16'hFFFF);                       // slow the timer so it does not interfere
    gin[0] = 1; repeat (4) @(posedge clk);
    apb_write(12'h014, 32'h2); apb_read(12'h014, d); expect_eq("no edge yet", d[1], 1'b0);
    gin[0] = 0; repeat (4) @(posedge clk);
    apb_read(12'h014, d); expect_eq("falling edge seen", d[1], 1'b1);
    apb_write(12'h018, 32'h2); @(posedge clk); expect_eq("button irq", irq, 1'b1);
    apb_write(12'h014, 32'h2); @(posedge clk); expect_eq("button irq cleared", irq, 1'b0);
    gin[0] = 1; repeat (4) @(posedge clk);
    apb_read(12'h014, d); expect_eq("rising edge ignored", d[1], 1'b0);
    apb_read(12'h01C, d);
    if (errors == 0) $display("PASS tb_gpio");
    else             $display("FAIL tb_gpio: %0d errors", errors);
    $finish;
  end

  always @(posedge clk) if (psel && penable && pready && (pslverr !== (paddr == 12'h01C))) begin
    errors++; $display("  FAIL PSLVERR=%b at offset %h", pslverr, paddr);
  end
endmodule
`default_nettype wire
