// D08 lab: an APB4 slave with four 32-bit registers and programmable wait states.
//
//   offset  name   access
//   0x0     ID     RO      the ID parameter; a write gets PSLVERR
//   0x4     R1     RW      byte strobes (PSTRB)
//   0x8     R2     RW
//   0xC     R3     RW
//   other   -      -       PSLVERR
//
// WAITS = number of wait states in every ACCESS phase (PREADY low for WAITS cycles).
module apb_regs #(
  parameter logic [31:0] ID    = 32'h0000_0000,
  parameter int          WAITS = 0
) (
  input  logic        pclk,
  input  logic        presetn,
  input  logic        psel,
  input  logic        penable,
  input  logic        pwrite,
  input  logic [7:0]  paddr,
  input  logic [31:0] pwdata,
  input  logic [3:0]  pstrb,
  output logic [31:0] prdata,
  output logic        pready,
  output logic        pslverr
);
  logic [31:0] r1, r2, r3;
  logic [3:0]  cnt;

  wire access = psel && penable;
  assign pready = access && (cnt == WAITS[3:0]);

  wire [5:0] idx = paddr[7:2];
  wire bad = (idx > 6'd3) || (pwrite && idx == 6'd0);
  assign pslverr = pready && bad;

  always_comb begin
    case (idx)
      6'd0:    prdata = ID;
      6'd1:    prdata = r1;
      6'd2:    prdata = r2;
      6'd3:    prdata = r3;
      default: prdata = 32'h0;
    endcase
  end

  function automatic logic [31:0] merge(input logic [31:0] old, input logic [31:0] nw, input logic [3:0] strb);
    logic [31:0] r;
    for (int i = 0; i < 4; i++) r[8*i +: 8] = strb[i] ? nw[8*i +: 8] : old[8*i +: 8];
    merge = r;
  endfunction

  always_ff @(posedge pclk or negedge presetn) begin
    if (!presetn) begin
      cnt <= '0; r1 <= '0; r2 <= '0; r3 <= '0;
    end else begin
      cnt <= (access && !pready) ? cnt + 4'd1 : 4'd0;
      if (pready && pwrite && !bad) begin
        case (idx)
          6'd1: r1 <= merge(r1, pwdata, pstrb);
          6'd2: r2 <= merge(r2, pwdata, pstrb);
          6'd3: r3 <= merge(r3, pwdata, pstrb);
          default: ;
        endcase
      end
    end
  end
endmodule
