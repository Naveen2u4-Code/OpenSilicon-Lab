// D03 lab: a decoder with deliberate coding mistakes.
// It simulates "fine" for the cases you happen to test, but synthesis infers
// latches. Step 4 of the lab asks you to find them with Verilator and Yosys,
// then fix the block. Do not copy this style.
`timescale 1ns/1ps
`default_nettype none   // a typo in a signal name is now an error, not a new wire

module latch_bug (
  input  wire [1:0] sel,
  input  wire [7:0] a,
  input  wire [7:0] b,
  input  wire [7:0] c,
  output reg  [7:0] y,
  output reg        valid
);
  always @* begin
    case (sel)
      2'd0: begin y = a; valid = 1'b1; end
      2'd1: begin y = b;               end   // mistake 1: valid not assigned
      2'd2: begin y = c; valid = 1'b1; end
      // mistake 2: no 2'd3 item and no default -> y and valid keep old values
    endcase
  end
endmodule

`default_nettype wire    // restore the default for files compiled after this one
