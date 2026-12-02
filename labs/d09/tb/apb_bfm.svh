// D09 lab: APB master tasks for the unit testbenches. Include inside a module that declares
// clk, psel, penable, pwrite, paddr, pwdata, prdata, pready, pslverr and an int `errors`.
// Each task drives SETUP for one cycle, then ACCESS until PREADY, as the APB protocol requires.

task automatic apb_write(input logic [11:0] a, input logic [31:0] d);
  @(posedge clk); psel <= 1'b1; penable <= 1'b0; pwrite <= 1'b1; paddr <= a; pwdata <= d;
  @(posedge clk); penable <= 1'b1;
  @(negedge clk); while (!pready) @(negedge clk);
  @(posedge clk); psel <= 1'b0; penable <= 1'b0;
  #1;                             // let the registers written at that edge settle before any check
endtask

task automatic apb_read(input logic [11:0] a, output logic [31:0] d);
  @(posedge clk); psel <= 1'b1; penable <= 1'b0; pwrite <= 1'b0; paddr <= a;
  @(posedge clk); penable <= 1'b1;
  @(negedge clk); while (!pready) @(negedge clk);
  d = prdata;                      // sampled before the edge that completes the transfer
  @(posedge clk); psel <= 1'b0; penable <= 1'b0;
endtask

task automatic expect_eq(input string what, input logic [31:0] got, input logic [31:0] exp);
  if (got !== exp) begin
    errors++;
    if (errors <= 5) $display("  FAIL %s: got %h, expected %h", what, got, exp);
  end
endtask
