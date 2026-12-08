// F03 lab: how strong is the signal?  acc = acc - acc/16 + (x - 128)^2, a running average of the energy.
// The same arithmetic in five versions. They differ only in where the registers are:
//   MODE 0  one clock for everything: subtract, square, add
//   MODE 1  pipeline: a register after the subtraction and one after the square
//   MODE 2  deeper pipeline: the square itself takes two clocks
//   MODE 3  the logic of MODE 0, but the result is taken 3 clocks after x changed (a multicycle path)
//   MODE 4  the logic of MODE 0 with three spare registers behind the square, for the tool to move (retiming)
// x_new comes at most every 4th clock, so MODE 3 has the time; and nobody minds if acc is a few clocks later.
module energy #(parameter int MODE = 0) (
  input  logic        clk,
  input  logic [7:0]  x,
  input  logic        x_new,
  output logic [18:0] acc
);
  logic [4:0] v = '0;                          // x_new, 1 to 5 clocks later
  always_ff @(posedge clk) v <= {v[3:0], x_new};

  wire signed [8:0] diff = $signed({1'b0, x}) - 9'sd128;
  logic [15:0] sq;                             // (x - 128)^2, at most 16384
  logic        en;                             // sq is ready
  initial acc = '0;
  always_ff @(posedge clk)
    if (en) acc <= acc - (acc >> 4) + sq;      // a loop through acc: no register can be added here

  generate
    case (MODE)
    1: begin : g_pipe
      logic signed [8:0] d;
      always_ff @(posedge clk) begin
        d  <= diff;
        sq <= 16'(d * d);
      end
      assign en = v[1];
    end
    2: begin : g_deep
      logic [7:0]  m;                          // |x - 128|
      logic [11:0] lo, hi;
      always_ff @(posedge clk) begin
        m  <= 8'(diff < 0 ? -diff : diff);
        lo <= m * m[3:0];                      // m * m = m * m[3:0] + 16 * m * m[7:4]
        hi <= m * m[7:4];
        sq <= 16'(lo) + {hi, 4'b0};
      end
      assign en = v[2];
    end
    4: begin : g_retime
      logic [15:0] s1, s2;
      always_ff @(posedge clk) begin
        s1 <= 16'(diff * diff);
        s2 <= s1;
        sq <= s2;
      end
      assign en = v[2];
    end
    default: begin : g_flat
      assign sq = 16'(diff * diff);
      assign en = (MODE == 3) ? v[1] : x_new;
    end
    endcase
  endgenerate
endmodule
