// Capstone: successive-approximation (SAR) controller.
//
// One conversion takes N + 2 clock cycles:
//   SAMPLE  1 cycle   the track-and-hold samples the input (sample = 1)
//   CONV    N cycles  bit trials, MSB first: dac = result so far | trial bit;
//                     at the end of the cycle the comparator says whether vin >= vdac,
//                     and the trial bit is kept (cmp = 1) or dropped (cmp = 0)
//   DONE    1 cycle   code is updated and valid pulses for one cycle
// With N = 8 that is 10 cycles: 1 MS/s from a 10 MHz clock. While run stays high the
// controller converts continuously; when run falls it finishes the current conversion.
//
// The comparator is clocked (the StrongARM latch of spice/comparator.spice): it decides in
// the first half of each CONV cycle and its output is stable before the next rising edge,
// where this block samples it.
`timescale 1ns/1ps
`default_nettype none

module sar_ctrl #(
  parameter int N = 8
) (
  input  logic         clk,
  input  logic         rst_n,
  input  logic         run,       // convert continuously while high
  input  logic         cmp,       // comparator: 1 when vin >= vdac
  output logic         sample,    // track-and-hold control: sample while high
  output logic [N-1:0] dac,       // capacitor-DAC switch settings
  output logic [N-1:0] code,      // last result
  output logic         valid      // one-cycle pulse: code is new
);
  typedef enum logic [1:0] {IDLE, SAMPLE, CONV, DONE} state_t;
  state_t        state;
  logic [N-1:0]  result, trial;   // trial: one-hot, the bit being tried

  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) begin
      state  <= IDLE;
      result <= '0;
      trial  <= '0;
      code   <= '0;
      valid  <= 1'b0;
    end else begin
      valid <= 1'b0;
      case (state)
        IDLE:   if (run) state <= SAMPLE;
        SAMPLE: begin
          result <= '0;
          trial  <= {1'b1, {(N-1){1'b0}}};
          state  <= CONV;
        end
        CONV: begin
          if (cmp) result <= result | trial;          // vin >= trial level: keep the bit
          trial <= trial >> 1;
          if (trial[0]) state <= DONE;                // that was the LSB
        end
        DONE: begin
          code  <= result;
          valid <= 1'b1;
          state <= run ? SAMPLE : IDLE;
        end
        default: state <= IDLE;
      endcase
    end

  assign sample = (state == SAMPLE);
  assign dac    = (state == CONV) ? (result | trial) : result;
endmodule

`default_nettype wire
