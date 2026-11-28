// D06 lab: asynchronous (dual-clock) FIFO with Gray-coded pointers.
//
//   write domain (wclk)                         read domain (rclk)
//   wbin --bin2gray--> wptr ---- sync_2ff ----> rq2_wptr --gray2bin--> compare: rempty
//   compare: wfull <--gray2bin-- wq2_rptr <---- sync_2ff ---- rptr <--bin2gray-- rbin
//
// * Each pointer has AW+1 bits for a 2^AW-entry memory. The extra MSB tells "full"
//   (same index, different lap) from "empty" (same index, same lap).
// * Only the Gray-coded pointers cross between the clocks. A Gray counter changes
//   ONE bit per increment, so a synchronizer that samples it mid-change sees either
//   the old or the new value, never a mix. A binary counter (GRAY = 0, for the
//   "break it" step) changes up to AW+1 bits at once and can be seen as any value.
// * The synchronized pointer is 2-3 cycles old. So the write side sees the FIFO
//   fuller than it is, and the read side sees it emptier than it is. Both errors are
//   on the safe side: wfull and rempty can be late to clear, never late to set.
// * wlevel / rlevel: the fill level each side can see, for "almost full" and
//   "almost empty" thresholds. They use the synchronized pointer as a NUMBER, which is
//   where a mis-sampled binary pointer does damage: a one-cycle wrong value of wfull
//   or rempty only ever lets through one legal push or pop, but a wrong level is wrong.
// * wfull and rempty are registered, computed from the NEXT pointer value, so they
//   are valid in the same cycle the pointer moves.
// * Read data is first-word-fall-through: rdata shows the head entry whenever
//   rempty is 0, and rinc pops it.
//
// Cummings ("Simulation and Synthesis Techniques for Asynchronous FIFO Design",
// SNUG 2002) compares the Gray pointers directly to save the gray2bin logic. This
// version converts back to binary first, which is easier to read.
`timescale 1ns/1ps
`default_nettype none

module async_fifo #(
  parameter int DW   = 8,           // data width
  parameter int AW   = 4,           // address width: depth = 2^AW
  parameter bit GRAY = 1'b1         // 0 = send binary pointers across (wrong, for step 5)
) (
  // write side
  input  logic          wclk,
  input  logic          wrst_n,
  input  logic          winc,       // push wdata (ignored while wfull)
  input  logic [DW-1:0] wdata,
  output logic          wfull,
  output logic [AW:0]   wlevel,     // fill level as the write side sees it (never too low)
  // read side
  input  logic          rclk,
  input  logic          rrst_n,
  input  logic          rinc,       // pop the head entry (ignored while rempty)
  output logic [DW-1:0] rdata,
  output logic          rempty,
  output logic [AW:0]   rlevel      // fill level as the read side sees it (never too high)
);
  localparam int DEPTH = 1 << AW;

  function automatic logic [AW:0] bin2gray(input logic [AW:0] b);
    bin2gray = b ^ (b >> 1);
  endfunction
  function automatic logic [AW:0] gray2bin(input logic [AW:0] g);
    logic [AW:0] b;
    b[AW] = g[AW];
    for (int i = AW - 1; i >= 0; i--) b[i] = b[i+1] ^ g[i];
    gray2bin = b;
  endfunction

  logic [DW-1:0] mem [DEPTH];
  logic [AW:0]   rptr;               // read pointer (Gray): declared here, the write side syncs it

  // ================================================================ write domain
  logic [AW:0] wbin, wbin_next, wptr, wq2_rptr, wq2_rbin;
  logic        wfull_next;

  assign wbin_next  = wbin + (AW+1)'(winc && !wfull);
  assign wq2_rbin   = GRAY ? gray2bin(wq2_rptr) : wq2_rptr;
  // full: same index, opposite lap (MSB differs, the rest equal)
  assign wfull_next = (wbin_next ^ wq2_rbin) == {1'b1, {AW{1'b0}}};

  assign wlevel = wbin - wq2_rbin;

  always_ff @(posedge wclk or negedge wrst_n)
    if (!wrst_n) begin
      wbin  <= '0;
      wptr  <= '0;
      wfull <= 1'b0;
    end else begin
      wbin  <= wbin_next;
      wptr  <= GRAY ? bin2gray(wbin_next) : wbin_next;   // the only thing that crosses
      wfull <= wfull_next;
    end

  always_ff @(posedge wclk)
    if (winc && !wfull) mem[wbin[AW-1:0]] <= wdata;

  sync_2ff #(.W(AW+1)) u_sync_r2w (.clk(wclk), .rst_n(wrst_n), .d(rptr), .q(wq2_rptr));

  // ================================================================ read domain
  logic [AW:0] rbin, rbin_next, rq2_wptr, rq2_wbin;
  logic        rempty_next;

  assign rbin_next   = rbin + (AW+1)'(rinc && !rempty);
  assign rq2_wbin    = GRAY ? gray2bin(rq2_wptr) : rq2_wptr;
  assign rempty_next = rbin_next == rq2_wbin;           // same index, same lap

  assign rlevel = rq2_wbin - rbin;

  always_ff @(posedge rclk or negedge rrst_n)
    if (!rrst_n) begin
      rbin   <= '0;
      rptr   <= '0;
      rempty <= 1'b1;
    end else begin
      rbin   <= rbin_next;
      rptr   <= GRAY ? bin2gray(rbin_next) : rbin_next;
      rempty <= rempty_next;
    end

  assign rdata = mem[rbin[AW-1:0]];                     // first-word fall-through

  sync_2ff #(.W(AW+1)) u_sync_w2r (.clk(rclk), .rst_n(rrst_n), .d(wptr), .q(rq2_wptr));
endmodule

`default_nettype wire
