// D08 lab: self-checking testbench for the AHB-Lite to APB bridge.
// A pipelined AHB-Lite master issues random reads and writes (with idle cycles) to two APB
// slaves (slave 1 has two wait states) and to an unmapped region. A reference model checks
// every read value and every response; APB and AHB protocol checkers run on every clock.
`timescale 1ns/1ps
// print the first five failures, count the rest
`define FAIL(msg) begin n_fail++; if (n_fail <= 5) $display msg; else if (n_fail == 6) $display("  ... further failures not shown"); end
module tb_ahb2apb;
  logic clk = 1'b0, rst_n = 1'b0;
  always #5 clk = ~clk;

  // AHB master signals
  logic [11:0] haddr = '0;
  logic [1:0]  htrans = 2'b00;
  logic        hwrite = 1'b0;
  logic [31:0] hwdata = '0;
  wire         hreadyout, hresp;
  wire  [31:0] hrdata;

  // APB
  wire [7:0]  paddr;  wire penable, pwrite, psel0, psel1; wire [31:0] pwdata; wire [3:0] pstrb;
  wire [31:0] prdata0, prdata1; wire pready0, pready1, pslverr0, pslverr1;

  ahb2apb dut (
    .hclk(clk), .hresetn(rst_n), .hsel(1'b1), .haddr(haddr), .htrans(htrans), .hwrite(hwrite),
    .hwdata(hwdata), .hready(hreadyout), .hreadyout(hreadyout), .hresp(hresp), .hrdata(hrdata),
    .paddr(paddr), .penable(penable), .pwrite(pwrite), .pwdata(pwdata), .pstrb(pstrb),
    .psel0(psel0), .psel1(psel1), .prdata0(prdata0), .prdata1(prdata1),
    .pready0(pready0), .pready1(pready1), .pslverr0(pslverr0), .pslverr1(pslverr1));

  apb_regs #(.ID(32'h5A0E_0000), .WAITS(0)) s0 (
    .pclk(clk), .presetn(rst_n), .psel(psel0), .penable(penable), .pwrite(pwrite), .paddr(paddr),
    .pwdata(pwdata), .pstrb(pstrb), .prdata(prdata0), .pready(pready0), .pslverr(pslverr0));
  apb_regs #(.ID(32'h5A0E_0001), .WAITS(2)) s1 (
    .pclk(clk), .presetn(rst_n), .psel(psel1), .penable(penable), .pwrite(pwrite), .paddr(paddr),
    .pwdata(pwdata), .pstrb(pstrb), .prdata(prdata1), .pready(pready1), .pslverr(pslverr1));

  int n_fail = 0, n_wr = 0, n_rd = 0, n_err = 0, n_wait = 0, n_apb = 0;

  // ---------------- reference model ----------------
  logic [31:0] m [0:1][0:3];
  initial begin
    m[0][0] = 32'h5A0E_0000; m[1][0] = 32'h5A0E_0001;
    for (int s = 0; s < 2; s++) for (int r = 1; r < 4; r++) m[s][r] = 0;
  end
  function automatic logic expect_err(input logic [11:0] a, input logic w);
    if (a[11:8] > 1) expect_err = 1'b1;                        // no slave there
    else if (a[7:2] > 3) expect_err = 1'b1;                    // slave: unmapped register
    else expect_err = w && (a[7:2] == 0);                      // slave: ID is read-only
  endfunction

  // ---------------- APB protocol checker ----------------
  logic p_sel = 0, p_en = 0, p_rdy = 0, p_wr = 0; logic [7:0] p_addr; logic [31:0] p_wd; logic [1:0] p_which;
  wire  sel_any = psel0 | psel1;
  wire  rdy     = psel0 ? pready0 : pready1;
  always @(posedge clk) if (rst_n) begin
    if (psel0 && psel1) begin `FAIL(("APB ERROR at %0t: PSEL0 and PSEL1 both high", $time)) end
    if (sel_any && penable && !(p_sel && (!p_en || !p_rdy))) begin
      `FAIL(("APB ERROR at %0t: ACCESS phase (PENABLE=1) without a SETUP phase", $time))
    end
    if (p_sel && !p_en && !(sel_any && penable)) begin
      `FAIL(("APB ERROR at %0t: SETUP phase not followed by ACCESS", $time))
    end
    if (p_sel && !(p_en && p_rdy) && sel_any &&
        (paddr != p_addr || pwrite != p_wr || (pwrite && pwdata != p_wd) || {psel1, psel0} != p_which)) begin
      `FAIL(("APB ERROR at %0t: address, data or PSEL changed during a transfer", $time))
    end
    if (sel_any && penable && !rdy) n_wait++;
    if (sel_any && penable && rdy) n_apb++;
    p_sel <= sel_any; p_en <= penable; p_rdy <= rdy; p_addr <= paddr; p_wr <= pwrite; p_wd <= pwdata; p_which <= {psel1, psel0};
  end

  // ---------------- AHB error-response checker ----------------
  logic h_rdy_d = 1, h_resp_d = 0;
  always @(posedge clk) if (rst_n) begin
    if (hresp && hreadyout && !(h_resp_d && !h_rdy_d)) begin
      `FAIL(("AHB ERROR at %0t: ERROR response not preceded by its first cycle (HRESP=1, HREADY=0)", $time))
    end
    h_rdy_d <= hreadyout; h_resp_d <= hresp;
  end

  // ---------------- pipelined AHB-Lite master ----------------
  // the address phase is accepted, and the data phase completes, at a rising edge with HREADY=1
  logic        dp_valid = 0, dp_write = 0;
  logic [11:0] dp_addr;
  logic [31:0] dp_wdata;

  task automatic next_addr_phase(input logic idle);
    int k;
    if (idle) htrans = 2'b00;                                       // IDLE: no transfer this cycle
    else begin
      k = $urandom_range(0, 9);
      case (k)
        0:       haddr = 12'h200 + 12'($urandom_range(0, 3) * 4);   // no slave
        1:       haddr = 12'h010 + 12'($urandom_range(0, 1) * 12'h100); // slave register that does not exist
        default: haddr = 12'($urandom_range(0, 1) * 12'h100 + $urandom_range(0, 3) * 4);
      endcase
      hwrite = $urandom_range(0, 1);
      htrans = 2'b10;                                               // NONSEQ
    end
  endtask

  int n_xfers = 500, issued = 0;
  initial begin
    if ($value$plusargs("N=%d", n_xfers)) ;
    repeat (3) @(negedge clk); rst_n = 1'b1;
    next_addr_phase(1'b0); issued++;
    while (issued < n_xfers || dp_valid || htrans[1]) begin
      // sample in the middle of the cycle: HREADY=1 means the next rising edge both completes
      // the data phase in flight and accepts the address phase now on the bus
      @(negedge clk);
      if (hreadyout) begin
        if (dp_valid) begin
          logic e; logic [1:0] s; logic [1:0] r;
          e = expect_err(dp_addr, dp_write); s = dp_addr[9:8]; r = dp_addr[3:2];
          if (hresp !== e) begin
            `FAIL(("FAIL %s %03h: HRESP %b, expected %b", dp_write ? "write" : "read", dp_addr, hresp, e))
          end else if (e) n_err++;
          else if (dp_write) begin m[s[0]][r] = dp_wdata; n_wr++; end
          else begin
            n_rd++;
            if (hrdata !== m[s[0]][r]) begin
              `FAIL(("FAIL read %03h: %08h, expected %08h", dp_addr, hrdata, m[s[0]][r]))
            end
          end
        end
        // after that edge, the accepted address phase becomes the data phase and the next
        // address phase goes on the bus
        @(posedge clk); #1;
        dp_valid = htrans[1]; dp_addr = haddr; dp_write = hwrite;
        if (htrans[1]) begin dp_wdata = $urandom; hwdata = dp_wdata; end
        if (issued < n_xfers) begin
          if ($urandom_range(0, 3) == 0) next_addr_phase(1'b1);
          else begin next_addr_phase(1'b0); issued++; end
        end else htrans = 2'b00;
      end
    end
    if (n_fail == 0)
      $display("PASS: %0d writes, %0d reads, %0d error responses; %0d APB transfers, %0d wait states; no protocol errors",
               n_wr, n_rd, n_err, n_apb, n_wait);
    else
      $display("FAIL: %0d errors", n_fail);
    $finish;
  end

  initial begin
    #5_000_000; $display("FAIL: timeout"); $finish;
  end

`ifdef WAVES
  initial begin $dumpfile("build/ahb2apb.vcd"); $dumpvars(0, tb_ahb2apb); end
`endif
endmodule
