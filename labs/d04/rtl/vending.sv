// D04 lab: vending machine, Moore FSM.
//
// An item costs Rs 15. The machine accepts Rs 5 and Rs 10 coins, at most one per
// clock (coin is COIN_NONE on the other clocks). When the credit reaches 15 it
// vends; if it reaches 20 it vends and returns a Rs 5 coin as change.
//
//   state      credit  vend  change
//   IDLE        0       0     0
//   HAVE5       5       0     0
//   HAVE10     10       0     0
//   VEND       15       1     0     (one clock)
//   VEND_CHG   20       1     1     (one clock)
//
// A coin that arrives during the VEND/VEND_CHG cycle starts the next purchase,
// so no coin is ever lost. Moore outputs: vend and change depend on the state only.
`timescale 1ns/1ps
`default_nettype none

module vending
  import fsm_pkg::*;                // header import: package names usable in ports and body
(
  input  logic           clk,
  input  logic           rst_n,
  input  coin_t          coin,      // an enum type from the package
  output logic           vend,
  output logic           change
);
  typedef enum logic [2:0] {
    IDLE     = 3'd0,
    HAVE5    = 3'd1,
    HAVE10   = 3'd2,
    VEND     = 3'd3,
    VEND_CHG = 3'd4
  } state_t;

  state_t state, state_d;

  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) state <= IDLE;
    else        state <= state_d;

  always_comb begin
    state_d = state;
    unique case (state)
      IDLE, VEND, VEND_CHG:            // credit is 0 again after a vend
        case (coin)
          COIN_5:  state_d = HAVE5;
          COIN_10: state_d = HAVE10;
          default: state_d = IDLE;     // COIN_NONE and the illegal 2'b11
        endcase
      HAVE5:
        case (coin)
          COIN_5:  state_d = HAVE10;
          COIN_10: state_d = VEND;     // 5 + 10 = 15
          default: state_d = HAVE5;
        endcase
      HAVE10:
        case (coin)
          COIN_5:  state_d = VEND;     // 10 + 5 = 15
          COIN_10: state_d = VEND_CHG; // 10 + 10 = 20: vend and give 5 back
          default: state_d = HAVE10;
        endcase
      default: state_d = IDLE;
    endcase
  end

  // Moore outputs, decoded from the state register
  assign vend   = (state == VEND) || (state == VEND_CHG);
  assign change = (state == VEND_CHG);
endmodule

`default_nettype wire
