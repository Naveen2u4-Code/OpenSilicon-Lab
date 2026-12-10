// F04 lab: an IEEE 1149.1 (JTAG) test access port built from FPGA fabric.
//
// The iCE40 UP5K has no JTAG port of its own, so this TAP sits on four PMOD pins and an
// external adapter (an FT2232H, or OpenOCD's remote_bitbang into a simulation) drives it.
// Xilinx parts give the same thing to user logic through the BSCANE2 primitive; that is how
// Vivado's ILA reaches the chip's JTAG port.
//
//   * 16-state TAP controller, moved by TMS on the rising edge of TCK
//   * 4-bit instruction register; after reset it holds IDCODE
//   * IDCODE (32 bits) and BYPASS (1 bit) are here; user data registers live outside,
//     selected by ir, and feed their bit 0 into user_tdo
//   * TDO changes on the FALLING edge of TCK, so the adapter can sample it on the rising edge
`default_nettype none

module jtag_tap #(
  parameter logic [31:0] IDCODE = 32'h1F04_CF03    // version 1, part F04C, maker 0x781 (none), bit 0 = 1
) (
  input  logic       tck, tms, tdi,
  output logic       tdo,
  output logic [3:0] ir,              // current instruction
  output logic       capture_dr,      // one TCK cycle in each state: user registers load ...
  output logic       shift_dr,        // ... shift (towards bit 0, which goes out on TDO) ...
  output logic       update_dr,       // ... and act on what was shifted in
  output logic [3:0] state,           // for the logic analyzer and the testbench
  input  logic       user_tdo
);
  // State encoding as in the 1149.1 standard's state diagram (and in OpenOCD's tap_state_t order).
  localparam logic [3:0]
    TLR = 4'hF, RTI = 4'hC,
    SEL_DR = 4'h7, CAP_DR = 4'h6, SH_DR = 4'h2, EX1_DR = 4'h1, PAU_DR = 4'h3, EX2_DR = 4'h0, UPD_DR = 4'h5,
    SEL_IR = 4'h4, CAP_IR = 4'hE, SH_IR = 4'hA, EX1_IR = 4'h9, PAU_IR = 4'hB, EX2_IR = 4'h8, UPD_IR = 4'hD;

  localparam logic [3:0] I_IDCODE = 4'h1, I_BYPASS = 4'hF;

  logic [3:0] st = TLR;                     // FPGA flip-flops start in a known state after configuration
  always_ff @(posedge tck)
    case (st)
      TLR:    st <= tms ? TLR    : RTI;
      RTI:    st <= tms ? SEL_DR : RTI;
      SEL_DR: st <= tms ? SEL_IR : CAP_DR;
      CAP_DR: st <= tms ? EX1_DR : SH_DR;
      SH_DR:  st <= tms ? EX1_DR : SH_DR;
      EX1_DR: st <= tms ? UPD_DR : PAU_DR;
      PAU_DR: st <= tms ? EX2_DR : PAU_DR;
      EX2_DR: st <= tms ? UPD_DR : SH_DR;
      UPD_DR: st <= tms ? SEL_DR : RTI;
      SEL_IR: st <= tms ? TLR    : CAP_IR;
      CAP_IR: st <= tms ? EX1_IR : SH_IR;
      SH_IR:  st <= tms ? EX1_IR : SH_IR;
      EX1_IR: st <= tms ? UPD_IR : PAU_IR;
      PAU_IR: st <= tms ? EX2_IR : PAU_IR;
      EX2_IR: st <= tms ? UPD_IR : SH_IR;
      UPD_IR: st <= tms ? SEL_DR : RTI;
      default: st <= TLR;
    endcase
  assign state      = st;
  assign capture_dr = (st == CAP_DR);
  assign shift_dr   = (st == SH_DR);
  assign update_dr  = (st == UPD_DR);

  // Instruction register: Capture-IR loads xx01 (the standard asks for 01 in the two low bits;
  // OpenOCD checks it to count the devices on the chain).
  logic [3:0] ir_sr;
  logic [3:0] ir_q = I_IDCODE;
  always_ff @(posedge tck) begin
    if (st == CAP_IR)     ir_sr <= 4'b0001;
    else if (st == SH_IR) ir_sr <= {tdi, ir_sr[3:1]};
    if (st == TLR)         ir_q <= I_IDCODE;
    else if (st == UPD_IR) ir_q <= ir_sr;
  end
  assign ir = ir_q;

  // The two data registers every TAP must have.
  logic [31:0] id_sr;
  logic        bypass;
  always_ff @(posedge tck) begin
    if (st == CAP_DR) begin id_sr <= IDCODE; bypass <= 1'b0; end
    else if (st == SH_DR) begin id_sr <= {tdi, id_sr[31:1]}; bypass <= tdi; end
  end

  // TDO: what goes out depends on the state and the instruction; it changes on the falling edge.
  wire tdo_d = (st == SH_IR)         ? ir_sr[0] :
               (ir_q == I_IDCODE)    ? id_sr[0] :
               (ir_q == I_BYPASS)    ? bypass   : user_tdo;
  always_ff @(negedge tck) tdo <= tdo_d;
endmodule

`default_nettype wire
