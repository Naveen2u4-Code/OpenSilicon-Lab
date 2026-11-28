// D03 lab: universal shift register, built with generate.
//
//   mode  action
//   00    hold
//   01    shift right: q <= {sin_r, q[W-1:1]}   (serial in at the MSB, out at q[0])
//   10    shift left : q <= {q[W-2:0], sin_l}   (serial in at the LSB, out at q[W-1])
//   11    parallel load: q <= d
//
// Each bit is one 4:1 mux in front of one flip-flop. A generate-for loop
// stamps out WIDTH copies; the end bits pick up the serial inputs.
// After elaboration the flops are named gen_bit[0].q_r ... gen_bit[W-1].q_r.
`timescale 1ns/1ps
`default_nettype none   // a typo in a signal name is now an error, not a new wire

module shift_reg #(
  parameter WIDTH = 8
) (
  input  wire             clk,
  input  wire             rst_n,
  input  wire [1:0]       mode,
  input  wire             sin_r,   // serial input for shift right
  input  wire             sin_l,   // serial input for shift left
  input  wire [WIDTH-1:0] d,
  output wire [WIDTH-1:0] q
);
  localparam [1:0] HOLD = 2'b00, SHR = 2'b01, SHL = 2'b10, LOAD = 2'b11;

  genvar i;
  generate
    for (i = 0; i < WIDTH; i = i + 1) begin : gen_bit
      // neighbours, with the serial inputs at the two ends
      wire from_left  = (i == WIDTH - 1) ? sin_r : q[(i == WIDTH - 1) ? i : i + 1];
      wire from_right = (i == 0)         ? sin_l : q[(i == 0) ? i : i - 1];
      reg  q_r;

      always @(posedge clk or negedge rst_n) begin
        if (!rst_n)
          q_r <= 1'b0;
        else
          case (mode)
            HOLD:    q_r <= q_r;
            SHR:     q_r <= from_left;
            SHL:     q_r <= from_right;
            LOAD:    q_r <= d[i];
            default: q_r <= q_r;           // unreachable: all 4 codes listed
          endcase
      end

      assign q[i] = q_r;
    end
  endgenerate
endmodule

`default_nettype wire    // restore the default for files compiled after this one
