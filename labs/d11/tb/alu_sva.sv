// D11 lab: SystemVerilog assertions (SVA) for alu_pipe, attached without touching the
// RTL: tb_top binds this module into every alu_pipe instance with
//     bind alu_pipe alu_sva u_sva (.*);
// so it sees the DUT's own ports. Each property is one rule from the interface contract
// in rtl/alu_pipe.sv. Assertions check rules on every clock edge, whatever the stimulus;
// cover properties count how often an interesting situation happened.
`timescale 1ns/1ps

module alu_sva (
  input logic       clk, rst_n,
  input logic       in_valid,
  input logic [7:0] a, b,
  input logic [2:0] op,
  input logic       out_valid,
  input logic [7:0] y,
  input logic       z, n, c, v
);
  int fails = 0;                                   // read by tb_top for the final verdict

  // one message per failure, at most 10 on screen
  function automatic void fail(string name);
    fails++;
    if (fails <= 10) $display("ASSERTION FAILED t=%0t %s", $time, name);
  endfunction

  default clocking @(posedge clk); endclocking
  default disable iff (!rst_n);

  // R1: a valid input produces a valid output exactly one cycle later ...
  a_valid_next: assert property (in_valid |=> out_valid) else fail("a_valid_next");
  // R2: ... and nothing else does: no output without an input one cycle earlier
  a_no_extra: assert property (!in_valid |=> !out_valid) else fail("a_no_extra");
  // R3: while out_valid is low, the result and flags hold their value
  a_hold: assert property (!out_valid |-> $stable({y, z, n, c, v})) else fail("a_hold");
  // R4: a valid output is never X or Z
  a_known: assert property (out_valid |-> !$isunknown({y, z, n, c, v})) else fail("a_known");
  // R5: the zero and negative flags agree with y
  a_zn: assert property (out_valid |-> (z == (y == 8'h00)) && (n == y[7])) else fail("a_zn");
  // R6: logic operations never set carry or overflow
  a_logic_cv: assert property (in_valid && op inside {3'b010, 3'b011, 3'b100} |=> !c && !v) else fail("a_logic_cv");

  // cover properties: did the stimulus create these situations at all?
  int n_b2b = 0, n_gap = 0, n_sub_eq = 0, n_add_ovf = 0;
  c_back_to_back: cover property (in_valid ##1 in_valid) n_b2b++;
  c_gap:          cover property (in_valid ##1 !in_valid ##1 in_valid) n_gap++;
  c_sub_equal:    cover property (in_valid && op == 3'b001 && a == b) n_sub_eq++;
  c_add_ovf:      cover property (in_valid && op == 3'b000 ##1 v) n_add_ovf++;
endmodule
