// D03 lab: one 2:1 multiplexer written in the four Verilog modelling styles.
//
//   y = sel ? b : a
//
//   mux2_gate      gate level: built-in primitives (not, and, or), wired by hand
//   mux2_dataflow  dataflow: continuous assignment with operators
//   mux2_behav     behavioural: procedural if/else inside always @*
//   mux2_switch    switch level: CMOS transmission gates and an inverter made of
//                  nmos/pmos primitives. For simulation only: synthesis tools
//                  do not map switch-level code to standard cells.
//
// The first three synthesize to the same logic. The testbench drives all four
// with every input combination and checks that they agree.
`timescale 1ns/1ps
`default_nettype none

// ---------------------------------------------------------------- gate level
module mux2_gate (
  input  wire a, b, sel,
  output wire y
);
  wire sel_n, pa, pb;
  not g0 (sel_n, sel);        // primitive (output, inputs...)
  and g1 (pa, a, sel_n);
  and g2 (pb, b, sel);
  or  g3 (y, pa, pb);
endmodule

// ---------------------------------------------------------------- dataflow
module mux2_dataflow (
  input  wire a, b, sel,
  output wire y
);
  assign y = (a & ~sel) | (b & sel);  // or simply: assign y = sel ? b : a;
endmodule

// ---------------------------------------------------------------- behavioural
module mux2_behav (
  input  wire a, b, sel,
  output reg  y
);
  always @* begin
    if (sel) y = b;
    else     y = a;
  end
endmodule

// ---------------------------------------------------------------- switch level
module mux2_switch (
  input  wire a, b, sel,
  output wire y
);
  supply1 vdd;
  supply0 gnd;
  wire sel_n;

  // CMOS inverter: pmos (out, in, gate) conducts when gate = 0, nmos when gate = 1
  pmos p0 (sel_n, vdd, sel);
  nmos n0 (sel_n, gnd, sel);

  // Two transmission gates: cmos (out, in, ngate, pgate)
  cmos tg_a (y, a, sel_n, sel);   // on when sel = 0
  cmos tg_b (y, b, sel, sel_n);   // on when sel = 1
endmodule

`default_nettype wire
