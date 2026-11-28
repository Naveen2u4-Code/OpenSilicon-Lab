// D06 lab: four-phase req/ack handshake that carries a data word across clocks.
//
// The data bus is NOT synchronized. It is held stable by the source while a single
// control bit (req) crosses, and the destination only samples it after it has seen
// req through its synchronizer. By then the data has been stable for at least two
// destination clocks, so every bit is captured cleanly. This "qualified data" idea
// also explains why an async FIFO's memory needs no synchronizers.
//
//  source (src_clk)                         destination (dst_clk)
//  1. s_valid && s_ready: latch data,
//     req = 1                      ---req--->  2. sees req = 1: capture data,
//                                               pulse d_valid, ack = 1
//  3. sees ack = 1: req = 0        <---ack---
//                                  ---req--->  4. sees req = 0: ack = 0
//  5. sees ack = 0: ready again (s_ready = 1)
//
// Each word costs two round trips through two synchronizers: about 2 x (2..3)
// cycles of each clock. Safe at any clock ratio, but slow. For streaming data, use
// an async FIFO instead.
`timescale 1ns/1ps
`default_nettype none

module hs_sync #(
  parameter int DW = 16
) (
  // source domain
  input  logic          src_clk,
  input  logic          src_rst_n,
  input  logic          s_valid,
  input  logic [DW-1:0] s_data,
  output logic          s_ready,    // can take a new word this cycle
  // destination domain
  input  logic          dst_clk,
  input  logic          dst_rst_n,
  output logic          d_valid,    // one-cycle pulse: d_data is new
  output logic [DW-1:0] d_data
);
  // ---------------------------------------------------------------- source
  logic          req, ack_s;
  logic [DW-1:0] hold;              // stays stable while req is high (and until ack drops)

  assign s_ready = !req && !ack_s;

  always_ff @(posedge src_clk or negedge src_rst_n)
    if (!src_rst_n) req <= 1'b0;
    else if (s_valid && s_ready) req <= 1'b1;
    else if (ack_s)              req <= 1'b0;

  always_ff @(posedge src_clk)
    if (s_valid && s_ready) hold <= s_data;

  // ---------------------------------------------------------------- destination
  logic req_d, ack;

  sync_2ff #(.W(1)) u_req (.clk(dst_clk), .rst_n(dst_rst_n), .d(req), .q(req_d));

  always_ff @(posedge dst_clk or negedge dst_rst_n)
    if (!dst_rst_n) begin
      ack     <= 1'b0;
      d_valid <= 1'b0;
    end else begin
      d_valid <= req_d && !ack;     // first cycle req is seen
      ack     <= req_d;
    end

  always_ff @(posedge dst_clk)
    if (req_d && !ack) d_data <= hold;   // hold has been stable for 2+ dst cycles

  sync_2ff #(.W(1)) u_ack (.clk(src_clk), .rst_n(src_rst_n), .d(ack), .q(ack_s));
endmodule

`default_nettype wire
