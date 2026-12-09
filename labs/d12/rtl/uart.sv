// D12 lab: the D09 UART building blocks (8N1), unchanged except for four planted bugs:
//
//   BUG_1  uart_tx: the stop bit is missing (the frame ends after 9 bits)
//   BUG_2  uart_rx: a low stop bit is not reported; the byte is delivered as good
//   BUG_3  uart_rx: the start bit is not checked at its middle, so a glitch starts a frame
//   BUG_4  uart_rx: it finishes at the end of the stop bit instead of the middle
//   BUG_5  is in uart_dut.sv
//
// Compile with -DBUG_1 ... (make ... BUG=1). See D09 for how the blocks work.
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
`ifdef BUG_1
        if (bitn == 4'd8) busy <= 1'b0;
`else
        if (bitn == 4'd9) busy <= 1'b0;
`endif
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
`ifdef BUG_4
  logic       decided = 1'b0;   // the stop bit has been sampled
`endif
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
              START:
`ifndef BUG_3
                     if (bitval) st <= IDLE;           // high at the middle: a glitch
                     else
`endif
                     begin st <= DATA; bitn <= '0; end
              DATA:  begin
                       sh <= {bitval, sh[7:1]};        // LSB first
                       if (bitn == 4'd7) st <= STOP; else bitn <= bitn + 4'd1;
                     end
              default: begin                           // STOP: finish at the middle of the stop bit
`ifdef BUG_4
                       decided <= 1'b1;
`else
                       st <= IDLE;
`endif
`ifdef BUG_2
                       data <= sh; valid <= 1'b1;
`else
                       if (bitval) begin data <= sh; valid <= 1'b1; end
                       else ferr <= 1'b1;
`endif
                     end
            endcase
            votes <= '0;
          end
`ifdef BUG_4
          sub <= sub + 4'd1;
          if (decided && sub == 4'd15) begin st <= IDLE; decided <= 1'b0; end
`else
          sub <= (sub == 4'd15 || (st == STOP && sub == 4'd9)) ? 4'd0 : sub + 4'd1;
`endif
        end
      end
    end
  end
endmodule
`default_nettype wire
