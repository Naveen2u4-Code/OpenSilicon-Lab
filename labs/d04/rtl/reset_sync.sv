// D04 lab: reset synchronizer: asynchronous assert, synchronous de-assert.
//
// rst_n_in can go low at any time: rst_n_out goes low immediately (through the
// flops' asynchronous clear), so the design resets even with no clock running.
// When rst_n_in goes high, a 1 has to ripple through two flops, so rst_n_out
// rises 2 clocks later, cleanly aligned to clk. Every flop in the design then
// leaves reset on the same edge, and none sees reset release inside its
// recovery/removal window (the reset version of setup/hold).
//
// Use one of these per clock domain, at the top of the design.
`timescale 1ns/1ps
`default_nettype none

module reset_sync (
  input  logic clk,
  input  logic rst_n_in,     // raw asynchronous reset (pin, power-on, watchdog ...)
  output logic rst_n_out     // to every async-reset flop in this clock domain
);
  logic meta;                // first stage: may go metastable on release

  always_ff @(posedge clk or negedge rst_n_in)
    if (!rst_n_in) {rst_n_out, meta} <= 2'b00;
    else           {rst_n_out, meta} <= {meta, 1'b1};
endmodule

`default_nettype wire
