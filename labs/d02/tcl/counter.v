// D02 lab: a parameterised counter for the Yosys Tcl sweep.
`default_nettype none
module counter #(parameter W = 8) (
  input  wire         clk, rst_n, en,
  output reg  [W-1:0] q
);
  always @(posedge clk or negedge rst_n)
    if (!rst_n)  q <= {W{1'b0}};
    else if (en) q <= q + 1'b1;
endmodule
`default_nettype wire
