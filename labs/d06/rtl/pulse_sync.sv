// D06 lab: pulse synchronizer (toggle method).
//
// A one-cycle pulse in a fast source domain can fall completely between two edges of
// a slow destination clock and never be seen. So the pulse is turned into a LEVEL
// change first: every src_pulse flips a toggle flop. The level is synchronized with
// sync_2ff, and an edge detector in the destination turns each change back into a
// one-cycle pulse.
//
//   src_pulse  _|‾|_________________|‾|______
//   tgl        ___|‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾|______     (source domain)
//   q (synced) _______|‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾|__     (2-3 destination edges later)
//   dst_pulse  _______|‾|_________________|‾|    (one destination cycle)
//
// Limit: the toggle level must stay put for at least one destination clock period,
// or two toggles can land between the same two destination edges, cancel, and both
// pulses vanish. So source pulses must be more than one destination period apart
// (measured in tb_cdc: 12 ns spacing into a 10 ns clock never loses one; 9 ns does).
// Leave margin for the one-cycle uncertainty of the synchronizer: two periods is a
// safe rule. When pulses can come faster, use a handshake (hs_sync.sv) or an
// asynchronous FIFO.
`timescale 1ns/1ps
`default_nettype none

module pulse_sync (
  input  logic src_clk,
  input  logic src_rst_n,
  input  logic src_pulse,
  input  logic dst_clk,
  input  logic dst_rst_n,
  output logic dst_pulse
);
  logic tgl, q, q_d;

  always_ff @(posedge src_clk or negedge src_rst_n)
    if (!src_rst_n)     tgl <= 1'b0;
    else if (src_pulse) tgl <= ~tgl;

  sync_2ff #(.W(1)) u_sync (.clk(dst_clk), .rst_n(dst_rst_n), .d(tgl), .q(q));

  always_ff @(posedge dst_clk or negedge dst_rst_n)
    if (!dst_rst_n) q_d <= 1'b0;
    else            q_d <= q;

  assign dst_pulse = q ^ q_d;
endmodule

`default_nettype wire
