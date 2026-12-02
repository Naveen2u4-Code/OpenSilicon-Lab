// D09 lab: APB GPIO, a timer and an interrupt status/enable pair.
//
//   offset  name        access  bits
//   0x00    GPIO_OUT    RW      [7:0] output pins
//   0x04    GPIO_IN     R       [7:0] input pins, after a two-flop synchroniser
//   0x08    PRESCALE    RW      [15:0] the timer counts once every PRESCALE+1 clocks
//   0x0C    COMPARE     RW      [15:0] the counter runs 0..COMPARE, then wraps and sets STATUS.match
//   0x10    COUNT       R       [15:0] current count
//   0x14    IRQ_STATUS  R/W1C   [0] timer match  [1] falling edge on GPIO_IN[0] (a button press)
//                               set by hardware, cleared by writing 1 (write-one-to-clear)
//   0x18    IRQ_ENABLE  RW      [1:0] which STATUS bits drive the irq output
//   other   -           -       PSLVERR
// Timer period = (PRESCALE+1) * (COMPARE+1) clocks.
`default_nettype none

module apb_gpio_timer (
  input  logic        pclk,
  input  logic        presetn,
  input  logic        psel,
  input  logic        penable,
  input  logic        pwrite,
  input  logic [11:0] paddr,
  input  logic [31:0] pwdata,
  output logic [31:0] prdata,
  output logic        pready,
  output logic        pslverr,
  output logic [7:0]  gpio_out,
  input  logic [7:0]  gpio_in,
  output logic        irq
);
  logic [7:0]  s1, s2, s3;                // synchroniser and the previous value for edge detect
  logic [15:0] pre, cmp, pcnt, count;
  logic [1:0]  status, en;

  wire access = psel && penable;
  wire [9:0] idx = paddr[11:2];
  wire bad   = idx > 10'd6;
  assign pready  = 1'b1;
  assign pslverr = access && bad;
  wire wr = access && pwrite && !bad;

  wire tick  = (pcnt == pre);
  wire match = tick && (count == cmp);
  wire fall  = s3[0] && !s2[0];

  always_ff @(posedge pclk or negedge presetn) begin
    if (!presetn) begin
      s1 <= '0; s2 <= '0; s3 <= '0; gpio_out <= '0;
      pre <= '0; cmp <= 16'hFFFF; pcnt <= '0; count <= '0; status <= '0; en <= '0;
    end else begin
      s1 <= gpio_in; s2 <= s1; s3 <= s2;
      pcnt  <= tick ? 16'd0 : pcnt + 16'd1;
      if (tick) count <= match ? 16'd0 : count + 16'd1;
      if (wr && idx == 10'd0) gpio_out <= pwdata[7:0];
      if (wr && idx == 10'd2) begin pre <= pwdata[15:0]; pcnt <= '0; end
      if (wr && idx == 10'd3) begin cmp <= pwdata[15:0]; count <= '0; end
      if (wr && idx == 10'd6) en <= pwdata[1:0];
      // hardware set wins over a software clear in the same cycle
      status[0] <= match || (status[0] && !(wr && idx == 10'd5 && pwdata[0]));
      status[1] <= fall  || (status[1] && !(wr && idx == 10'd5 && pwdata[1]));
    end
  end

  always_comb begin
    case (idx)
      10'd0:   prdata = {24'h0, gpio_out};
      10'd1:   prdata = {24'h0, s2};
      10'd2:   prdata = {16'h0, pre};
      10'd3:   prdata = {16'h0, cmp};
      10'd4:   prdata = {16'h0, count};
      10'd5:   prdata = {30'h0, status};
      10'd6:   prdata = {30'h0, en};
      default: prdata = 32'h0;
    endcase
  end

  assign irq = |(status & en);
endmodule
`default_nettype wire
