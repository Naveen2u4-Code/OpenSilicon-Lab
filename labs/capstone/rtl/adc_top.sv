// Capstone: digital back end of the ADC. The SAR controller writes each code into a
// 16-entry FIFO; a host reads the FIFO at its own pace (pop / rdata / empty). If the FIFO
// is full when a new code arrives, the code is lost and the sticky overflow flag is set
// until reset or clr_ovf.
//
// The analog parts (track-and-hold, capacitor DAC, comparator) are outside this module:
// sample and dac go to them, cmp comes back. In the testbench they are behavioural models;
// on the chip they are the circuits of the analog milestones.
`timescale 1ns/1ps
`default_nettype none

module adc_top #(
  parameter int N  = 8,
  parameter int AW = 4                // FIFO depth 2^AW = 16
) (
  input  logic         clk,
  input  logic         rst_n,
  input  logic         run,
  // to and from the analog front end
  input  logic         cmp,
  output logic         sample,
  output logic [N-1:0] dac,
  // host side
  input  logic         pop,
  output logic [N-1:0] rdata,
  output logic         empty,
  output logic [AW:0]  count,
  output logic         overflow,
  input  logic         clr_ovf
);
  logic [N-1:0] code;
  logic         valid, full;

  sar_ctrl #(.N(N)) u_sar (
    .clk, .rst_n, .run, .cmp, .sample, .dac, .code, .valid
  );

  sync_fifo #(.DW(N), .AW(AW)) u_fifo (
    .clk, .rst_n, .push(valid), .wdata(code), .pop, .rdata, .full, .empty, .count
  );

  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n)                overflow <= 1'b0;
    else if (valid && full)    overflow <= 1'b1;
    else if (clr_ovf)          overflow <= 1'b0;
endmodule

`default_nettype wire
