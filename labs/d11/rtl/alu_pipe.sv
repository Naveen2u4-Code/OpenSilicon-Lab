// D11 lab: the design under test. The D03 8-bit ALU (rtl/alu8.v) behind one pipeline
// register, with a valid signal in and out.
//
// Interface contract (what the assertions in tb/alu_sva.sv check):
//   - in_valid is sampled at each rising edge; one cycle later out_valid is 1 and
//     y, z, n, c, v hold the result for the operands and op of that cycle
//   - out_valid = in_valid delayed by exactly one cycle, never longer
//   - while out_valid is 0, y and the flags keep their last value (they do not change)
//   - after reset out_valid is 0, y and the flags are 0
//
// Bugs (compile with +define+BUG_1 ... BUG_4, or `make bugs`):
//   BUG_1  SUB with a == b reports a borrow (c = 1)
//   BUG_2  ADD of 0x80 + 0x80 (-128 + -128) misses the overflow (v = 0)
//   BUG_3  after a SAR, out_valid stays high one cycle too long
//   BUG_4  the result register loads every cycle, so y changes while out_valid is 0
`timescale 1ns/1ps
`default_nettype none

module alu_pipe (
  input  wire       clk,
  input  wire       rst_n,
  input  wire       in_valid,
  input  wire [7:0] a,
  input  wire [7:0] b,
  input  wire [2:0] op,
  output reg        out_valid,
  output reg  [7:0] y,
  output reg        z, n, c, v
);
  wire [7:0] y_d;
  wire       z_d, n_d, c_d, v_d;
  alu8 #(.WIDTH(8)) u_alu (.a(a), .b(b), .op(op), .y(y_d), .z(z_d), .n(n_d), .c(c_d), .v(v_d));

  // the bugs live here, between the ALU and the register
  wire c_bug = c_d
`ifdef BUG_1
               | (op == 3'b001 && a == b)
`endif
               ;
  wire v_bug = v_d
`ifdef BUG_2
               & !(op == 3'b000 && a == 8'h80 && b == 8'h80)
`endif
               ;
`ifdef BUG_4
  wire load = 1'b1;
`else
  wire load = in_valid;
`endif
  reg  last_sar;                                  // only used by BUG_3

  always @(posedge clk or negedge rst_n)
    if (!rst_n) begin
      out_valid <= 1'b0;
      last_sar  <= 1'b0;
      {y, z, n, c, v} <= '0;
    end else begin
      last_sar <= in_valid && op == 3'b111;
`ifdef BUG_3
      out_valid <= in_valid || last_sar;
`else
      out_valid <= in_valid;
`endif
      if (load) {y, z, n, c, v} <= {y_d, z_d, n_d, c_bug, v_bug};
    end
endmodule

`default_nettype wire
