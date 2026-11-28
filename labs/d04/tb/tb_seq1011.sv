// D04 lab: self-checking testbench for the 1011 detectors.
// Five instances run side by side on the same input stream:
//   moore_ov   Moore, overlapping           det one clock after the final 1
//   mealy_ov   Mealy, overlapping           det during the final 1
//   mealyr_ov  Mealy, overlapping, REG_OUT  same timing as Moore
//   moore_no   Moore, non-overlapping
//   mealy_no   Mealy, non-overlapping
// The reference model does not use states at all: it keeps the last bits in a
// shift register and compares with 4'b1011, which is a different way to think
// about the same problem, so a shared mistake is unlikely.
`timescale 1ns/1ps

module tb_seq1011;
  logic clk = 0, rst_n = 0, din = 0;
  logic det_moore_ov, det_mealy_ov, det_mealyr_ov, det_moore_no, det_mealy_no;

  seq1011_moore #(.OVERLAP(1))              moore_ov  (.clk, .rst_n, .din, .det(det_moore_ov));
  seq1011_mealy #(.OVERLAP(1), .REG_OUT(0)) mealy_ov  (.clk, .rst_n, .din, .det(det_mealy_ov));
  seq1011_mealy #(.OVERLAP(1), .REG_OUT(1)) mealyr_ov (.clk, .rst_n, .din, .det(det_mealyr_ov));
  seq1011_moore #(.OVERLAP(0))              moore_no  (.clk, .rst_n, .din, .det(det_moore_no));
  seq1011_mealy #(.OVERLAP(0), .REG_OUT(0)) mealy_no  (.clk, .rst_n, .din, .det(det_mealy_no));
  // .clk is shorthand for .clk(clk): an SV implicit named port connection

  always #5 clk = ~clk;

  // ---------------- reference model ----------------
  logic [2:0] hist;          // the previous three input bits, newest in bit 0
  int         since;         // bits received since the last non-overlapping match
  logic       m_ov, m_no;    // "1011 ends with the bit on din right now" (Mealy view)
  logic       m_ov_q, m_no_q;// the same, one clock later (Moore view)

  always_comb begin
    m_ov = ({hist, din} == 4'b1011);
    m_no = m_ov && (since >= 3);          // all four bits arrived after the last match
  end

  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) begin
      hist <= 3'b000; since <= 0; m_ov_q <= 1'b0; m_no_q <= 1'b0;
    end else begin
      hist   <= {hist[1:0], din};
      since  <= m_no ? 0 : since + 1;
      m_ov_q <= m_ov;
      m_no_q <= m_no;
    end

  // ---------------- checker ----------------
  int errors = 0, checks = 0, hits_ov = 0, hits_no = 0;
  task automatic expect_eq(string name, logic got, logic exp);
    if (got !== exp) begin
      errors++;
      if (errors <= 10) $display("FAIL t=%0t %-9s din=%b hist=%b : det=%b expected %b", $time, name, din, hist, got, exp);
    end
  endtask

  // compare on the falling edge: din was driven just after the rising edge
  always @(negedge clk) if (rst_n) begin
    checks++;
    expect_eq("moore_ov",  det_moore_ov,  m_ov_q);
    expect_eq("mealy_ov",  det_mealy_ov,  m_ov);
    expect_eq("mealyr_ov", det_mealyr_ov, m_ov_q);
    expect_eq("moore_no",  det_moore_no,  m_no_q);
    expect_eq("mealy_no",  det_mealy_no,  m_no);
    hits_ov += int'(m_ov);
    hits_no += int'(m_no);
  end

  // ---------------- stimulus ----------------
  task automatic send(input string bits);
    for (int i = 0; i < bits.len(); i++) begin   // (Icarus 12 cannot foreach a string)
      din = (bits[i] == "1");
      @(posedge clk) #1;
    end
  endtask

  string trace_in, trace_moore, trace_mealy, trace_no;
  always @(negedge clk) if (rst_n && $time < 300) begin
    trace_in    = {trace_in,    din          ? "1" : "0"};
    trace_mealy = {trace_mealy, det_mealy_ov ? "^" : "."};
    trace_moore = {trace_moore, det_moore_ov ? "^" : "."};
    trace_no    = {trace_no,    det_mealy_no ? "^" : "."};
  end

  initial begin
    $dumpfile("seq1011.vcd");
    $dumpvars(0, tb_seq1011);

    repeat (2) @(posedge clk);
    #1 rst_n = 1;

    // directed: 1011011 has two overlapping matches, 1011 1011 two separate ones
    send("1011011010110000");
    $display("din        %s", trace_in);
    $display("mealy ov   %s   (det during the final 1)", trace_mealy);
    $display("moore ov   %s   (one clock later)", trace_moore);
    $display("mealy no   %s   (non-overlapping)", trace_no);

    // a reset in the middle of a partial match must forget it
    send("101");
    #2 rst_n = 0; #2 rst_n = 1;
    send("1011");

    // random: 5000 bits, biased towards 1 so that matches are frequent
    repeat (5000) begin
      din = ($urandom_range(0, 9) < 6);
      @(posedge clk) #1;
    end

    if (errors == 0) $display("PASS: seq1011, %0d checks, %0d overlapping and %0d non-overlapping matches, 0 errors", checks, hits_ov, hits_no);
    else             $display("FAIL: seq1011, %0d errors in %0d checks", errors, checks);
    $finish;
  end
endmodule
