// F02 lab: the real mixed design in Icarus Verilog. GHDL turns the VHDL into Verilog (make mixed),
// so here the VHDL receiver and FSM run together with the SystemVerilog transmitter.
`timescale 1ns/1ps
module tb_mixed;
  localparam CPB = 104;                      // the generic's default: it is fixed in the generated Verilog
  localparam real TCLK = 83.333;
  reg clk = 0, btn_n = 0, rx = 1;
  wire tx, ledg_n, ledr_n;
  integer fails = 0, n_got = 0, n0;
  reg [7:0] got = 0;

  always #(TCLK / 2.0) clk = ~clk;

  top dut (.clk(clk), .btn_n(btn_n), .rx(rx), .tx(tx), .ledg_n(ledg_n), .ledr_n(ledr_n));

  task send(input [7:0] b);
    integer i;
    begin
      rx = 0; #(CPB * TCLK);
      for (i = 0; i < 8; i = i + 1) begin rx = b[i]; #(CPB * TCLK); end
      rx = 1; #(CPB * TCLK);
    end
  endtask

  always @(negedge tx) if (btn_n) begin : receive
    integer i;
    #(1.5 * CPB * TCLK);
    for (i = 0; i < 8; i = i + 1) begin got[i] = tx; #(CPB * TCLK); end
    n_got = n_got + 1;
  end

  task try(input [7:0] a, input [7:0] b, input [7:0] reply, input red, input green);
    begin
      n0 = n_got;
      send(a); send(b);
      #(14 * CPB * TCLK);
      $display("sent %c%c: answer %c, red = %b, green = %b", a, b, got, !ledr_n, !ledg_n);
      if (n_got != n0 + 1 || got !== reply || ledr_n !== !red || ledg_n !== !green) begin
        fails = fails + 1;
        $display("FAIL: expected %c, red = %b, green = %b", reply, red, green);
      end
    end
  endtask

  initial begin
    $dumpfile("tb_mixed.vcd"); $dumpvars(0, tb_mixed);
    #1000 btn_n = 1; #1000;
    try("R", "1", "K", 1, 0);
    try("G", "T", "K", 1, 1);
    try("R", "T", "K", 0, 1);
    try("G", "7", "?", 0, 1);
    try("G", "0", "K", 0, 0);
    if (fails == 0) $display("PASS: mixed VHDL + SystemVerilog, 5 commands");
    else $display("FAIL: %0d failures", fails);
    $finish;
  end
endmodule
