// D06 lab: testbench for the pulse synchronizer and the req/ack handshake.
//
// pulse_sync: source clock 3 ns, destination clock 10 ns (a fast pulse into a slow
//   domain, the case a plain 2-flop synchronizer gets wrong). Source pulses come at
//   random spacing between +GAP and GAP+7 source cycles (default GAP=12). The checker
//   counts pulses in and out. Spacing must stay above one destination period (10 ns,
//   a little over 3 source cycles): try +GAP=4, then +GAP=3.
// hs_sync: 300 random words each way, fast -> slow and slow -> fast. Every word must
//   arrive once, in order. The testbench reports the average cycles per word.
`timescale 1ns/1ps

module tb_cdc;
  logic fclk = 0, sclk = 0, frst_n = 0, srst_n = 0;
  always #1.5 fclk = ~fclk;                // 3 ns
  always #5   sclk = ~sclk;                // 10 ns
  int errors = 0, gap = 12;

  initial begin
    void'($value$plusargs("GAP=%d", gap));
    $dumpfile("cdc.vcd");
    $dumpvars(0, tb_cdc);
  end

  // ================================================================ pulse_sync
  logic sp = 0, dp;
  int p_in = 0, p_out = 0;
  pulse_sync u_ps (.src_clk(fclk), .src_rst_n(frst_n), .src_pulse(sp),
                   .dst_clk(sclk), .dst_rst_n(srst_n), .dst_pulse(dp));
  always @(posedge fclk) if (sp) p_in++;
  always @(posedge sclk) if (dp) p_out++;

  // ================================================================ hs_sync, both directions
  // f2s: source fclk, destination sclk.   s2f: source sclk, destination fclk.
  logic        f_valid = 0, s_valid = 0, f_ready, s_ready, d_valid_s, d_valid_f;
  logic [15:0] f_data = 0, s_data = 0, d_data_s, d_data_f;
  hs_sync #(.DW(16)) u_f2s (.src_clk(fclk), .src_rst_n(frst_n), .s_valid(f_valid), .s_data(f_data), .s_ready(f_ready),
                            .dst_clk(sclk), .dst_rst_n(srst_n), .d_valid(d_valid_s), .d_data(d_data_s));
  hs_sync #(.DW(16)) u_s2f (.src_clk(sclk), .src_rst_n(srst_n), .s_valid(s_valid), .s_data(s_data), .s_ready(s_ready),
                            .dst_clk(fclk), .dst_rst_n(frst_n), .d_valid(d_valid_f), .d_data(d_data_f));

  localparam int NW = 300;
  logic [15:0] w_f2s [NW], w_s2f [NW];
  int sent_f2s = 0, got_f2s = 0, sent_s2f = 0, got_s2f = 0;
  int cyc_f = 0, cyc_s = 0, done_f2s_cyc = 0, done_s2f_cyc = 0;
  always @(posedge fclk) if (frst_n) cyc_f++;
  always @(posedge sclk) if (srst_n) cyc_s++;

  // sources: offer a new word as soon as ready (always valid until all are sent)
  always @(posedge fclk) if (frst_n) begin
    if (f_valid && f_ready) sent_f2s++;
  end
  always @(negedge fclk) begin
    f_valid <= frst_n && (sent_f2s < NW);
    f_data  <= w_f2s[(sent_f2s < NW) ? sent_f2s : 0];
  end
  always @(posedge sclk) if (srst_n) begin
    if (s_valid && s_ready) sent_s2f++;
  end
  always @(negedge sclk) begin
    s_valid <= srst_n && (sent_s2f < NW);
    s_data  <= w_s2f[(sent_s2f < NW) ? sent_s2f : 0];
  end

  // destinations: check order
  always @(posedge sclk) if (d_valid_s) begin
    if (got_f2s >= NW || d_data_s !== w_f2s[got_f2s]) begin
      errors++; if (errors <= 10) $display("FAIL f2s word %0d: got %h", got_f2s, d_data_s);
    end
    got_f2s++;
    if (got_f2s == NW) done_f2s_cyc = cyc_s;
  end
  always @(posedge fclk) if (d_valid_f) begin
    if (got_s2f >= NW || d_data_f !== w_s2f[got_s2f]) begin
      errors++; if (errors <= 10) $display("FAIL s2f word %0d: got %h", got_s2f, d_data_f);
    end
    got_s2f++;
    if (got_s2f == NW) done_s2f_cyc = cyc_f;
  end

  // ================================================================ run
  initial begin
    for (int i = 0; i < NW; i++) begin w_f2s[i] = 16'($urandom); w_s2f[i] = 16'($urandom); end
    #31 frst_n = 1; srst_n = 1;
    // 500 source pulses at random spacing >= gap source cycles
    for (int i = 0; i < 500; i++) begin
      @(negedge fclk); sp = 1;
      @(negedge fclk); sp = 0;
      repeat (gap - 2 + ($urandom % 8)) @(negedge fclk);
    end
    repeat (10) @(posedge sclk);
    wait (got_f2s == NW && got_s2f == NW);
    repeat (5) @(posedge sclk);
    $display("pulse_sync (3 ns -> 10 ns, spacing >= %0d src cycles): %0d pulses in, %0d out", gap, p_in, p_out);
    if (p_out != p_in) begin
      errors++;
      $display("FAIL: %0d pulses lost", p_in - p_out);
    end
    $display("hs_sync  3 ns -> 10 ns: %0d words, %.1f destination cycles per word", got_f2s, real'(done_f2s_cyc) / NW);
    $display("hs_sync 10 ns ->  3 ns: %0d words, %.1f destination cycles per word", got_s2f, real'(done_s2f_cyc) / NW);
    if (errors == 0) $display("PASS: cdc, pulses and %0d handshake words, 0 errors", 2 * NW);
    else             $display("FAIL: cdc, %0d errors", errors);
    $finish;
  end

  initial begin #2_000_000; $display("FAIL: timeout"); $finish; end
endmodule
