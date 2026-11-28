// D04 lab: "1011" sequence detector, Moore machine.
//
//   din   serial input, one bit per clock
//   det   1 for one clock AFTER the clock edge that received the final 1 of 1011
//
// OVERLAP = 1 : 1011011 gives two detections (the last 1 of the first match is
//               reused as the first 1 of the next one)
// OVERLAP = 0 : after a detection, matching starts again from scratch
//
// Moore: the output depends ONLY on the state, so det comes straight from a
// flip-flop-decoded state and never glitches, but it is one clock later than Mealy.
// Moore needs one more state than Mealy: the "seen 1011" state, S1011.
`timescale 1ns/1ps
`default_nettype none

module seq1011_moore #(
  parameter bit OVERLAP = 1'b1
) (
  input  logic clk,
  input  logic rst_n,     // asynchronous assert, active low
  input  logic din,
  output logic det
);
  // the state names say how much of 1011 has been seen
  typedef enum logic [2:0] {
    S0    = 3'd0,         // nothing useful
    S1    = 3'd1,         // ...1
    S10   = 3'd2,         // ...10
    S101  = 3'd3,         // ...101
    S1011 = 3'd4          // ...1011  -> det = 1
  } state_t;

  state_t state, state_d;

  // ---- 1. state register: the only flip-flops -----------------------------
  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) state <= S0;
    else        state <= state_d;

  // ---- 2. next-state logic: combinational ---------------------------------
  always_comb begin
    state_d = state;                       // default: stay (no latch possible)
    unique case (state)
      S0:    if (din) state_d = S1;    else state_d = S0;
      S1:    if (din) state_d = S1;    else state_d = S10;  // 11: the last 1 is still useful
      S10:   if (din) state_d = S101;  else state_d = S0;
      S101:  if (din) state_d = S1011; else state_d = S10;  // 1010: the last 10 is useful
      S1011: begin
               if (din)          state_d = S1;   // a new 1 starts a new match either way
               else if (OVERLAP) state_d = S10;  // reuse the final 1 of 1011: we have "10"
               else              state_d = S0;   // no overlap: start from scratch
             end
      default: state_d = S0;               // unreachable codes recover to S0
    endcase
  end

  // ---- 3. output logic: a function of the state only (Moore) ---------------
  assign det = (state == S1011);
endmodule

`default_nettype wire
