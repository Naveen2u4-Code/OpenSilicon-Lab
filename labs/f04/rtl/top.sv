// F04 lab: the design you bring up on the iCEBreaker (iCE40 UP5K), stage by stage.
//
//   power-on reset   the flip-flops start at 0 after configuration; a counter holds rst high
//                    for 2^POR_BITS clocks, then releases it (in step with clk)
//   heartbeat        green LED blinks at 1 Hz; test point tp toggles at 1 kHz: measure it with
//                    an oscilloscope and you have measured the 12 MHz oscillator
//   press counter    counts presses of the user button and reports them on the UART:
//                    "F04 ready" after reset, then "presses NN" (hex) when the count changes
//   debug            a soft JTAG TAP on PMOD1A and an 8-probe logic analyzer behind it
//
// DEBOUNCE = 0 is the version with the bug the lab hunts for; DEBOUNCE = 1 is the repair.
// The parameters scale everything down for simulation (see the Makefile and tb/).
`default_nettype none

module top #(
  parameter bit DEBOUNCE     = 0,
  parameter int CLKS_PER_BIT = 104,          // 12 MHz / 115200 baud
  parameter int POR_BITS     = 16,           // 2^16 clocks = 5.5 ms after configuration
  parameter int HB_HALF      = 6_000,        // tp toggles every 6000 clocks: 1 kHz
  parameter int HB_DIV       = 1_000,        // LED toggles every 1000 tp toggles: 1 Hz
  parameter int DB_CYCLES    = 120_000       // the button must hold still 10 ms to count
) (
  input  logic clk,                          // 12 MHz oscillator
  input  logic btn_n,                        // user button, low when pressed (it bounces)
  output logic tx,                           // UART to the FTDI chip, 115200 8N1
  output logic ledg_n, ledr_n,               // LEDs, low = on
  output logic tp,                           // 1 kHz test point for the oscilloscope
  input  logic tck, tms, tdi,                // soft JTAG on PMOD1A
  output logic tdo
);
  // ---------------------------------------------------------------- power-on reset
  logic [POR_BITS-1:0] por = '0;
  wire  rst = ~&por;
  always_ff @(posedge clk) if (rst) por <= por + 1'b1;

  // ---------------------------------------------------------------- heartbeat
  logic [$clog2(HB_HALF)-1:0] hb;
  logic [$clog2(HB_DIV)-1:0]  hb2;
  logic                       led;
  always_ff @(posedge clk)
    if (rst) begin hb <= '0; hb2 <= '0; tp <= 1'b0; led <= 1'b0; end
    else if (hb == ($bits(hb))'(HB_HALF - 1)) begin
      hb <= '0;
      tp <= ~tp;
      if (hb2 == ($bits(hb2))'(HB_DIV - 1)) begin hb2 <= '0; led <= ~led; end
      else hb2 <= hb2 + 1'b1;
    end else hb <= hb + 1'b1;
  assign ledg_n = ~led;

  // ---------------------------------------------------------------- the button
  // The button is asynchronous to clk, and its contacts bounce for a few milliseconds.
  logic btn_s1, btn_s, btn_use, btn_prev, press;
  logic [$clog2(DB_CYCLES+1)-1:0] db;
  always_ff @(posedge clk) begin
    btn_s1 <= btn_n;
    btn_s  <= btn_s1;                         // two-flop synchroniser (used when DEBOUNCE = 1)
  end
  generate
    if (DEBOUNCE) begin : g_db
      // Take a new level only after it has held still for DB_CYCLES clocks.
      always_ff @(posedge clk)
        if (rst) begin btn_use <= 1'b1; db <= '0; end
        else if (btn_s == btn_use) db <= '0;
        else if (db == ($bits(db))'(DB_CYCLES)) begin btn_use <= btn_s; db <= '0; end
        else db <= db + 1'b1;
    end else begin : g_raw
      // The first version: use the pin directly. Every bounce is a "press".
      assign btn_use = btn_n;
      assign db = '0;
    end
  endgenerate

  logic [7:0] presses;
  always_ff @(posedge clk)
    if (rst) begin btn_prev <= 1'b1; presses <= '0; end
    else begin
      btn_prev <= btn_use;
      if (press) presses <= presses + 1'b1;
    end
  assign press  = btn_prev & ~btn_use;        // falling edge = the button went down
  assign ledr_n = btn_use;                    // red LED on while the button counts as pressed

  // ---------------------------------------------------------------- UART report
  function automatic logic [7:0] hexch(input logic [3:0] n);
    hexch = (n < 4'd10) ? 8'h30 + {4'h0, n} : 8'h37 + {4'h0, n};
  endfunction
  // Message 0: "F04 ready\r\n" (11 bytes). Message 1: "presses NN\r\n" (12 bytes).
  function automatic logic [7:0] msg(input logic m, input logic [3:0] i, input logic [7:0] n);
    if (!m)
      case (i)
        4'd0: msg = "F"; 4'd1: msg = "0"; 4'd2: msg = "4"; 4'd3: msg = " "; 4'd4: msg = "r";
        4'd5: msg = "e"; 4'd6: msg = "a"; 4'd7: msg = "d"; 4'd8: msg = "y"; 4'd9: msg = 8'h0d;
        default: msg = 8'h0a;
      endcase
    else
      case (i)
        4'd0: msg = "p"; 4'd1: msg = "r"; 4'd2: msg = "e"; 4'd3: msg = "s"; 4'd4: msg = "s";
        4'd5: msg = "e"; 4'd6: msg = "s"; 4'd7: msg = " ";
        4'd8: msg = hexch(n[7:4]); 4'd9: msg = hexch(n[3:0]); 4'd10: msg = 8'h0d;
        default: msg = 8'h0a;
      endcase
  endfunction

  logic       sending, which, ready, valid;
  logic [3:0] idx;
  logic [7:0] shown;                          // the count that was last reported
  always_ff @(posedge clk)
    if (rst) begin sending <= 1'b1; which <= 1'b0; idx <= '0; shown <= '0; end
    else if (!sending) begin
      if (presses != shown) begin sending <= 1'b1; which <= 1'b1; idx <= '0; shown <= presses; end
    end else if (valid && ready) begin
      if (idx == (which ? 4'd11 : 4'd10)) sending <= 1'b0;
      idx <= idx + 1'b1;
    end
  assign valid = sending;

  uart_tx #(.CLKS_PER_BIT(CLKS_PER_BIT)) u_tx (
    .clk(clk), .rst(rst), .data(msg(which, idx, shown)), .valid(valid), .ready(ready), .tx(tx));

  // ---------------------------------------------------------------- on-chip debug
  logic [3:0] ir, tap_state;
  logic       capture_dr, shift_dr, update_dr, ila_tdo;
  jtag_tap u_tap (
    .tck(tck), .tms(tms), .tdi(tdi), .tdo(tdo), .ir(ir), .capture_dr(capture_dr),
    .shift_dr(shift_dr), .update_dr(update_dr), .state(tap_state), .user_tdo(ila_tdo));

  // Probes: 7 the raw pin, 6 after the synchroniser, 5 the level the counter uses,
  //         4 the one-clock press pulse, 3..0 the low bits of the count.
  ila #(.W(8)) u_ila (
    .clk(clk), .probe({btn_n, btn_s, btn_use, press, presses[3:0]}),
    .tck(tck), .tdi(tdi), .ir(ir), .capture_dr(capture_dr), .shift_dr(shift_dr),
    .update_dr(update_dr), .tdo(ila_tdo));
endmodule

`default_nettype wire
