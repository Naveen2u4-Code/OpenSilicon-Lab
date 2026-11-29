// D03 lab: exhaustive check of the four mux2 modelling styles.
// All 8 input combinations, then what each style does with x and z on sel.
`timescale 1ns/1ps

module tb_mux_styles;
  reg  a, b, sel;      // start at x, like real hardware before reset; see note in the page
  wire y_gate, y_df, y_beh, y_sw;

  mux2_gate     u_gate (.a(a), .b(b), .sel(sel), .y(y_gate));
  mux2_dataflow u_df   (.a(a), .b(b), .sel(sel), .y(y_df));
  mux2_behav    u_beh  (.a(a), .b(b), .sel(sel), .y(y_beh));
  mux2_switch   u_sw   (.a(a), .b(b), .sel(sel), .y(y_sw));

  integer i, errors = 0;
  reg exp;

  initial begin
    $dumpfile("mux_styles.vcd");
    $dumpvars(0, tb_mux_styles);
    $display(" a b sel | gate dataflow behav switch | expected");
    for (i = 0; i < 8; i = i + 1) begin
      {a, b, sel} = i[2:0];
      #10;
      exp = sel ? b : a;
      $display(" %b %b  %b  |  %b      %b       %b      %b   |    %b", a, b, sel, y_gate, y_df, y_beh, y_sw, exp);
      if (y_gate !== exp || y_df !== exp || y_beh !== exp || y_sw !== exp) begin
        errors = errors + 1;
        $display("   ^ MISMATCH");
      end
    end

    // Not a pass/fail check: the styles differ when sel is unknown.
    $display("\nsel unknown, a = 1, b = 0:");
    a = 1; b = 0;
    sel = 1'bx; #10;
    $display("  sel = x : gate %b  dataflow %b  behav %b  switch %b", y_gate, y_df, y_beh, y_sw);
    sel = 1'bz; #10;
    $display("  sel = z : gate %b  dataflow %b  behav %b  switch %b", y_gate, y_df, y_beh, y_sw);

    if (errors == 0) $display("\nPASS: all four styles agree on all 8 input combinations");
    else             $display("\nFAIL: %0d mismatches", errors);
    $finish;
  end
endmodule
