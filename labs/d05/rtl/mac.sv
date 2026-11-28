// D05 lab: 16-bit fixed-point multiply-accumulate (MAC) unit.
//
// Data format: a, b are Q1.15 (signed, 1 sign bit, 15 fraction bits, range [-1, 1)).
//   product  a*b   is Q2.30  (32 bits)
//   acc            is Q(ACC_W-30).30: ACC_W = 40 gives 8 guard bits, so at least
//                  2^8 = 256 full-scale products can be summed without overflow
//   y              is acc rounded (half up) and saturated back to Q1.15
//
// PIPE = 1 (default), three register stages, one result per clock:
//   S1  register a, b, valid, clr          (inputs arrive from a long route / memory)
//   S2  multiply, register the product     (the multiplier is the slow part)
//   S3  accumulate: acc <= clr ? p : acc + p
//   latency: in_valid at cycle n -> acc_valid at cycle n+3
// PIPE = 0: the same arithmetic in one stage: acc <= acc + a*b, latency 1.
//   Same function, a much longer critical path (multiplier + adder in one cycle).
//
// BOOTH = 1 uses booth_wallace.sv; BOOTH = 0 uses '*' and lets the synthesis
// tool build the multiplier.
`timescale 1ns/1ps
`default_nettype none

module mac #(
  parameter int ACC_W = 40,
  parameter bit PIPE  = 1'b1,
  parameter bit BOOTH = 1'b1
) (
  input  logic                    clk,
  input  logic                    rst_n,
  input  logic                    in_valid,
  input  logic                    clr,        // with in_valid: start a new sum with this product
  input  logic signed [15:0]      a,          // Q1.15
  input  logic signed [15:0]      b,          // Q1.15
  output logic                    acc_valid,
  output logic signed [ACC_W-1:0] acc,        // Q(ACC_W-30).30
  output logic signed [15:0]      y           // Q1.15, rounded and saturated
);
  // ---------------------------------------------------------------- stage 1
  logic               v1, c1;
  logic signed [15:0] a1, b1;

  // ---------------------------------------------------------------- stage 2
  logic               v2, c2;
  logic signed [31:0] p_c, p2;               // Q2.30 product (comb, registered)

  if (PIPE) begin : gen_pipe
    // control (valid, clr) is reset; data registers are not (valid qualifies them)
    always_ff @(posedge clk or negedge rst_n)
      if (!rst_n) begin v1 <= 1'b0; c1 <= 1'b0; v2 <= 1'b0; c2 <= 1'b0; end
      else        begin v1 <= in_valid; c1 <= clr; v2 <= v1; c2 <= c1; end
    always_ff @(posedge clk) begin
      a1 <= a;
      b1 <= b;
      p2 <= p_c;
    end
  end else begin : gen_comb
    assign {v1, c1, a1, b1} = {in_valid, clr, a, b};
    assign {v2, c2, p2}     = {v1, c1, p_c};
  end

  if (BOOTH) begin : gen_booth
    booth_wallace #(.W(16)) u_mul (.a(a1), .b(b1), .y(p_c));
  end else begin : gen_star
    assign p_c = a1 * b1;
  end

  // ---------------------------------------------------------------- stage 3
  logic signed [ACC_W-1:0] p_ext;
  assign p_ext = ACC_W'(p2);                 // sign-extend Q2.30 to the accumulator

  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) begin
      acc       <= '0;
      acc_valid <= 1'b0;
    end else begin
      acc_valid <= v2;
      if (v2) acc <= c2 ? p_ext : acc + p_ext;
    end

  // ---------------------------------------------------------------- output format
  // Q(ACC_W-30).30 -> Q1.15: add half an LSB (2^14), drop 15 fraction bits, saturate.
  localparam int RW = ACC_W - 15;
  /* verilator lint_off UNUSEDSIGNAL */     // acc_r[14:0] are the dropped fraction bits
  logic signed [ACC_W:0] acc_r;              // one extra bit: the rounding add cannot overflow
  /* verilator lint_on UNUSEDSIGNAL */
  logic signed [RW:0]    q;
  assign acc_r = (ACC_W+1)'(acc) + (ACC_W+1)'(1 <<< 14);
  assign q     = acc_r[ACC_W:15];            // arithmetic shift right by 15
  assign y = (q >  (RW+1)'(32767)) ? 16'sh7FFF :     // saturate high: +0.99997
             (q < -(RW+1)'(32768)) ? 16'sh8000 :     // saturate low:  -1.0
                                     q[15:0];
endmodule

`default_nettype wire
