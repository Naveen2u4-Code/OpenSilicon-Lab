// F04 lab: a small embedded logic analyzer (the same idea as Vivado's ILA, Quartus Signal Tap
// and LiteX's LiteScope), read and controlled over JTAG.
//
//   clk side : every (DIV+1) clocks it writes the probes into a 256-entry circular buffer
//              (one iCE40 block RAM). Once armed it keeps PRE samples of history, waits for the
//              trigger, then records the rest of the 256 and stops.
//   tck side : three JTAG data registers, chosen by the instruction:
//     IR 8  ILA_CTRL   34 bits, write only  [7:0] value  [15:8] mask  [23:16] pre  [31:24] div
//                                           [32] edge  [33] arm
//     IR 10 ILA_STATUS 16 bits, read only   [2:0] state  [15:8] address of the trigger sample
//     IR 9  ILA_DATA   16 bits, read only   [7:0] sample  [15:8] its index (0 = oldest);
//                                           every Update-DR moves on to the next sample
//
// Trigger: (probe & mask) == (value & mask). With edge = 1, only the sample where that
// condition BECOMES true triggers. mask = 0 triggers at once, which reads the probes live.
//
// Two clock domains: clk (the design) and tck (the JTAG adapter). The settings cross while
// nothing uses them, and the arm command crosses as a toggle through a two-flop synchroniser
// (D06). The buffer is a dual-clock RAM that tck reads only once the capture is DONE.
`default_nettype none

module ila #(
  parameter int W = 8               // probe width (the buffer is 256 x W)
) (
  input  logic         clk,
  input  logic [W-1:0] probe,
  // JTAG side, from jtag_tap
  input  logic         tck, tdi,
  input  logic [3:0]   ir,
  input  logic         capture_dr, shift_dr, update_dr,
  output logic         tdo
);
  localparam logic [3:0] I_CTRL = 4'h8, I_DATA = 4'h9, I_STATUS = 4'hA;
  localparam logic [2:0] S_IDLE = 3'd0, S_PRE = 3'd1, S_WAIT = 3'd2, S_POST = 3'd3, S_DONE = 3'd4;

  // ------------------------------------------------------------------ tck side: registers
  logic [33:0]  ctrl_sr;
  logic [15:0]  stat_sr, data_sr;
  logic [W-1:0] value, mask;
  logic [7:0]   pre, div;
  logic         edge_mode;
  logic         arm_tog = 1'b0;      // flips on every arm command
  logic [7:0]   rd_ptr;              // which sample ILA_DATA shows next
  logic [W-1:0] rd_data;
  logic [2:0]   state_t;             // the clk side's state, synchronised to tck
  logic [7:0]   trig_t;              // trigger address (stable once DONE)

  always_ff @(posedge tck) begin
    // ILA_CTRL
    if (ir == I_CTRL && shift_dr) ctrl_sr <= {tdi, ctrl_sr[33:1]};
    if (ir == I_CTRL && update_dr) begin
      value     <= ctrl_sr[W-1:0];
      mask      <= ctrl_sr[8+W-1:8];
      pre       <= ctrl_sr[23:16];
      div       <= ctrl_sr[31:24];
      edge_mode <= ctrl_sr[32];
      if (ctrl_sr[33]) arm_tog <= ~arm_tog;
      rd_ptr    <= 8'd0;
    end
    // ILA_STATUS
    if (ir == I_STATUS && capture_dr) stat_sr <= {trig_t, 5'd0, state_t};
    else if (ir == I_STATUS && shift_dr) stat_sr <= {tdi, stat_sr[15:1]};
    // ILA_DATA
    if (ir == I_DATA && capture_dr) data_sr <= {rd_ptr, 8'(rd_data)};
    else if (ir == I_DATA && shift_dr) data_sr <= {tdi, data_sr[15:1]};
    if (ir == I_DATA && update_dr) rd_ptr <= rd_ptr + 8'd1;
  end

  assign tdo = (ir == I_STATUS) ? stat_sr[0] : (ir == I_DATA) ? data_sr[0] : ctrl_sr[0];

  // ------------------------------------------------------------------ the buffer
  logic [W-1:0] mem [256];
  logic [7:0]   wptr = 8'd0;
  logic         we;
  logic [7:0]   trig_addr;
  always_ff @(posedge clk) if (we) mem[wptr] <= probe;
  // Sample i of the capture is at trig_addr - pre + i. Read one TCK cycle ahead of Capture-DR.
  always_ff @(posedge tck) rd_data <= mem[8'(trig_t - pre + rd_ptr)];

  // ------------------------------------------------------------------ clk side: capture
  logic [2:0] arm_s = 3'b000;        // arm_s[0] may go metastable; arm_s[1] and [2] are safe
  always_ff @(posedge clk) arm_s <= {arm_s[1:0], arm_tog};
  wire arm = arm_s[2] ^ arm_s[1];

  logic [2:0] state = S_IDLE;
  logic [7:0] divcnt = 8'd0, cnt;
  logic       prev_hit = 1'b0;
  wire        tick = (divcnt == 8'd0);
  wire        hit  = ((probe & mask) == (value & mask));
  wire        trig = hit && (!edge_mode || !prev_hit);
  assign we = tick && (state == S_PRE || state == S_WAIT || state == S_POST);

  always_ff @(posedge clk) begin
    divcnt <= tick ? div : divcnt - 8'd1;
    if (tick) prev_hit <= hit;
    if (arm) begin
      state  <= (pre == 8'd0) ? S_WAIT : S_PRE;
      cnt    <= 8'd0;
      divcnt <= 8'd0;
      prev_hit <= 1'b1;               // an edge trigger needs to see the condition go false first
      wptr   <= 8'd0;
    end else if (tick) begin
      if (we) wptr <= wptr + 8'd1;
      case (state)
        S_PRE:  begin cnt <= cnt + 8'd1; if (cnt + 8'd1 == pre) state <= S_WAIT; end
        S_WAIT: if (trig) begin
                  trig_addr <= wptr;
                  cnt       <= 8'd255 - pre;               // samples still to take after this one
                  state     <= (pre == 8'd255) ? S_DONE : S_POST;
                end
        S_POST: begin cnt <= cnt - 8'd1; if (cnt == 8'd1) state <= S_DONE; end
        default: ;
      endcase
    end
  end

  // Status back to tck. The state changes a few times per capture and the software only
  // waits for DONE, so a plain two-flop synchroniser is enough here.
  logic [2:0] st_s1, st_s2;
  always_ff @(posedge tck) begin st_s1 <= state; st_s2 <= st_s1; end
  assign state_t = st_s2;
  assign trig_t  = trig_addr;         // quasi-static: written once, read after DONE
endmodule

`default_nettype wire
