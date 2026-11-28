// F01 lab: top level for an iCE40 UP5K board (iCEBreaker pinout, see constraints/).
//
//   * a reset synchronizer on the push button (asynchronous assert, synchronous release)
//   * a free-running counter that blinks the green LED at about 1.4 Hz
//   * a message ROM + uart_tx that sends "Hello FPGA nnnn\r\n" once per second
//     (nnnn = a hex message counter), 115200 baud, 8N1
//   * the red LED lights while the button is held
//
// Parameters let the same RTL run fast in simulation (small CLKS_PER_BIT and PERIOD).
`default_nettype none

module top #(
  parameter int CLK_HZ       = 12_000_000,
  parameter int BAUD         = 115_200,
  parameter int PERIOD       = 12_000_000,   // clock cycles between messages
  parameter int BLINK_BIT    = 22            // LED = counter[BLINK_BIT]: 12 MHz / 2^23 = 1.43 Hz
) (
  input  logic clk,           // 12 MHz oscillator
  input  logic btn_n,         // push button, active low (pressed = 0)
  output logic tx,            // UART to the FTDI chip
  output logic ledg_n,        // LEDs are active low
  output logic ledr_n
);
  // ---------------------------------------------------------------- reset
  // Button press asserts reset at once; release is synchronised to clk with two flops
  // so every flop leaves reset in the same cycle (D04 reset strategy).
  logic [1:0] rsync;
  logic       rst;
  always_ff @(posedge clk or negedge btn_n)
    if (!btn_n) rsync <= 2'b11;
    else        rsync <= {rsync[0], 1'b0};
  assign rst = rsync[1];

  // ---------------------------------------------------------------- blink
  logic [BLINK_BIT:0] cnt;
  always_ff @(posedge clk)
    if (rst) cnt <= '0;
    else     cnt <= cnt + 1'b1;
  assign ledg_n = ~cnt[BLINK_BIT];
  assign ledr_n = btn_n;

  // ---------------------------------------------------------------- message
  localparam int LEN = 17;              // "Hello FPGA " + 4 hex digits + CR LF
  function automatic logic [7:0] hexch(input logic [3:0] n);
    hexch = (n < 4'd10) ? 8'h30 + {4'h0, n} : 8'h37 + {4'h0, n};   // '0'..'9', 'A'..'F'
  endfunction
  function automatic logic [7:0] msg(input logic [4:0] i, input logic [15:0] num);
    case (i)
      5'd0:  msg = "H";  5'd1:  msg = "e";  5'd2:  msg = "l";  5'd3:  msg = "l";
      5'd4:  msg = "o";  5'd5:  msg = " ";  5'd6:  msg = "F";  5'd7:  msg = "P";
      5'd8:  msg = "G";  5'd9:  msg = "A";  5'd10: msg = " ";
      5'd11: msg = hexch(num[15:12]);
      5'd12: msg = hexch(num[11:8]);
      5'd13: msg = hexch(num[7:4]);
      5'd14: msg = hexch(num[3:0]);
      5'd15: msg = 8'h0d;
      default: msg = 8'h0a;
    endcase
  endfunction

  logic [$clog2(PERIOD)-1:0] tick;
  logic [4:0]  idx;
  logic        sending;
  logic [15:0] num;
  logic        ready, valid;

  always_ff @(posedge clk) begin
    if (rst) begin
      tick <= '0; idx <= '0; sending <= 1'b0; num <= '0;
    end else begin
      tick <= (tick == PERIOD - 1) ? '0 : tick + 1'b1;
      if (!sending && tick == 0) begin
        sending <= 1'b1; idx <= '0;
      end else if (sending && ready && valid) begin
        if (idx == LEN - 1) begin sending <= 1'b0; num <= num + 1'b1; end
        else idx <= idx + 1'b1;
      end
    end
  end
  assign valid = sending;

  uart_tx #(.CLKS_PER_BIT(CLK_HZ / BAUD)) u_tx (
    .clk(clk), .rst(rst), .data(msg(idx, num)), .valid(valid), .ready(ready), .tx(tx)
  );
endmodule

`default_nettype wire
