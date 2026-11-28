// D05 lab: self-checking testbench for the MAC.
// Two DUTs run on the same input stream:
//   u_pipe  PIPE = 1, BOOTH = 1   latency 3
//   u_flat  PIPE = 0, BOOTH = 0   latency 1 ('*')
// The model keeps the expected accumulator in a plain longint and checks acc and
// the rounded/saturated Q1.15 output of each DUT at its own latency.
// Phases: a known dot product, saturation in both directions, then 20,000 random
// cycles with random valid and clr.
`timescale 1ns/1ps

module tb_mac;
  localparam int ACC_W = 40;
  logic clk = 0, rst_n = 0, in_valid = 0, clr = 0;
  logic signed [15:0] a = 0, b = 0;
  always #5 clk = ~clk;

  logic                    v_p, v_f;
  logic signed [ACC_W-1:0] acc_p, acc_f;
  logic signed [15:0]      y_p, y_f;

  mac #(.ACC_W(ACC_W), .PIPE(1), .BOOTH(1)) u_pipe  (.clk, .rst_n, .in_valid, .clr, .a, .b,
                                                       .acc_valid(v_p), .acc(acc_p), .y(y_p));
  mac #(.ACC_W(ACC_W), .PIPE(0), .BOOTH(0)) u_flat  (.clk, .rst_n, .in_valid, .clr, .a, .b,
                                                       .acc_valid(v_f), .acc(acc_f), .y(y_f));

  // ---------------- model ----------------
  longint m_acc = 0;                       // exact sum (fits easily in 64 bits)
  // expected (valid, acc) history: index 0 = after this edge
  logic   hv [0:3];
  longint ha [0:3];

  function automatic logic signed [15:0] to_q15(longint s);
    longint r = (s + (64'sd1 <<< 14)) >>> 15;      // round half up, Q.30 -> Q.15
    if (r > 32767)  return 16'sh7FFF;
    if (r < -32768) return 16'sh8000;
    return 16'(r);
  endfunction
  function automatic longint wrap(longint s);      // the hardware accumulator is ACC_W bits
    return longint'(ACC_W'(s)) <<< (64 - ACC_W) >>> (64 - ACC_W);
  endfunction

  always @(posedge clk or negedge rst_n)
    if (!rst_n) begin
      m_acc = 0;
      for (int i = 0; i < 4; i++) begin hv[i] = 0; ha[i] = 0; end
    end else begin
      for (int i = 3; i > 0; i--) begin hv[i] = hv[i-1]; ha[i] = ha[i-1]; end
      if (in_valid) m_acc = wrap((clr ? 0 : m_acc) + longint'(a) * longint'(b));
      hv[0] = in_valid;
      ha[0] = m_acc;
    end

  // ---------------- checker ----------------
  int errors = 0, checks = 0, sat_hi = 0, sat_lo = 0;
  task automatic cmp(string nm, logic v, logic signed [ACC_W-1:0] acc, logic signed [15:0] y, int lat);
    // acc_valid follows in_valid by 'lat' clocks; acc holds the last valid sum
    longint e = ha[lat-1];
    if (v !== hv[lat-1]) begin
      errors++; if (errors <= 10) $display("FAIL t=%0t %s: acc_valid=%b expected %b", $time, nm, v, hv[lat-1]);
    end else if (v) begin
      checks++;
      if (longint'(acc) !== e || y !== to_q15(e)) begin
        errors++;
        if (errors <= 10) $display("FAIL t=%0t %s: acc=%0d y=%0d expected acc=%0d y=%0d", $time, nm, acc, y, e, to_q15(e));
      end
    end
  endtask
  always @(negedge clk) if (rst_n) begin
    cmp("pipe", v_p, acc_p, y_p, 3);
    cmp("flat", v_f, acc_f, y_f, 1);
    if (v_p && y_p == 16'sh7FFF && longint'(acc_p) > 64'sd1073725440) sat_hi++;
    if (v_p && y_p == 16'sh8000 && longint'(acc_p) < -64'sd1073758208) sat_lo++;
  end

  // ---------------- stimulus ----------------
  task automatic send(logic v, logic c, int x, int z);
    in_valid = v; clr = c; a = 16'(x); b = 16'(z);
    @(posedge clk) #1;
  endtask
  function automatic real q15(int x); return real'(x) / 32768.0; endfunction

  initial begin
    $dumpfile("mac.vcd");
    $dumpvars(0, tb_mac);
    repeat (2) @(posedge clk);
    #1 rst_n = 1;

    // dot product of x = [0.5, -0.25, 0.75, 0.125] and h = [0.5, 0.5, -0.5, 1.0]
    //   = 0.25 - 0.125 - 0.375 + 0.125 = -0.125  ->  Q1.15 = -4096
    send(1, 1, 16384, 16384);
    send(1, 0, -8192, 16384);
    send(1, 0, 24576, -16384);
    send(1, 0, 4096, 32767);              // 1.0 is not representable: 32767 = 0.99997
    send(0, 0, 0, 0); send(0, 0, 0, 0); send(0, 0, 0, 0);
    $display("dot product: y = %0d (%f), expected about -0.125", y_p, q15(y_p));

    // saturation: four products of (-1)(-1) = +1 each, then four of (-1)(+0.99997)
    send(1, 1, -32768, -32768); repeat (3) send(1, 0, -32768, -32768);
    send(0, 0, 0, 0); send(0, 0, 0, 0); send(0, 0, 0, 0);
    $display("4 x (-1)(-1): acc = %0d (= %f), y saturates to %0d", acc_p, real'(acc_p) / 2.0**30, y_p);
    send(1, 1, -32768, 32767); repeat (3) send(1, 0, -32768, 32767);
    send(0, 0, 0, 0); send(0, 0, 0, 0); send(0, 0, 0, 0);
    $display("4 x (-1)(0.99997): acc = %f, y saturates to %0d", real'(acc_p) / 2.0**30, y_p);

    // random
    repeat (20000) send($urandom_range(0, 3) != 0, $urandom_range(0, 15) == 0, $urandom, $urandom);
    repeat (4) send(0, 0, 0, 0);

    if (errors == 0) $display("PASS: mac, %0d checks (pipelined Booth and single-cycle '*'), %0d/%0d saturations, 0 errors", checks, sat_hi, sat_lo);
    else             $display("FAIL: mac, %0d errors in %0d checks", errors, checks);
    $finish;
  end
endmodule
