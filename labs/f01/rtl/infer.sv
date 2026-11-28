// F01 lab: small blocks used to see how synthesis maps RTL onto FPGA resources.
// "make map" synthesises each one for the iCE40 UP5K and counts the cells it used.
`default_nettype none

// N-bit counter: one LUT and one SB_CARRY per bit, plus N flip-flops.
module cnt #(parameter int N = 16) (
  input  logic         clk, rst,
  output logic [N-1:0] q
);
  always_ff @(posedge clk) q <= rst ? '0 : q + 1'b1;
endmodule

// N-input AND: a tree of 4-input LUTs, ceil((N-1)/3) of them.
module wide_and #(parameter int N = 16) (
  input  logic         clk,
  input  logic [N-1:0] a,
  output logic         y
);
  logic [N-1:0] r;
  always_ff @(posedge clk) begin r <= a; y <= &r; end    // registered, so timing is flop-to-flop
endmodule

// N-input parity (XOR of every bit): same LUT count as wide_and.
module parity #(parameter int N = 16) (
  input  logic         clk,
  input  logic [N-1:0] a,
  output logic         y
);
  logic [N-1:0] r;
  always_ff @(posedge clk) begin r <= a; y <= ^r; end
endmodule

// 512 x 8 memory with a REGISTERED read: synthesis maps it to one SB_RAM40_4K block RAM.
module ram_sync #(parameter int AW = 9, parameter int DW = 8) (
  input  logic          clk, we,
  input  logic [AW-1:0] waddr, raddr,
  input  logic [DW-1:0] wdata,
  output logic [DW-1:0] rdata
);
  logic [DW-1:0] mem [1 << AW];
  always_ff @(posedge clk) begin
    if (we) mem[waddr] <= wdata;
    rdata <= mem[raddr];
  end
endmodule

// The same memory with a COMBINATIONAL read: block RAM cannot do that, and the iCE40 has
// no LUT RAM, so it becomes 4096 flip-flops plus a read multiplexer.
module ram_async #(parameter int AW = 9, parameter int DW = 8) (
  input  logic          clk, we,
  input  logic [AW-1:0] waddr, raddr,
  input  logic [DW-1:0] wdata,
  output logic [DW-1:0] rdata
);
  logic [DW-1:0] mem [1 << AW];
  always_ff @(posedge clk) if (we) mem[waddr] <= wdata;
  assign rdata = mem[raddr];
endmodule

// 16 x 16 multiply-accumulate. With -dsp it maps to one SB_MAC16; without, to LUTs.
module mac16 (
  input  logic        clk, rst,
  input  logic [15:0] a, b,
  output logic [31:0] acc
);
  always_ff @(posedge clk) acc <= rst ? '0 : acc + a * b;
endmodule

`default_nettype wire
