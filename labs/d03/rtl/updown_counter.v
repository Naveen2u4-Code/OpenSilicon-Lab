// D03 lab: parameterised up/down counter.
//
//   rst_n  asynchronous, active-low reset to 0
//   load   synchronous parallel load of d (highest priority after reset)
//   en     count enable
//   up     1 = count up, 0 = count down (wraps around at both ends)
//   tc     terminal count: high while the counter sits at the value where the
//          next enabled count wraps (all ones counting up, zero counting down)
//
// Sequential logic: always @(posedge clk ...) with non-blocking assignments only.
`timescale 1ns/1ps
`default_nettype none   // a typo in a signal name is now an error, not a new wire

module updown_counter #(
  parameter WIDTH = 4
) (
  input  wire             clk,
  input  wire             rst_n,
  input  wire             en,
  input  wire             up,
  input  wire             load,
  input  wire [WIDTH-1:0] d,
  output reg  [WIDTH-1:0] q,
  output wire             tc
);
  always @(posedge clk or negedge rst_n) begin
    if (!rst_n)
      q <= {WIDTH{1'b0}};
    else if (load)
      q <= d;
    else if (en)
      q <= up ? q + 1'b1 : q - 1'b1;
    // no final else: a flip-flop simply keeps its value, which is what we want.
    // (In a clocked block this is NOT a latch: the storage is the flip-flop.)
  end

  assign tc = up ? (q == {WIDTH{1'b1}}) : (q == {WIDTH{1'b0}});
endmodule

`default_nettype wire    // restore the default for files compiled after this one
