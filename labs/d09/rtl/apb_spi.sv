// D09 lab: APB SPI master, one byte per transfer, all four modes.
//
//   offset  name    access  bits
//   0x00    DATA    W       write: start an 8-bit transfer, MSB first (ignored while busy)
//                   R       the byte received in the last transfer
//   0x04    STATUS  R       [0] busy
//   0x08    CTRL    RW      [0] CPOL  [1] CPHA  [15:8] DIV: each SCK half-period is DIV+1 clocks
//   0x0C    CS      RW      [0] 1 = chip select active (cs_n low). Software frames a command:
//                           CS=1, write bytes, CS=0.
//   other   -       -       PSLVERR
//
// SPI mode = {CPOL, CPHA}. SCK idles at CPOL. The "leading" edge is the first edge of each bit
// period, the "trailing" edge the second.
//   CPHA = 0: data is set up before the first edge; both sides sample on leading edges and
//             change their output on trailing edges.
//   CPHA = 1: outputs change on leading edges; both sides sample on trailing edges.
`default_nettype none

module apb_spi (
  input  logic        pclk,
  input  logic        presetn,
  input  logic        psel,
  input  logic        penable,
  input  logic        pwrite,
  input  logic [11:0] paddr,
  input  logic [31:0] pwdata,
  output logic [31:0] prdata,
  output logic        pready,
  output logic        pslverr,
  output logic        sck,
  output logic        mosi,
  input  logic        miso,
  output logic        cs_n
);
  logic       cpol, cpha, cs, busy;
  logic [7:0] div, cnt, txsh, rxsh, rx_data;
  logic [4:0] edgen;                       // 16 SCK edges per byte

  wire access = psel && penable;
  wire [9:0] idx = paddr[11:2];
  wire bad   = idx > 10'd3;
  assign pready  = 1'b1;
  assign pslverr = access && bad;
  wire wr = access && pwrite && !bad;
  wire leading = !edgen[0];               // edges 0, 2, 4, ... start a bit period

  always_ff @(posedge pclk or negedge presetn) begin
    if (!presetn) begin
      cpol <= 1'b0; cpha <= 1'b0; div <= 8'd2; cs <= 1'b0; busy <= 1'b0;
      cnt <= '0; edgen <= '0; txsh <= '0; rxsh <= '0; rx_data <= '0; sck <= 1'b0; mosi <= 1'b0;
    end else begin
      if (wr && idx == 10'd2 && !busy) begin cpol <= pwdata[0]; cpha <= pwdata[1]; div <= pwdata[15:8]; sck <= pwdata[0]; end
      if (wr && idx == 10'd3) cs <= pwdata[0];
      if (wr && idx == 10'd0 && !busy) begin
        busy <= 1'b1; cnt <= '0; edgen <= '0; txsh <= pwdata[7:0];
        if (!cpha) mosi <= pwdata[7];      // CPHA 0: first bit is on the line before any edge
      end else if (busy) begin
        if (cnt == div) begin
          cnt <= '0;
          sck <= ~sck;
          if (leading ^ cpha) rxsh <= {rxsh[6:0], miso};            // sample edge
          else begin                                                // shift edge
            if (cpha) begin mosi <= txsh[7]; txsh <= {txsh[6:0], 1'b0}; end
            else      begin mosi <= txsh[6]; txsh <= {txsh[6:0], 1'b0}; end
          end
          if (edgen == 5'd15) begin
            busy <= 1'b0;
            rx_data <= (cpha) ? {rxsh[6:0], miso} : rxsh;           // CPHA 1 samples on the last edge
          end
          edgen <= edgen + 5'd1;
        end else cnt <= cnt + 8'd1;
      end
    end
  end
  assign cs_n = ~cs;

  always_comb begin
    case (idx)
      10'd0:   prdata = {24'h0, rx_data};
      10'd1:   prdata = {31'h0, busy};
      10'd2:   prdata = {16'h0, div, 6'h0, cpha, cpol};
      10'd3:   prdata = {31'h0, cs};
      default: prdata = 32'h0;
    endcase
  end
endmodule
`default_nettype wire
