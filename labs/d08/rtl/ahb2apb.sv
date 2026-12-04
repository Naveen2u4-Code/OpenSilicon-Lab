// D08 lab: AHB-Lite slave to APB master bridge with a two-slave address decoder.
//
//   HADDR[11:8] = 0  -> APB slave 0 (PSEL0)
//   HADDR[11:8] = 1  -> APB slave 1 (PSEL1)
//   anything else    -> no slave: the bridge answers with an AHB ERROR itself
//
// One AHB transfer becomes one APB transfer: SETUP (PSEL=1, PENABLE=0) then ACCESS
// (PENABLE=1) until PREADY. HREADYOUT stays low meanwhile. A PSLVERR, or an address
// with no slave, gives the two-cycle AHB ERROR response (HRESP=1 with HREADYOUT low,
// then HRESP=1 with HREADYOUT high). Word transfers only (HSIZE is not used).
module ahb2apb (
  input  logic        hclk,
  input  logic        hresetn,
  // AHB-Lite slave side
  input  logic        hsel,
  input  logic [11:0] haddr,
  input  logic [1:0]  htrans,     // 2'b10 NONSEQ, 2'b11 SEQ start a transfer
  input  logic        hwrite,
  input  logic [31:0] hwdata,
  input  logic        hready,     // HREADY of the bus (here: our own HREADYOUT)
  output logic        hreadyout,
  output logic        hresp,      // 0 OKAY, 1 ERROR
  output logic [31:0] hrdata,
  // APB master side, shared signals
  output logic [7:0]  paddr,
  output logic        penable,
  output logic        pwrite,
  output logic [31:0] pwdata,
  output logic [3:0]  pstrb,
  // one select and one return path per slave
  output logic        psel0,
  output logic        psel1,
  input  logic [31:0] prdata0,
  input  logic [31:0] prdata1,
  input  logic        pready0,
  input  logic        pready1,
  input  logic        pslverr0,
  input  logic        pslverr1
);
  typedef enum logic [2:0] {IDLE, SETUP, ACCESS, ERR1, ERR2} state_t;
  state_t state;

  logic [11:0] addr_q;
  logic        write_q;
  logic [31:0] wdata_q;

  // address decoding
  wire [3:0] region   = addr_q[11:8];
  wire       sel0     = (region == 4'd0);
  wire       sel1     = (region == 4'd1);
  wire       start    = hsel && htrans[1] && hready;          // a new address phase is accepted
  wire       mapped_n = (haddr[11:8] == 4'd0) || (haddr[11:8] == 4'd1);

  wire       pready_m  = sel0 ? pready0  : pready1;
  wire       pslverr_m = sel0 ? pslverr0 : pslverr1;

  // the bridge can take a new address phase whenever it is driving HREADYOUT high
  wire       done_ok   = (state == ACCESS) && pready_m && !pslverr_m;

  always_ff @(posedge hclk or negedge hresetn) begin
    if (!hresetn) begin
      state <= IDLE; addr_q <= '0; write_q <= 1'b0; wdata_q <= '0;
    end else begin
      case (state)
        IDLE, ERR2: if (start) begin
          addr_q <= haddr; write_q <= hwrite;
          if (mapped_n) state <= SETUP; else state <= ERR1;
        end else state <= IDLE;
        SETUP: begin
          wdata_q <= hwdata;                                  // AHB data phase: HWDATA is valid now
          state   <= ACCESS;
        end
        ACCESS: if (pready_m) begin
          if (pslverr_m) state <= ERR1;
          else if (start) begin                               // pipelined: next address phase arrives now
            addr_q <= haddr; write_q <= hwrite;
            if (mapped_n) state <= SETUP; else state <= ERR1;
          end else state <= IDLE;
        end
        ERR1: state <= ERR2;
        default: state <= IDLE;
      endcase
    end
  end

  // AHB side
  assign hreadyout = (state == IDLE) || (state == ERR2) || done_ok;
  assign hresp     = (state == ERR1) || (state == ERR2);
  assign hrdata    = sel0 ? prdata0 : prdata1;

  // APB side
  wire in_xfer = (state == SETUP) || (state == ACCESS);
  assign paddr   = addr_q[7:0];
  assign pwrite  = write_q;
  assign pwdata  = (state == SETUP) ? hwdata : wdata_q;
  assign pstrb   = write_q ? 4'hF : 4'h0;
`ifdef BUG_NO_SETUP
  assign penable = in_xfer;                                    // BUG: PENABLE already high in SETUP
`else
  assign penable = (state == ACCESS);
`endif
  assign psel0   = in_xfer && sel0;
  assign psel1   = in_xfer && sel1;
endmodule
