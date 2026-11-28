// F01 lab: testbench for top.sv. A UART receiver model decodes tx and checks that the
// first three messages are exactly "Hello FPGA 0000\r\n", "...0001\r\n", "...0002\r\n".
// The clock and baud rate are scaled down so the simulation is quick:
// CLK_HZ = 1.2 MHz, BAUD = 100 kbaud -> 12 clocks per bit.
`timescale 1ns/1ps
`default_nettype none

module tb_top;
  localparam int CLK_HZ = 1_200_000, BAUD = 100_000, BIT = CLK_HZ / BAUD;
  localparam int PERIOD = 4000;                  // cycles between messages (17 chars need 17*10*12 = 2040)
  logic clk = 0, btn_n = 0;
  wire  tx, ledg_n, ledr_n;
  always #5 clk = ~clk;                          // the period does not matter, only cycles

  top #(.CLK_HZ(CLK_HZ), .BAUD(BAUD), .PERIOD(PERIOD), .BLINK_BIT(6)) dut (
    .clk(clk), .btn_n(btn_n), .tx(tx), .ledg_n(ledg_n), .ledr_n(ledr_n));

  // ---- UART receiver model: wait for a falling edge, sample in the middle of each bit
  task automatic rx_byte(output logic [7:0] b, output logic framing_ok);
    @(negedge tx);
    repeat (BIT / 2) @(posedge clk);
    if (tx !== 1'b0) $display("FAIL t=%0t glitch: start bit not low in the middle", $time);
    for (int i = 0; i < 8; i++) begin
      repeat (BIT) @(posedge clk);
      b[i] = tx;
    end
    repeat (BIT) @(posedge clk);
    framing_ok = (tx === 1'b1);                  // stop bit must be high
  endtask

  // byte i of message number m that top.sv must send: "Hello FPGA mmmm" CR LF
  localparam logic [87:0] HEAD = "Hello FPGA ";  // 11 characters, the first in the top byte
  function automatic logic [7:0] hexdig(input logic [3:0] d);
    hexdig = (d < 4'd10) ? 8'h30 + {4'h0, d} : 8'h37 + {4'h0, d};   // '0'..'9', 'A'..'F'
  endfunction
  function automatic logic [7:0] exp_byte(input logic [15:0] m, input int i);
    if (i < 11)       exp_byte = HEAD[8 * (10 - i) +: 8];
    else if (i < 15)  exp_byte = hexdig(m[4 * (14 - i) +: 4]);
    else if (i == 15) exp_byte = 8'h0d;
    else              exp_byte = 8'h0a;
  endfunction

  int    errors = 0, blink_edges = 0;
  logic [7:0] ch;
  logic       ok;
  logic [8*15-1:0] line;                         // the 15 printable characters, for display

  // receive one 17-byte message and check it against message number m
  task automatic check_msg(input logic [15:0] m, input string what);
    int bad = 0;
    for (int i = 0; i < 17; i++) begin
      rx_byte(ch, ok);
      if (!ok) begin bad++; $display("FAIL framing error on byte %0d", i); end
      if (ch !== exp_byte(m, i)) begin
        bad++; $display("FAIL %s byte %0d: got 0x%02h, expected 0x%02h", what, i, ch, exp_byte(m, i));
      end
      if (i < 15) line[8 * (14 - i) +: 8] = ch;
    end
    errors += bad;
    if (bad == 0) $display("%s: %s", what, line);
  endtask

  always @(ledg_n) if ($time > 0) blink_edges++;

  initial begin
    repeat (5) @(posedge clk);
    btn_n = 1;                                   // release reset
    check_msg(0, "message 0");
    check_msg(1, "message 1");
    check_msg(2, "message 2");
    // a button press must reset the message counter
    btn_n = 0; repeat (3) @(posedge clk); btn_n = 1;
    check_msg(0, "after button reset");
    $display("green LED toggled %0d times", blink_edges);
    if (blink_edges == 0) begin errors++; $display("FAIL LED never toggled"); end
    if (errors == 0) $display("PASS: top, 4 messages, 68 bytes, 0 errors");
    else             $display("FAIL: top, %0d errors", errors);
    $finish;
  end

  initial begin
    $dumpfile("top.vcd");
    $dumpvars(0, tb_top);
    #20_000_000 $display("FAIL: timeout"); $finish;
  end
endmodule

`default_nettype wire
