// F03 lab: bring samples from the ADC's clock into clk48.
// The bus itself is not synchronised. A toggle is, and it says when the bus is safe to read:
// cap holds still for a whole ADC clock (100 ns), and the toggle arrives 2 to 3 clk48 cycles (42 to 63 ns) later.
// NEG = 1 captures on the falling edge of adc_clk, when the data has been stable for a while.
module cdc_sample #(parameter bit NEG = 0) (
  input  logic       adc_clk,          // 10 MHz, comes with the data
  input  logic [7:0] adc_d,
  input  logic       clk48,
  output logic [7:0] x,                // sample, in clk48
  output logic       x_new             // high for one clock when x is new (every 4 or 5 clocks)
);
  // ---- ADC clock domain
  logic [7:0] cap;
  logic       tog = 1'b0;
  generate
    if (NEG) begin : g_neg
      always_ff @(negedge adc_clk) begin
        cap <= adc_d;
        tog <= ~tog;
      end
    end else begin : g_pos
      always_ff @(posedge adc_clk) begin
        cap <= adc_d;
        tog <= ~tog;
      end
    end
  endgenerate

  // ---- clk48 domain
  (* ASYNC_REG = "TRUE" *) logic sync1 = 1'b0, sync2 = 1'b0;   // Vivado: place close together, never optimise
  logic sync3 = 1'b0;
  wire  stb = sync2 ^ sync3;           // the toggle has changed
  initial x_new = 1'b0;
  always_ff @(posedge clk48) begin
    sync1 <= tog;
    sync2 <= sync1;
    sync3 <= sync2;
    x_new <= stb;
    if (stb) x <= cap;
  end
endmodule
