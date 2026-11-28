// D04 lab: four classic FSM mistakes that SystemVerilog lets the tools catch.
// Without any define this is a correct 3-state FSM. Define one of BUG1..BUG4 to
// switch a mistake on, and see what Verilator says (make bugs):
//
//   BUG1  assign a plain number to an enum variable       (enum type checking)
//   BUG2  forget the default in always_comb               (latch in always_comb)
//   BUG3  drive one variable from two always_comb blocks  (single-driver rule)
//   BUG4  blocking '=' in always_ff                       (wrong assignment type)
//
// In plain Verilog (always @*, reg, localparam states) all four compile silently.
`timescale 1ns/1ps
`default_nettype none

module fsm_mistakes (
  input  logic clk,
  input  logic rst_n,
  input  logic go,
  input  logic stop,
  output logic busy
);
  typedef enum logic [1:0] {IDLE, RUN, DONE} state_t;
  state_t state, state_d;

  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) state <= IDLE;
`ifdef BUG4
    else        state =  state_d;          // BUG4: '=' in a clocked block
`else
    else        state <= state_d;
`endif

  always_comb begin
`ifndef BUG2
    state_d = state;                       // BUG2 removes this default
`endif
    unique case (state)
      IDLE: if (go)   state_d = RUN;
      RUN:  if (stop) state_d = DONE;
`ifdef BUG1
      DONE:           state_d = 2'd0;      // BUG1: a number, not IDLE
`else
      DONE:           state_d = IDLE;
`endif
      default:        state_d = IDLE;
    endcase
  end

`ifdef BUG3
  always_comb if (stop) state_d = IDLE;    // BUG3: a second driver of state_d
`endif

  assign busy = (state == RUN);
endmodule

`default_nettype wire
