// D04 lab: traffic-light controller for a highway / farm-road junction.
//
// The highway stays green until a car waits on the farm road AND the highway has
// had at least T_HW_MIN clocks of green. The farm road then gets green until it is
// empty or T_FARM_MAX clocks have passed, whichever comes first. Every green ends
// with T_YELLOW clocks of yellow.
//
//   state  highway  farm   leaves when
//   HG     GREEN    RED    car && timer >= T_HW_MIN-1        -> HY
//   HY     YELLOW   RED    timer == T_YELLOW-1                -> FG
//   FG     RED      GREEN  !car || timer >= T_FARM_MAX-1      -> FY
//   FY     RED      YELLOW timer == T_YELLOW-1                -> HG
//
// The FSM is the control; the timer is a small datapath that the FSM clears on
// every state change. Outputs are Moore: lights depend on the state only, and the
// state is reset to HG (highway green), the safe state for this junction.
//
// The encoding is chosen with ENC: 0 = binary (2 flops), 1 = one-hot (4 flops).
`timescale 1ns/1ps
`default_nettype none

module traffic
  import fsm_pkg::*;               // header import: the types are usable in the ports
#(
  parameter int unsigned T_HW_MIN   = 8,
  parameter int unsigned T_FARM_MAX = 6,
  parameter int unsigned T_YELLOW   = 3,
  parameter int unsigned TW         = 4   // timer width: must hold max(T_*) - 1
) (
  input  logic    clk,
  input  logic    rst_n,
  input  logic    car,              // a car is waiting on the farm road (synchronised)
  output lights_t lights            // packed struct: {hw, farm}
);
  typedef enum logic [1:0] {HG, HY, FG, FY} state_t;   // encoded 0, 1, 2, 3

  state_t        state, state_d;
  logic [TW-1:0] timer;

  // ---- state register and timer --------------------------------------------
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      state <= HG;
      timer <= '0;                  // '0 fills any width with zeros
    end else begin
      state <= state_d;
      timer <= (state_d != state) ? '0 : timer + 1'b1;
    end
  end

  // ---- next state ----------------------------------------------------------
  always_comb begin
    state_d = state;
    unique case (state)
      HG: if (car && timer >= TW'(T_HW_MIN - 1))     state_d = HY;
      HY: if (timer == TW'(T_YELLOW - 1))            state_d = FG;
      FG: if (!car || timer >= TW'(T_FARM_MAX - 1))  state_d = FY;
      FY: if (timer == TW'(T_YELLOW - 1))            state_d = HG;
      default:                                       state_d = HG;
    endcase
  end

  // ---- Moore outputs: a struct, assigned field by field ----------------------
  always_comb begin
    lights.hw   = RED;              // defaults: all red is the safe output
    lights.farm = RED;
    unique case (state)
      HG: lights.hw   = GREEN;
      HY: lights.hw   = YELLOW;
      FG: lights.farm = GREEN;
      FY: lights.farm = YELLOW;
      default: ;
    endcase
  end
endmodule

`default_nettype wire
