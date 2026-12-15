// D08 lab: an AXI4-Lite slave with four 32-bit registers.
//
//   offset  name     access  notes
//   0x00    CTRL     RW
//   0x04    STATUS   RO      {16'hD008, number of successful writes}
//   0x08    DATA     RW      honours WSTRB byte by byte
//   0x0C    SCRATCH  RW
//   other   -        -       SLVERR, writes ignored, reads return 0
//   A write to STATUS also gets SLVERR.
//
// The AW and W channels are independent: the address may arrive before, after or
// together with the data. Each channel has a one-entry holding register; the write
// happens once both are full, and the response waits on BREADY.
module axil_regs #(
  parameter int AW = 8
) (
  input  logic          clk,
  input  logic          rst_n,
  // write address
  input  logic [AW-1:0] s_awaddr,
  input  logic          s_awvalid,
  output logic          s_awready,
  // write data
  input  logic [31:0]   s_wdata,
  input  logic [3:0]    s_wstrb,
  input  logic          s_wvalid,
  output logic          s_wready,
  // write response
  output logic [1:0]    s_bresp,
  output logic          s_bvalid,
  input  logic          s_bready,
  // read address
  input  logic [AW-1:0] s_araddr,
  input  logic          s_arvalid,
  output logic          s_arready,
  // read data
  output logic [31:0]   s_rdata,
  output logic [1:0]    s_rresp,
  output logic          s_rvalid,
  input  logic          s_rready
);
  localparam logic [1:0] OKAY = 2'b00, SLVERR = 2'b10;

  logic [31:0] ctrl, data, scratch;
  logic [15:0] nwrites;

  // ---------------- write channels ----------------
  logic          aw_full, w_full;
  logic [AW-1:0] aw_q;
  logic [31:0]   w_q;
  logic [3:0]    strb_q;

  assign s_awready = !aw_full;
  assign s_wready  = !w_full;

  // byte-lane merge for WSTRB
  function automatic logic [31:0] merge(input logic [31:0] old, input logic [31:0] nw, input logic [3:0] strb);
    logic [31:0] r;
    for (int i = 0; i < 4; i++) r[8*i +: 8] = strb[i] ? nw[8*i +: 8] : old[8*i +: 8];
    merge = r;
  endfunction

`ifdef BUG_W_ORDER
  // BUG: write as soon as the address is held, assuming the data came with it
  wire do_write = aw_full && !s_bvalid;
`else
  wire do_write = aw_full && w_full && !s_bvalid;
`endif

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      aw_full <= 1'b0; w_full <= 1'b0; s_bvalid <= 1'b0; s_bresp <= OKAY;
      aw_q <= '0; w_q <= '0; strb_q <= '0;
      ctrl <= '0; data <= '0; scratch <= '0; nwrites <= '0;
    end else begin
      if (s_awvalid && s_awready) begin aw_q <= s_awaddr; aw_full <= 1'b1; end
      if (s_wvalid && s_wready) begin w_q <= s_wdata; strb_q <= s_wstrb; w_full <= 1'b1; end
      if (do_write) begin
        aw_full  <= 1'b0;
        w_full   <= 1'b0;
        s_bvalid <= 1'b1;
        s_bresp  <= OKAY;
        case (aw_q[AW-1:2])
          0: ctrl    <= merge(ctrl,    w_q, strb_q);
          2: data    <= merge(data,    w_q, strb_q);
          3: scratch <= merge(scratch, w_q, strb_q);
          default: s_bresp <= SLVERR;          // STATUS (1) and unmapped
        endcase
        if (aw_q[AW-1:2] == 0 || aw_q[AW-1:2] == 2 || aw_q[AW-1:2] == 3) nwrites <= nwrites + 16'd1;
      end else if (s_bvalid && s_bready) begin
        s_bvalid <= 1'b0;
      end
    end
  end

  // ---------------- read channels ----------------
  assign s_arready = !s_rvalid;

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      s_rvalid <= 1'b0; s_rdata <= '0; s_rresp <= OKAY;
    end else if (s_arvalid && s_arready) begin
      s_rvalid <= 1'b1;
      s_rresp  <= OKAY;
      case (s_araddr[AW-1:2])
        0: s_rdata <= ctrl;
        1: s_rdata <= {16'hD008, nwrites};
        2: s_rdata <= data;
        3: s_rdata <= scratch;
        default: begin s_rdata <= '0; s_rresp <= SLVERR; end
      endcase
    end else if (s_rvalid && s_rready) begin
      s_rvalid <= 1'b0;
    end
  end
endmodule
