// D03 lab: 8-bit ALU with Z, N, C, V flags.
//
//   op   mnemonic  result                  C (carry)                V (signed overflow)
//   000  ADD       a + b                   carry out of bit 7       sign(a)==sign(b) != sign(y)
//   001  SUB       a - b                   borrow: 1 when a < b     sign(a)!=sign(b), sign(y)!=sign(a)
//   010  AND       a & b                   0                        0
//   011  OR        a | b                   0                        0
//   100  XOR       a ^ b                   0                        0
//   101  SHL       a << 1                  bit shifted out (a[7])   0
//   110  SHR       a >> 1  (logical)       bit shifted out (a[0])   0
//   111  SAR       a >>> 1 (arithmetic)    bit shifted out (a[0])   0
//
//   Z = (y == 0)   N = y[7]
//
// Purely combinational, written to synthesize cleanly:
//   * one always @* block, blocking assignments only
//   * every output gets a default value first, so no latch can be inferred
//   * case has a default branch
`timescale 1ns/1ps
`default_nettype none   // a typo in a signal name is now an error, not a new wire

module alu8 #(
  parameter WIDTH = 8
) (
  input  wire [WIDTH-1:0] a,
  input  wire [WIDTH-1:0] b,
  input  wire [2:0]       op,
  output reg  [WIDTH-1:0] y,
  output wire             z,      // zero
  output wire             n,      // negative (sign bit of y)
  output reg              c,      // carry / borrow / shifted-out bit
  output reg              v       // signed overflow
);
  localparam [2:0] OP_ADD = 3'b000,
                   OP_SUB = 3'b001,
                   OP_AND = 3'b010,
                   OP_OR  = 3'b011,
                   OP_XOR = 3'b100,
                   OP_SHL = 3'b101,
                   OP_SHR = 3'b110,
                   OP_SAR = 3'b111;

  localparam MSB = WIDTH - 1;

  // one extra bit catches the carry (ADD) or the borrow (SUB)
  wire [WIDTH:0] sum  = {1'b0, a} + {1'b0, b};
  wire [WIDTH:0] diff = {1'b0, a} - {1'b0, b};

  always @* begin
    // defaults: every output is assigned on every path -> no latches
    y = {WIDTH{1'b0}};
    c = 1'b0;
    v = 1'b0;
    case (op)
      OP_ADD: begin
        y = sum[MSB:0];
        c = sum[WIDTH];
        v = (a[MSB] == b[MSB]) && (y[MSB] != a[MSB]);
      end
      OP_SUB: begin
        y = diff[MSB:0];
        c = diff[WIDTH];                       // 1 = borrow (a < b, unsigned)
        v = (a[MSB] != b[MSB]) && (y[MSB] != a[MSB]);
      end
      OP_AND: y = a & b;
      OP_OR:  y = a | b;
      OP_XOR: y = a ^ b;
      OP_SHL: begin y = a << 1;  c = a[MSB]; end
      OP_SHR: begin y = a >> 1;  c = a[0];   end
      OP_SAR: begin y = $unsigned($signed(a) >>> 1); c = a[0]; end
      default: ;                              // all 8 codes are listed; kept for style
    endcase
  end

  assign z = (y == {WIDTH{1'b0}});
  assign n = y[MSB];
endmodule

`default_nettype wire    // restore the default for files compiled after this one
