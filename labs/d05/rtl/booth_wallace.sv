// D05 lab: signed multiplier, radix-4 Booth recoding + Wallace tree.
//
// 1. Booth radix-4: look at b three bits at a time (overlapping by one bit),
//    {b[2j+1], b[2j], b[2j-1]}, and turn each group into one digit in
//    {-2, -1, 0, +1, +2}. A W-bit multiplier needs only W/2 partial products
//    instead of W, and every one is 0, +-a or +-2a: a shift and an inversion, no adds.
//       000 111 -> 0     001 010 -> +a     011 -> +2a
//       100     -> -2a   101 110 -> -a
//    A negative digit is formed as ~(mag) and the "+1" of two's complement is
//    collected in one extra row (neg bits), so no partial product needs an adder.
// 2. Wallace tree: rows are reduced three at a time with carry-save adders
//    (3:2 compressors: sum = x^y^z, carry = majority << 1) until two rows are
//    left. No carry ripples anywhere in the tree, so each level costs one full adder.
//    For W = 16: 8 + 1 rows -> 6 -> 4 -> 3 -> 2, i.e. 4 levels.
// 3. One carry-propagate adder adds the last two rows. It is the slowest part of
//    the multiplier, so it is a Kogge-Stone (ks.sv) by default.
//
// Partial products are fully sign-extended to 2W bits for clarity; real designs use
// the "sign-extension prevention" trick to save the upper columns.
// W must be even.
`timescale 1ns/1ps
`default_nettype none

module booth_wallace #(
  parameter int W    = 16,
  parameter bit FAST = 1'b1     // final carry-propagate adder: 1 = Kogge-Stone, 0 = '+'
) (
  input  logic signed [W-1:0]   a,
  input  logic signed [W-1:0]   b,
  output logic signed [2*W-1:0] y
);
  localparam int NPP = W / 2;              // Booth partial products
  localparam int R0  = NPP + 1;            // + one row of negation bits
  localparam int PW  = 2 * W;              // product width

  // Constant functions, evaluated at elaboration:
  // rows at level l (each 3:2 level turns every 3 rows into 2; leftovers pass through)
  function automatic int rows_at(input int l);
    int r;
    r = R0;
    for (int k = 0; k < l; k++) r = (r / 3) * 2 + (r % 3);
    rows_at = r;                           // (Yosys 0.33 has no 'return' in functions)
  endfunction
  // number of levels until two rows remain
  function automatic int levels(input int r0);
    int r, n;
    r = r0;
    n = 0;
    for (int k = 0; k < 32; k++) if (r > 2) begin r = (r / 3) * 2 + (r % 3); n = n + 1; end
    levels = n;
  endfunction
  localparam int NL = levels(R0);

  // ---------------------------------------------------------------- Booth rows
  // row[level][index]; unused entries are 0. split_var: let Verilator treat each
  // element as its own signal (otherwise it sees the whole array as one loop).
  logic [PW-1:0] row [0:NL][0:R0-1] /* verilator split_var */;
  logic [W:0]    bx;                       // b with the implicit b[-1] = 0 appended
  logic [PW-1:0] ae, a2e;                  // a and 2a, sign-extended to 2W bits
  logic [NPP-1:0] neg;

  assign bx  = {b, 1'b0};
  assign ae  = PW'(a);                     // signed -> sign-extends
  assign a2e = PW'(a) << 1;

  for (genvar j = 0; j < NPP; j++) begin : gen_pp
    logic [2:0]    t;
    logic [PW-1:0] mag;
    assign t = bx[2*j +: 3];               // {b[2j+1], b[2j], b[2j-1]}
    always_comb begin
      unique case (t)
        3'b001, 3'b010: begin mag = ae;  neg[j] = 1'b0; end   // +a
        3'b011:         begin mag = a2e; neg[j] = 1'b0; end   // +2a
        3'b100:         begin mag = a2e; neg[j] = 1'b1; end   // -2a
        3'b101, 3'b110: begin mag = ae;  neg[j] = 1'b1; end   // -a
        default:        begin mag = '0;  neg[j] = 1'b0; end   // 0 (000, 111)
      endcase
    end
    // ~mag + 1 = -mag; the +1 goes into the neg row below
    assign row[0][j] = (neg[j] ? ~mag : mag) << (2 * j);
  end

  // the +1 of every negative partial product, at that product's weight 2^(2j)
  logic [PW-1:0] negrow;
  always_comb begin
    negrow = '0;
    for (int j = 0; j < NPP; j++) negrow[2*j] = neg[j];
  end
  assign row[0][NPP] = negrow;

  // ---------------------------------------------------------------- Wallace tree
  for (genvar l = 0; l < NL; l++) begin : gen_lvl
    localparam int RIN  = rows_at(l);
    localparam int NCSA = RIN / 3;
    localparam int ROUT = rows_at(l + 1);
    for (genvar k = 0; k < NCSA; k++) begin : gen_csa
      logic [PW-1:0] x, yy, z;
      assign x  = row[l][3*k];
      assign yy = row[l][3*k+1];
      assign z  = row[l][3*k+2];
      assign row[l+1][2*k]   = x ^ yy ^ z;                              // sum bits
      assign row[l+1][2*k+1] = ((x & yy) | (x & z) | (yy & z)) << 1;    // carry bits
    end
    for (genvar k = 3 * NCSA; k < RIN; k++) begin : gen_pass             // 0-2 leftover rows
      assign row[l+1][2*NCSA + (k - 3*NCSA)] = row[l][k];
    end
    for (genvar k = ROUT; k < R0; k++) begin : gen_zero                  // tidy unused slots
      assign row[l+1][k] = '0;
    end
  end

  // ---------------------------------------------------------------- final adder
  // FAST = 1: Kogge-Stone (ks.sv, needs 2W to be a power of 2); FAST = 0: '+'.
  // The sum is taken mod 2^(2W): that is the signed product.
  logic [PW-1:0] sum;
  if (FAST) begin : gen_ks
    logic unused_cout;
    ks #(.W(PW)) u_cpa (.a(row[NL][0]), .b(row[NL][1]), .cin(1'b0), .s(sum), .cout(unused_cout));
  end else begin : gen_plus
    assign sum = row[NL][0] + row[NL][1];
  end
  assign y = signed'(sum);
endmodule

`default_nettype wire
