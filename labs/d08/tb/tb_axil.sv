// D08 lab: self-checking testbench for axil_regs.
// An AXI4-Lite master with random timing (AW before W, W before AW, or together; random
// BREADY/RREADY delays), a reference model of the four registers, and protocol checks:
// once BVALID or RVALID is high it must stay high, with the same payload, until READY.
`timescale 1ns/1ps
// print the first five failures, count the rest
`define FAIL(msg) begin n_fail++; if (n_fail <= 5) $display msg; else if (n_fail == 6) $display("  ... further failures not shown"); end
module tb_axil;
  logic clk = 1'b0, rst_n = 1'b0;
  always #5 clk = ~clk;

  logic [7:0]  awaddr = '0, araddr = '0;
  logic        awvalid = 1'b0, wvalid = 1'b0, bready = 1'b0, arvalid = 1'b0, rready = 1'b0;
  logic [31:0] wdata = '0;
  logic [3:0]  wstrb = '0;
  wire         awready, wready, bvalid, arready, rvalid;
  wire [1:0]   bresp, rresp;
  wire [31:0]  rdata;

  axil_regs dut (
    .clk(clk), .rst_n(rst_n),
    .s_awaddr(awaddr), .s_awvalid(awvalid), .s_awready(awready),
    .s_wdata(wdata), .s_wstrb(wstrb), .s_wvalid(wvalid), .s_wready(wready),
    .s_bresp(bresp), .s_bvalid(bvalid), .s_bready(bready),
    .s_araddr(araddr), .s_arvalid(arvalid), .s_arready(arready),
    .s_rdata(rdata), .s_rresp(rresp), .s_rvalid(rvalid), .s_rready(rready));

  // ---------------- reference model ----------------
  logic [31:0] m_ctrl = 0, m_data = 0, m_scr = 0;
  int          m_nw = 0;
  int          n_wr = 0, n_rd = 0, n_err = 0, n_fail = 0;

  function automatic logic [31:0] mrg(input logic [31:0] o, input logic [31:0] n, input logic [3:0] s);
    logic [31:0] r;
    for (int i = 0; i < 4; i++) r[8*i +: 8] = s[i] ? n[8*i +: 8] : o[8*i +: 8];
    mrg = r;
  endfunction

  // ---------------- protocol checks ----------------
  logic b_hold = 0, r_hold = 0;
  logic [1:0]  bresp_h, rresp_h;
  logic [31:0] rdata_h;
  always @(posedge clk) begin
    if (b_hold && !(bvalid && bresp == bresp_h)) begin
      `FAIL(("PROTOCOL ERROR at %0t: BVALID dropped or BRESP changed before BREADY", $time))
    end
    if (r_hold && !(rvalid && rresp == rresp_h && rdata == rdata_h)) begin
      `FAIL(("PROTOCOL ERROR at %0t: RVALID dropped or RDATA/RRESP changed before RREADY", $time))
    end
    b_hold <= bvalid && !bready; bresp_h <= bresp;
    r_hold <= rvalid && !rready; rresp_h <= rresp; rdata_h <= rdata;
  end

  // ---------------- master tasks (drive on the falling edge) ----------------
  // order 0: AW first, 1: W first, 2: together
  task automatic axi_write(input logic [7:0] a, input logic [31:0] d, input logic [3:0] s,
                           input int order, output logic [1:0] resp);
    int d_aw, d_w, d_b;
    d_aw = $urandom_range(0, 2); d_w = $urandom_range(0, 2); d_b = $urandom_range(0, 3);
    if (order == 0) d_w  = d_aw + 2 + d_w;
    if (order == 1) d_aw = d_w + 2 + d_aw;
    if (order == 2) d_w  = d_aw;
    fork
      begin
        repeat (d_aw) @(negedge clk);
        awaddr = a; awvalid = 1'b1;
        while (!awready) @(negedge clk);
        @(negedge clk); awvalid = 1'b0;
      end
      begin
        repeat (d_w) @(negedge clk);
        wdata = d; wstrb = s; wvalid = 1'b1;
        while (!wready) @(negedge clk);
        @(negedge clk); wvalid = 1'b0;
      end
      begin
        @(negedge clk);
        while (!bvalid) @(negedge clk);
        repeat (d_b) @(negedge clk);              // hold BREADY low for a while: BVALID must wait
        resp = bresp; bready = 1'b1;
        @(negedge clk); bready = 1'b0;
      end
    join
  endtask

  task automatic axi_read(input logic [7:0] a, output logic [31:0] d, output logic [1:0] resp);
    int d_r;
    d_r = $urandom_range(0, 3);
    araddr = a; arvalid = 1'b1;
    while (!arready) @(negedge clk);
    @(negedge clk); arvalid = 1'b0;
    while (!rvalid) @(negedge clk);
    repeat (d_r) @(negedge clk);
    d = rdata; resp = rresp; rready = 1'b1;
    @(negedge clk); rready = 1'b0;
  endtask

  // ---------------- checked operations ----------------
  task automatic do_write(input logic [7:0] a, input logic [31:0] d, input logic [3:0] s, input int order);
    logic [1:0] resp, exp;
    axi_write(a, d, s, order, resp);
    n_wr++;
    exp = 2'b00;
    case (a[7:2])
      0: m_ctrl = mrg(m_ctrl, d, s);
      2: m_data = mrg(m_data, d, s);
      3: m_scr  = mrg(m_scr,  d, s);
      default: exp = 2'b10;
    endcase
    if (exp == 2'b00) m_nw++; else n_err++;
    if (resp !== exp) begin
      `FAIL(("FAIL write %02h <= %08h strb %b order %0d: BRESP %b, expected %b", a, d, s, order, resp, exp))
    end
  endtask

  task automatic do_read(input logic [7:0] a);
    logic [31:0] d, exp_d;
    logic [1:0]  resp, exp_r;
    axi_read(a, d, resp);
    n_rd++;
    exp_r = 2'b00;
    case (a[7:2])
      0: exp_d = m_ctrl;
      1: exp_d = {16'hD008, m_nw[15:0]};
      2: exp_d = m_data;
      3: exp_d = m_scr;
      default: begin exp_d = 0; exp_r = 2'b10; end
    endcase
    if (exp_r != 2'b00) n_err++;
    if (d !== exp_d || resp !== exp_r) begin
      `FAIL(("FAIL read %02h: got %08h/%b, expected %08h/%b", a, d, resp, exp_d, exp_r))
    end
  endtask

  // ---------------- test sequence ----------------
  function automatic logic [7:0] pick_addr(input int k);   // the four registers and two unmapped addresses
    case (k) 0: pick_addr = 8'h00; 1: pick_addr = 8'h04; 2: pick_addr = 8'h08;
             3: pick_addr = 8'h0C; 4: pick_addr = 8'h10; default: pick_addr = 8'h40; endcase
  endfunction
  int n_rand = 400;
  initial begin
    if ($value$plusargs("N=%d", n_rand)) ;
    repeat (3) @(negedge clk); rst_n = 1'b1; @(negedge clk);

    do_read(8'h04);                                   // STATUS at reset
    do_write(8'h00, 32'h1111_1111, 4'hF, 0);          // AW first
    do_write(8'h08, 32'h2222_2222, 4'hF, 1);          // W first
    do_write(8'h0C, 32'h3333_3333, 4'hF, 2);          // together
    do_read(8'h00); do_read(8'h08); do_read(8'h0C);
    do_write(8'h08, 32'hAABB_CCDD, 4'b0101, 0);       // byte strobes: lanes 0 and 2 only
    do_read(8'h08);
    do_write(8'h04, 32'hFFFF_FFFF, 4'hF, 2);          // STATUS is read-only: SLVERR
    do_write(8'h40, 32'h1234_5678, 4'hF, 1);          // unmapped: SLVERR
    do_read(8'h40);                                   // unmapped: SLVERR, data 0
    do_read(8'h04);

    for (int i = 0; i < n_rand; i++) begin
      logic [7:0] a;
      a = pick_addr($urandom_range(0, 5));
      if ($urandom_range(0, 1))
        do_write(a, $urandom, 4'($urandom_range(1, 15)), $urandom_range(0, 2));
      else
        do_read(a);
    end

    if (n_fail == 0)
      $display("PASS: %0d writes, %0d reads, %0d error responses, all as expected; no protocol errors", n_wr, n_rd, n_err);
    else
      $display("FAIL: %0d mismatches", n_fail);
    $finish;
  end

  initial begin
    #5_000_000; $display("FAIL: timeout"); $finish;
  end

`ifdef WAVES
  initial begin $dumpfile("build/axil.vcd"); $dumpvars(0, tb_axil); end
`endif
endmodule
