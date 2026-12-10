// F04 lab: testbench for top.sv. It plays the part of the board and of the JTAG adapter.
//
//   * a 12 MHz clock and, unrelated to it, a 10 MHz TCK
//   * a button whose contacts bounce: 4 to 9 changes, 3 to 60 clocks apart, on press and release
//   * a UART receiver that prints each line the design sends
//   * JTAG tasks (reset, IR scan, DR scan) like the ones inside OpenOCD
//
// It reads the IDCODE, checks BYPASS, arms the logic analyzer to trigger on the first falling
// edge of the raw button, presses the button three times, and reads the capture back.
// The capture goes to ila_capture.txt; scripts/ila2vcd.py turns it into a waveform.
// The clocks and baud rate are scaled down so that the run is quick (see the parameters).
`timescale 1ns/1ps
`default_nettype none

module tb_top;
`ifdef BUG
  parameter bit DEBOUNCE = 0;                // the first version of the design (or -Ptb_top.DEBOUNCE=0)
`else
  parameter bit DEBOUNCE = 1;
`endif
  localparam int DB = 200;                   // debounce time in clocks (the board: 120 000)
  localparam int CPB = 8;                    // clocks per UART bit (the board: 104)
  localparam int PRE = 32, DIV = 3;          // logic analyzer: 32 samples before, every 4th clock

  logic clk = 0, btn_n = 1, tck = 0, tms = 1, tdi = 0;
  wire  tx, ledg_n, ledr_n, tp, tdo;
  always #41.667 clk = ~clk;                 // 12 MHz

  top #(.DEBOUNCE(DEBOUNCE), .CLKS_PER_BIT(CPB), .POR_BITS(4), .HB_HALF(30), .HB_DIV(4),
        .DB_CYCLES(DB)) dut (.*);

  int errors = 0;
  task automatic check(input bit ok, input string what);
    if (ok) $display("  ok    %s", what);
    else begin $display("  ERROR %s", what); errors++; end
  endtask

  // ------------------------------------------------------------ UART receiver model
  string line = "", last_line = "";
  int    nlines = 0;
  initial forever begin
    logic [7:0] c;
    @(negedge tx);
    repeat (CPB / 2) @(posedge clk);         // middle of the start bit
    for (int i = 0; i < 8; i++) begin repeat (CPB) @(posedge clk); c[i] = tx; end
    repeat (CPB) @(posedge clk);             // stop bit
    if (c == 8'h0a) begin $display("  uart  \"%s\"", line); last_line = line; line = ""; nlines++; end
    else if (c != 8'h0d) line = {line, string'(c)};
  end

  // ------------------------------------------------------------ the bouncing button
  int unsigned seed = 4;
  task automatic bounce(input logic to);
    int n = 4 + $urandom(seed) % 6;
    seed = $urandom(seed);
    for (int i = 0; i < n; i++) begin
      btn_n = (i % 2 == 0) ? to : ~to;
      repeat (3 + $urandom(seed) % 58) @(posedge clk);
      seed = $urandom(seed);
    end
    btn_n = to;
  endtask
  task automatic press_button;
    bounce(1'b0);
    repeat (1500) @(posedge clk);             // held down
    bounce(1'b1);
    repeat (1500) @(posedge clk);             // let go
  endtask

  // ------------------------------------------------------------ JTAG, as an adapter does it
  // TMS and TDI change while TCK is low; the TAP and the adapter both sample on the rising edge.
  task automatic clock_tck(input logic m, input logic d, output logic q);
    tms = m; tdi = d;
    #50 q = tdo; tck = 1;
    #50 tck = 0;
  endtask
  task automatic tap_reset;                  // five TMS = 1 reach Test-Logic-Reset from anywhere
    logic q;
    repeat (5) clock_tck(1, 0, q);
    clock_tck(0, 0, q);                        // Run-Test/Idle
  endtask
  task automatic scan(input bit is_ir, input int n, input logic [63:0] din, output logic [63:0] dout);
    logic q;
    clock_tck(1, 0, q);                        // Select-DR-Scan
    if (is_ir) clock_tck(1, 0, q);             // Select-IR-Scan
    clock_tck(0, 0, q);                        // Capture
    clock_tck(0, 0, q);                        // Shift
    dout = '0;
    for (int i = 0; i < n; i++) begin
      clock_tck(i == n - 1, din[i], q);        // the last bit leaves Shift for Exit1
      dout[i] = q;
    end
    clock_tck(1, 0, q);                        // Update
    clock_tck(0, 0, q);                        // Run-Test/Idle
  endtask
  task automatic ir_scan(input logic [3:0] i, output logic [3:0] cap);
    logic [63:0] o;
    scan(1, 4, 64'(i), o); cap = o[3:0];
  endtask
  task automatic dr_scan(input int n, input logic [63:0] din, output logic [63:0] dout);
    scan(0, n, din, dout);
  endtask

  // ------------------------------------------------------------ the test
  logic [63:0] o;
  logic [3:0]  icap;
  logic [7:0]  samples [256];
  int          fd, polls;
  initial begin
    if ($test$plusargs("VCD")) begin
      $dumpfile("tb_top.vcd");
      // Only the pins, one bit each, as a logic analyzer on the board would see them.
      // (sigrok's VCD reader, version 0.5, stops at the first bus or integer in a file.)
      $dumpvars(0, clk, btn_n, tx, ledg_n, ledr_n, tp, tck, tms, tdi, tdo);
    end
    $display("F04 bring-up testbench, DEBOUNCE = %0d", DEBOUNCE);
    wait (nlines == 1);
    check(last_line == "F04 ready", "the UART says \"F04 ready\" after reset");

    tap_reset();
    dr_scan(32, 64'h0, o);
    $display("  jtag  IDCODE = 0x%08h", o[31:0]);
    check(o[31:0] == 32'h1F04_CF03, "IDCODE is the default instruction after reset");
    ir_scan(4'hF, icap);
    check(icap == 4'b0001, "Capture-IR gives 0001");
    dr_scan(8, 64'hA5, o);
    check(o[7:0] == 8'h4A, "BYPASS is one flip-flop: A5 comes out as 4A, one bit late");

    // Arm: trigger when probe 7 (the raw pin) becomes 0. Fields from bit 0 up:
    // value, mask, pre, div, edge, arm.
    ir_scan(4'h8, icap);
    dr_scan(34, {30'(0), 1'b1, 1'b1, 8'(DIV), 8'(PRE), 8'h80, 8'h00}, o);
    $display("  jtag  logic analyzer armed: probe 7 falls, %0d samples before, every %0d clocks", PRE, DIV + 1);

    repeat (500) @(posedge clk);               // give it time to fill the 32 samples of history
    repeat (3) press_button();
    repeat (40 * CPB) @(posedge clk);          // let the last message finish

    ir_scan(4'hA, icap);
    polls = 0;
    do begin dr_scan(16, 64'h0, o); polls++; end while (o[2:0] != 3'd4 && polls < 20);
    $display("  jtag  status: state %0d, trigger at address %0d", o[2:0], o[15:8]);
    check(o[2:0] == 3'd4, "the capture is DONE");

    ir_scan(4'h9, icap);
    fd = $fopen("ila_capture.txt", "w");
    $fdisplay(fd, "# F04 logic analyzer capture: index probes(hex); trigger at %0d; one sample every %0d clocks", PRE, DIV + 1);
    $fdisplay(fd, "# probes: 7 btn_n  6 btn_s  5 btn_use  4 press  3..0 presses[3:0]");
    for (int i = 0; i < 256; i++) begin
      dr_scan(16, 64'h0, o);
      samples[i] = o[7:0];
      if (o[15:8] != 8'(i)) errors++;
      $fdisplay(fd, "SAMPLE %0d %02h", i, o[7:0]);
    end
    $fclose(fd);
    check(samples[PRE - 1][7] == 1 && samples[PRE][7] == 0, "the trigger sample is where it should be: probe 7 falls between 31 and 32");
    $display("  ila   capture written to ila_capture.txt");

    $display("  count 3 presses, the design counted %0d", dut.presses);
    check(dut.presses == 3, "three presses count as three");
    check(last_line == $sformatf("presses %02h", dut.presses), "the last UART line shows the count");
    if (errors == 0) $display("PASS: DEBOUNCE = %0d", DEBOUNCE);
    else             $display("FAIL: DEBOUNCE = %0d, %0d errors", DEBOUNCE, errors);
    $finish;
  end

  initial begin #20ms $display("FAIL: timeout"); $finish; end
endmodule

`default_nettype wire
