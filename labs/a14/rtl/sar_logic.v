// A14 lab: 8-bit SAR controller. One bit per clock, MSB first.
//   start    sample the input and begin; ignored while busy
//   comp     comparator: 1 when the input is at or above the DAC
//   dac      code driven to the DAC; result is valid while done is high (one clock)
module sar_logic (
  input            clk, rst_n, start, comp,
  output reg [7:0] dac, result,
  output reg       busy, done
);
  reg  [7:0] mask;                               // the bit on trial
  wire [7:0] kept = comp ? dac : (dac & ~mask);  // keep it or clear it

  always @(posedge clk or negedge rst_n)
    if (!rst_n) begin
      dac <= 0; result <= 0; mask <= 0; busy <= 0; done <= 0;
    end else begin
      done <= 0;
      if (!busy) begin
        if (start) begin busy <= 1; mask <= 8'h80; dac <= 8'h80; end
      end else if (mask[0]) begin                // last bit decided
        result <= kept; done <= 1; busy <= 0; dac <= 0;
      end else begin
        mask <= mask >> 1;
        dac  <= kept | (mask >> 1);
      end
    end
endmodule
