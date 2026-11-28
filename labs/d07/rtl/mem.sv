// D07 lab: unified memory for the single-cycle core (simulation model).
// 64 KiB at 0x0001_0000, word organised, two combinational read ports (instruction
// and data) and one byte-enabled write port. Loaded from a hex file of 32-bit words.
`default_nettype none

module mem #(
  parameter logic [31:0] BASE  = 32'h0001_0000,
  parameter int          WORDS = 16384
) (
  input  logic        clk,
  input  logic [31:0] iaddr,
  output logic [31:0] irdata,
  input  logic [31:0] daddr,
  input  logic [31:0] dwdata,
  input  logic [3:0]  dwstrb,
  output logic [31:0] drdata
);
  logic [31:0] m [WORDS];
  logic [31:0] iw, dw;                       // word indices
  assign iw = (iaddr - BASE) >> 2;
  assign dw = (daddr - BASE) >> 2;
  assign irdata = (iw < WORDS) ? m[iw[13:0]] : 32'h0000_0000;
  assign drdata = (dw < WORDS) ? m[dw[13:0]] : 32'h0000_0000;
  always_ff @(posedge clk)
    if (dw < WORDS)
      for (int i = 0; i < 4; i++)
        if (dwstrb[i]) m[dw[13:0]][8*i +: 8] <= dwdata[8*i +: 8];
endmodule

`default_nettype wire
