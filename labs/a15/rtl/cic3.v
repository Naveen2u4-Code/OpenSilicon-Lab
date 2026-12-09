// A15 lab: third-order CIC (sinc^3) decimation filter for a 1-bit sigma-delta stream. No multipliers.
//   bit_in   modulator output: 1 means +1, 0 means -1
//   out      one word every R clocks, when valid is high; full scale is +/- R^3
module cic3 #(
  parameter R = 64,                              // decimation ratio
  parameter W = 2 + 3 * $clog2(R)                // enough bits for +/- R^3: no overflow at the output
) (
  input                     clk, rst_n, bit_in,
  output reg signed [W-1:0] out,
  output reg                valid
);
  wire signed [W-1:0] x = bit_in ? 1 : -1;
  reg  signed [W-1:0] i1, i2, i3;                // integrators, at the fast clock
  reg  signed [W-1:0] d1, d2, d3;                // delays of the differentiators, once every R clocks
  reg  [$clog2(R)-1:0] cnt;
  wire signed [W-1:0] c1 = i3 - d1, c2 = c1 - d2, c3 = c2 - d3;

  always @(posedge clk or negedge rst_n)
    if (!rst_n) begin
      i1 <= 0; i2 <= 0; i3 <= 0; d1 <= 0; d2 <= 0; d3 <= 0; cnt <= 0; out <= 0; valid <= 0;
    end else begin
      i1 <= i1 + x;  i2 <= i2 + i1;  i3 <= i3 + i2;     // these may wrap round: harmless in two's complement
      cnt <= cnt + 1'b1;
      valid <= (cnt == R - 1);
      if (cnt == R - 1) begin
        d1 <= i3;  d2 <= c1;  d3 <= c2;  out <= c3;
      end
    end
endmodule
