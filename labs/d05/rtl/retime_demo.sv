// D05 lab: a retiming experiment.
// A 16x16 multiply followed by an add, with all three pipeline registers placed
// at the OUTPUT. The function is a 3-cycle-latency y = a*b + c, but the whole
// multiplier and adder sit in one register-to-register path (from the input
// pins to the first output flop). A retiming tool may move the flops backwards
// into the logic, balancing the stages, without changing what the circuit computes.
`timescale 1ns/1ps
`default_nettype none

module retime_demo (
  input  logic               clk,
  input  logic signed [15:0] a,
  input  logic signed [15:0] b,
  input  logic signed [31:0] c,
  output logic signed [31:0] y
);
  logic signed [31:0] r1, r2;
  always_ff @(posedge clk) begin
    r1 <= a * b + c;     // all the logic is in front of the first register
    r2 <= r1;
    y  <= r2;
  end
endmodule

`default_nettype wire
