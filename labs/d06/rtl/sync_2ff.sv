// D06 lab: multi-flop synchronizer for signals that cross into the clk domain.
//
// The first flop may go metastable when d changes close to the clock edge. It then has
// one whole clock period to settle before the second flop samples it. The output is
// safe to use, but it is the input delayed by STAGES (or STAGES + 1) clock edges:
// which one depends on where in the period d changed, and cannot be predicted.
//
// Rules:
//   * d must come straight from a flop in the source domain (no logic in front: a
//     combinational glitch can be captured as a real pulse).
//   * Synchronize single bits, or multi-bit values where only ONE bit changes at a
//     time (Gray-coded counters). Several bits changing together may be captured
//     partly old and partly new: a value that never existed.
//   * No logic between the stages. Keep the flops next to each other in layout.
//
// META_INJECT (simulation only): RTL simulation never goes metastable: every flop
// samples a clean 0 or 1. Compile with +define+META_INJECT to model what silicon does.
// Each bit remembers when it last changed; at a clock edge, a bit that changed less
// than META_WINDOW ns earlier is inside the flop's timing window and resolves randomly
// to its old or its new value. (Real windows are tens of picoseconds. The default of
// 1 ns makes the rare event common enough to see in a short simulation.)
`timescale 1ns/1ps
`default_nettype none

module sync_2ff #(
  parameter int W      = 1,
  parameter int STAGES = 2          // 2 is the usual choice; 3 for very fast clocks
) (
  input  logic         clk,
  input  logic         rst_n,       // reset of the destination domain
  input  logic [W-1:0] d,           // from a flop in the source domain
  output logic [W-1:0] q
);
  logic [W-1:0] s [STAGES];         // s[0] is the flop that may go metastable

`ifdef META_INJECT
`ifndef META_WINDOW
`define META_WINDOW 1.0
`endif
  real          t_chg [W];
  logic [W-1:0] d_seen = '0;
  int           n_meta = 0;         // how many bits were resolved the "wrong" way

  initial for (int i = 0; i < W; i++) t_chg[i] = -1.0e9;
  always @(d)
    for (int i = 0; i < W; i++)
      if (d[i] !== d_seen[i]) begin t_chg[i] = $realtime; d_seen[i] = d[i]; end

  // what the first flop captures at this edge
  function automatic logic [W-1:0] capture(input logic [W-1:0] v);
    for (int i = 0; i < W; i++)
      if ($realtime - t_chg[i] < `META_WINDOW && $urandom % 2 == 1) begin
        v[i] = ~v[i];               // resolved to the value before the change
        n_meta++;
      end
    capture = v;
  endfunction
`else
  function automatic logic [W-1:0] capture(input logic [W-1:0] v);
    capture = v;
  endfunction
`endif

  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) begin
      for (int i = 0; i < STAGES; i++) s[i] <= '0;
    end else begin
      s[0] <= capture(d);
      for (int i = 1; i < STAGES; i++) s[i] <= s[i-1];
    end

  assign q = s[STAGES-1];
endmodule

`default_nettype wire
