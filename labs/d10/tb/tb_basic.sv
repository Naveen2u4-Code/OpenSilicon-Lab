// D10 lab, part 1: a plain Verilog-style testbench for the FIFO.
//
// It shows the four basics of a testbench without any classes:
//   stimulus     the testbench drives the DUT inputs, always away from the active clock
//                edge (at the falling edge here), so there is no race with the DUT's flops
//   tasks        reset_dut, apply and check wrap up repeated pin wiggling and comparing
//   self-check   every output is compared with an expected value; the test ends with
//                PASS or FAIL and an error count, so nobody has to read waveforms
//   file I/O     expected values come from a vector file written by a Python reference
//                model ($fopen, $fgetc, $fscanf); every check goes to a log ($fdisplay)
//
// Plusargs: +VEC=<file> (default vectors/directed.vec)  +LOG=<file>  +WATCH (print every
// cycle with $monitor, the "look at it and decide" style of testbench this one replaces)
`timescale 1ns/1ps

module tb_basic;
  localparam int DW = 8, AW = 3;
  logic clk = 0, rst_n = 0, push = 0, pop = 0;
  logic [DW-1:0] wdata = 0, rdata;
  logic full, empty;
  logic [AW:0] count;
  always #5 clk = ~clk;                         // 100 MHz

  sync_fifo #(.DW(DW), .AW(AW)) dut (.*);

  int errors = 0, checks = 0, log_fd;

  // ---------------------------------------------------------------- tasks
  task automatic reset_dut();
    rst_n = 0; push = 0; pop = 0;
    repeat (2) @(negedge clk);
    rst_n = 1;
  endtask

  // compare one value; report only the first 10 failures on screen, all of them in the log
  task automatic check(input string what, input int got, input int exp, input int line);
    checks++;
    if (got !== exp) begin
      errors++;
      if (errors <= 10) $display("FAIL vector %0d (t=%0t): %s = %0d, expected %0d", line, $time, what, got, exp);
      $fdisplay(log_fd, "FAIL vector %0d: %s = %0d, expected %0d", line, what, got, exp);
    end
  endtask

  // drive one cycle's inputs at the falling edge; the DUT takes them at the next rising edge
  task automatic apply(input logic p, input logic q, input logic [DW-1:0] d);
    push = p; pop = q; wdata = d;
    @(negedge clk);
  endtask

  // ---------------------------------------------------------------- test
  initial begin
    string vec, logname;
    int fd, c, n, p, q, d, e_empty, e_full, e_count, e_rdata, done;
    logic [15:0] tok;
    if (!$value$plusargs("VEC=%s", vec)) vec = "vectors/directed.vec";
    if (!$value$plusargs("LOG=%s", logname)) logname = "build/tb_basic.log";
    if ($test$plusargs("WATCH"))
      $monitor("%5t push=%b pop=%b wdata=%h | empty=%b full=%b count=%0d rdata=%h", $time, push, pop, wdata, empty, full, count, rdata);
    $dumpfile("build/tb_basic.vcd");
    $dumpvars(0, tb_basic);

    n = 0;
    fd = $fopen(vec, "r");
    if (fd == 0) begin $display("FAIL: cannot open %s (run make vectors)", vec); $finish; end
    log_fd = $fopen(logname, "w");
    $fdisplay(log_fd, "tb_basic: vectors from %s", vec);

    reset_dut();
    @(negedge clk);
    done = 0;
    while (!done) begin
      c = $fgetc(fd);
      if (c == -1) done = 1;                     // end of file
      else if (c == "#" || c == 10) begin        // comment or blank line: skip the rest of it
        while (c != 10 && c != -1) c = $fgetc(fd);
      end else begin
        void'($ungetc(c, fd));
        if ($fscanf(fd, "%d %d %h | %d %d %d %s\n", p, q, d, e_empty, e_full, e_count, tok) != 7) begin
          $display("FAIL: bad vector line after vector %0d", n); errors++; done = 1;
        end else begin
          n++;
          // outputs for the state before this cycle's edge
          check("empty", empty, e_empty, n);
          check("full",  full,  e_full,  n);
          check("count", count, e_count, n);
          if (tok != "--") begin                 // rdata is only defined while not empty
            void'($sscanf(tok, "%h", e_rdata));
            check("rdata", rdata, e_rdata, n);
          end
          $fdisplay(log_fd, "%4d push=%0d pop=%0d wdata=%h | empty=%b full=%b count=%0d rdata=%h", n, p, q, d[7:0], empty, full, count, rdata);
          apply(p[0], q[0], d[DW-1:0]);
        end
      end
    end
    $fclose(fd);

    $display("%0d vectors from %s, %0d checks, %0d errors (details in %s)", n, vec, checks, errors, logname);
    $fdisplay(log_fd, "%0d vectors, %0d checks, %0d errors", n, checks, errors);
    $fclose(log_fd);
    if (errors == 0) $display("PASS tb_basic");
    else             $display("FAIL tb_basic");
    $finish;
  end
endmodule
