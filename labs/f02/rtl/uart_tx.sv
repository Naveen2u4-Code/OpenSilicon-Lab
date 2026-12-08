// F02 lab: the UART transmitter of F01, unchanged: the Verilog half of a mixed-language design. 8N1, LSB first.
//
// The line idles high. Each bit lasts CLKS_PER_BIT clock cycles:
//   12 MHz / 115200 baud = 104.17, so 104 (0.16 % fast, well inside the ~2 % a UART allows).
// Handshake: when ready = 1, a cycle with valid = 1 loads data and starts a frame.
`default_nettype none

module uart_tx #(
  parameter int CLKS_PER_BIT = 104
) (
  input  logic       clk,
  input  logic       rst,          // synchronous, active high
  input  logic [7:0] data,
  input  logic       valid,
  output logic       ready,
  output logic       tx
);
  localparam int CW = $clog2(CLKS_PER_BIT);

  logic [CW-1:0] baud;             // counts cycles inside one bit
  logic [3:0]    nbit;             // 0 = start, 1..8 = data, 9 = stop
  logic [8:0]    shreg;            // {data, start bit}, shifted out LSB first
  logic          busy;

  assign ready = !busy;

  always_ff @(posedge clk) begin
    if (rst) begin
      busy  <= 1'b0;
      tx    <= 1'b1;
      baud  <= '0;
      nbit  <= '0;
      shreg <= '1;
    end else if (!busy) begin
      tx <= 1'b1;
      if (valid) begin
        busy  <= 1'b1;
        shreg <= {data, 1'b0};
        tx    <= 1'b0;             // start bit goes out immediately
        baud  <= '0;
        nbit  <= '0;
      end
    end else if (baud == CW'(CLKS_PER_BIT - 1)) begin
      baud <= '0;
      if (nbit == 4'd9) begin
        busy <= 1'b0;              // stop bit done
        tx   <= 1'b1;
      end else begin
        nbit  <= nbit + 4'd1;
        shreg <= {1'b1, shreg[8:1]};
        tx    <= (nbit == 4'd8) ? 1'b1 : shreg[1];  // after bit 8 comes the stop bit
      end
    end else begin
      baud <= baud + CW'(1);
    end
  end
endmodule

`default_nettype wire
