// D04 lab: "1011" sequence detector, Mealy machine.
//
//   din   serial input, one bit per clock
//   det   1 DURING the clock cycle in which the final 1 of 1011 is present on din
//
// Mealy: the output depends on the state AND the current input. That saves a state
// (4 instead of 5) and reacts one clock earlier than Moore, but det is now
// combinational from din: it can glitch while din settles, and it adds din's
// input delay to whatever path det drives. Register it if the receiver is
// in another block (see the REG_OUT parameter).
`timescale 1ns/1ps
`default_nettype none

module seq1011_mealy #(
  parameter bit OVERLAP = 1'b1,
  parameter bit REG_OUT = 1'b0     // 1: register det (then it matches Moore timing)
) (
  input  logic clk,
  input  logic rst_n,
  input  logic din,
  output logic det
);
  typedef enum logic [1:0] {
    S0   = 2'd0,
    S1   = 2'd1,
    S10  = 2'd2,
    S101 = 2'd3
  } state_t;

  state_t state, state_d;
  logic   det_c;                     // combinational Mealy output

  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) state <= S0;
    else        state <= state_d;

  // next state AND output in one combinational block, defaults first
  always_comb begin
    state_d = state;
    det_c   = 1'b0;
    unique case (state)
      S0:   if (din) state_d = S1;   else state_d = S0;
      S1:   if (din) state_d = S1;   else state_d = S10;
      S10:  if (din) state_d = S101; else state_d = S0;
      S101: if (din) begin
              det_c = 1'b1;                      // 1011 complete, right now
              if (OVERLAP) state_d = S1;         // reuse the final 1
              else         state_d = S0;
            end else begin
              state_d = S10;
            end
      default: state_d = S0;
    endcase
  end

  // optional output register: removes glitches, costs one clock of latency
  generate
    if (REG_OUT) begin : gen_reg
      always_ff @(posedge clk or negedge rst_n)
        if (!rst_n) det <= 1'b0;
        else        det <= det_c;
    end else begin : gen_comb
      assign det = det_c;
    end
  endgenerate
endmodule

`default_nettype wire
