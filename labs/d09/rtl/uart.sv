// D09 lab: UART building blocks, 8 data bits, no parity, 1 stop bit (8N1).
//
//   baud_gen  fractional baud generator: a 16-bit phase accumulator adds INC every clock and
//             pulses tick16 on each overflow, so tick16 runs at  f_clk * INC / 65536.
//             For 16x oversampling at 115200 baud from 12 MHz:
//             INC = 16 * 115200 * 65536 / 12e6 = 10066.3 -> 10066 (error 0.003 %).
//             A plain integer divider would need 12e6 / (16*115200) = 6.51: 7 is 7.0 % slow,
//             6 is 8.5 % fast, and either is too far off for a reliable link.
//   uart_tx   shifts {stop, data, start} out LSB first, 16 ticks per bit.
//   uart_rx   two-flop synchroniser, start-bit detection, then votes 2 of 3 samples taken at
//             ticks 7, 8 and 9 of each bit (the middle). A start bit that is not low at its
//             middle is treated as a glitch. A low stop bit is a framing error.
`default_nettype none

module baud_gen (
  input  logic        clk,
  input  logic        rst_n,
  input  logic [15:0] inc,
  output logic        tick16
);
  logic [15:0] acc;
  logic [16:0] sum;
  assign sum = {1'b0, acc} + {1'b0, inc};
  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) begin acc <= '0; tick16 <= 1'b0; end
    else        begin acc <= sum[15:0]; tick16 <= sum[16]; end
endmodule

module uart_tx (
  input  logic       clk,
  input  logic       rst_n,
  input  logic       tick16,
  input  logic       start,     // pulse with data; ignored while busy
  input  logic [7:0] data,
  output logic       tx,
  output logic       busy
);
  logic [9:0] sh;               // {stop, d7..d0, start}; bit 0 is on the line
  logic [3:0] bitn, sub;
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      sh <= 10'h3FF; bitn <= '0; sub <= '0; busy <= 1'b0;
    end else if (start && !busy) begin
      sh <= {1'b1, data, 1'b0}; bitn <= '0; sub <= '0; busy <= 1'b1;
    end else if (busy && tick16) begin
      if (sub == 4'd15) begin
        sub <= '0;
        sh  <= {1'b1, sh[9:1]};
        if (bitn == 4'd9) busy <= 1'b0;
        else              bitn <= bitn + 4'd1;
      end else sub <= sub + 4'd1;
    end
  end
  assign tx = busy ? sh[0] : 1'b1;
endmodule

module uart_rx (
  input  logic       clk,
  input  logic       rst_n,
  input  logic       tick16,
  input  logic       rx,         // asynchronous line
  output logic [7:0] data,
  output logic       valid,      // one-clock pulse: a byte with a good stop bit
  output logic       ferr        // one-clock pulse: stop bit was low
);
  localparam logic [1:0] IDLE = 2'd0, START = 2'd1, DATA = 2'd2, STOP = 2'd3;
  logic [1:0] st;
  logic [1:0] sync;
  logic [3:0] sub, bitn;
  logic [1:0] votes;
  logic [7:0] sh;
  wire rxs = sync[1];
  wire bitval = (votes + (rxs ? 2'd1 : 2'd0)) >= 2'd2;   // majority once the third vote is in

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      sync <= 2'b11; st <= IDLE; sub <= '0; bitn <= '0; votes <= '0; sh <= '0;
      data <= '0; valid <= 1'b0; ferr <= 1'b0;
    end else begin
      sync  <= {sync[0], rx};
      valid <= 1'b0; ferr <= 1'b0;
      if (tick16) begin
        if (st == IDLE) begin
          if (!rxs) begin st <= START; sub <= 4'd1; votes <= '0; end
        end else begin
          if (sub == 4'd7 || sub == 4'd8) votes <= votes + (rxs ? 2'd1 : 2'd0);
          if (sub == 4'd9) begin                       // decide this bit
            case (st)
              START: if (bitval) st <= IDLE;           // high at the middle: a glitch
                     else begin st <= DATA; bitn <= '0; end
              DATA:  begin
                       sh <= {bitval, sh[7:1]};        // LSB first
                       if (bitn == 4'd7) st <= STOP; else bitn <= bitn + 4'd1;
                     end
              default: begin                           // STOP: finish at the middle of the stop bit
                       st <= IDLE;
                       if (bitval) begin data <= sh; valid <= 1'b1; end
                       else ferr <= 1'b1;
                     end
            endcase
            votes <= '0;
          end
          sub <= (sub == 4'd15 || (st == STOP && sub == 4'd9)) ? 4'd0 : sub + 4'd1;
        end
      end
    end
  end
endmodule
`default_nettype wire
