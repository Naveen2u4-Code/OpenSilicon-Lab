// D07 lab: a single-cycle RV32I core.
//
// Every instruction completes in one clock cycle:
//   fetch (imem, combinational) -> decode -> register read -> ALU / branch compare
//   -> data memory (combinational read) -> write back at the clock edge.
// The clock period must cover the whole path, which is why real cores are pipelined
// (see the pipeline simulation in section 4 of the module page).
//
// Implements all 37 RV32I user-level instructions (FENCE is a no-op). ECALL is passed
// to the environment (the testbench) through the `ecall` output, Linux-style:
//   a7 = 93 (exit):  the core halts; a0 is the exit code
//   a7 = 64 (write): the testbench prints a2 bytes from address a1; a0 <- a2
// so the same program runs unchanged on this core and on qemu-riscv32 (user mode).
//
// BUG_SRA (simulation only, for the "break it" step): make SRA/SRAI shift in zeros.
`default_nettype none

module rv32i_core #(
  parameter logic [31:0] RESET_PC = 32'h0001_0000
) (
  input  logic        clk,
  input  logic        rst,          // synchronous, active high
  // instruction memory (combinational read)
  output logic [31:0] imem_addr,
  input  logic [31:0] imem_rdata,
  // data memory (combinational read, write at the clock edge)
  output logic [31:0] dmem_addr,
  output logic [31:0] dmem_wdata,
  output logic [3:0]  dmem_wstrb,   // byte enables; 0 = no write
  input  logic [31:0] dmem_rdata,
  // environment call and status
  output logic        ecall,
  output logic        halted,
  // retire port, for the trace: rd/value written by the instruction at pc
  output logic [31:0] ret_pc,
  output logic        ret_we,
  output logic [4:0]  ret_rd,
  output logic [31:0] ret_val
);
  // ------------------------------------------------------------------ state
  logic [31:0] pc;
  logic [31:0] x [32];              // register file; x[0] is never written

  // ------------------------------------------------------------------ decode
  logic [31:0] ins;
  logic [6:0]  opcode;
  logic        f7_5;                // funct7[5]: SUB and SRA/SRAI
  logic [2:0]  funct3;
  logic [4:0]  rd, rs1, rs2;
  assign ins    = imem_rdata;
  assign opcode = ins[6:0];
  assign rd     = ins[11:7];
  assign funct3 = ins[14:12];
  assign rs1    = ins[19:15];
  assign rs2    = ins[24:20];
  assign f7_5   = ins[30];

  localparam logic [6:0] OP_LUI = 7'b0110111, OP_AUIPC = 7'b0010111, OP_JAL  = 7'b1101111,
                         OP_JALR = 7'b1100111, OP_BR   = 7'b1100011, OP_LOAD = 7'b0000011,
                         OP_STORE = 7'b0100011, OP_IMM = 7'b0010011, OP_REG  = 7'b0110011,
                         OP_FENCE = 7'b0001111, OP_SYS = 7'b1110011;

  // immediates: the five formats
  logic [31:0] imm_i, imm_s, imm_b, imm_u, imm_j;
  assign imm_i = {{20{ins[31]}}, ins[31:20]};
  assign imm_s = {{20{ins[31]}}, ins[31:25], ins[11:7]};
  assign imm_b = {{19{ins[31]}}, ins[31], ins[7], ins[30:25], ins[11:8], 1'b0};
  assign imm_u = {ins[31:12], 12'b0};
  assign imm_j = {{11{ins[31]}}, ins[31], ins[19:12], ins[20], ins[30:21], 1'b0};

  logic [31:0] a, b;                // register operands
  assign a = (rs1 == 5'd0) ? 32'd0 : x[rs1];
  assign b = (rs2 == 5'd0) ? 32'd0 : x[rs2];

  // ------------------------------------------------------------------ ALU
  // op: funct3 of OP/OP-IMM; alt = funct7[5] (SUB, SRA)
  logic [31:0] alu_b, alu_y;
  logic        alu_alt;
  assign alu_b   = (opcode == OP_REG) ? b : imm_i;
  assign alu_alt = f7_5 & ((opcode == OP_REG) | (funct3 == 3'b101));
  always @* begin
    case (funct3)
      3'b000: alu_y = (alu_alt && opcode == OP_REG) ? a - alu_b : a + alu_b;   // ADD/SUB
      3'b001: alu_y = a << alu_b[4:0];                                         // SLL
      3'b010: alu_y = {31'd0, $signed(a) < $signed(alu_b)};                    // SLT
      3'b011: alu_y = {31'd0, a < alu_b};                                      // SLTU
      3'b100: alu_y = a ^ alu_b;                                               // XOR
`ifdef BUG_SRA
      3'b101: alu_y = a >> alu_b[4:0];                                         // SRL, and the bug
`else
      3'b101: alu_y = alu_alt ? $unsigned($signed(a) >>> alu_b[4:0])           // SRA
                              : a >> alu_b[4:0];                               // SRL
`endif
      3'b110: alu_y = a | alu_b;                                               // OR
      default: alu_y = a & alu_b;                                              // AND
    endcase
  end

  // ------------------------------------------------------------------ branches
  logic take;
  always_comb begin
    case (funct3)
      3'b000:  take = (a == b);                        // BEQ
      3'b001:  take = (a != b);                        // BNE
      3'b100:  take = ($signed(a) <  $signed(b));      // BLT
      3'b101:  take = ($signed(a) >= $signed(b));      // BGE
      3'b110:  take = (a <  b);                        // BLTU
      3'b111:  take = (a >= b);                        // BGEU
      default: take = 1'b0;
    endcase
  end

  // ------------------------------------------------------------------ memory
  logic [31:0] addr;
  logic [1:0]  ofs;
  assign addr = a + ((opcode == OP_STORE) ? imm_s : imm_i);
  assign ofs  = addr[1:0];
  assign imem_addr = pc;
  assign dmem_addr = {addr[31:2], 2'b00};
  // stores: shift the data into its byte lanes and enable only those bytes
  always @* begin
    dmem_wdata = b << (8 * ofs);
    dmem_wstrb = 4'b0000;
    if (opcode == OP_STORE && !halted)
      case (funct3[1:0])
        2'b00:   dmem_wstrb = 4'b0001 << ofs;          // SB
        2'b01:   dmem_wstrb = 4'b0011 << ofs;          // SH (must be 2-byte aligned)
        default: dmem_wstrb = 4'b1111;                 // SW (must be 4-byte aligned)
      endcase
  end
  // loads: pick the bytes, then sign- or zero-extend
  /* verilator lint_off UNUSEDSIGNAL */
  logic [31:0] ld_word;             // only the low 16 bits are used after the shift
  /* verilator lint_on UNUSEDSIGNAL */
  logic [31:0] ld_val;
  assign ld_word = dmem_rdata >> (8 * ofs);
  always @*
    case (funct3)
      3'b000:  ld_val = {{24{ld_word[7]}},  ld_word[7:0]};     // LB
      3'b001:  ld_val = {{16{ld_word[15]}}, ld_word[15:0]};    // LH
      3'b100:  ld_val = {24'd0, ld_word[7:0]};                 // LBU
      3'b101:  ld_val = {16'd0, ld_word[15:0]};                // LHU
      default: ld_val = dmem_rdata;                            // LW
    endcase

  // ------------------------------------------------------------------ write back, next pc
  logic [31:0] wb_val, pc4, pc_next;
  logic        wb_en;
  assign pc4 = pc + 32'd4;
  assign ecall = (opcode == OP_SYS) && (ins[31:20] == 12'd0) && !halted;
  always_comb begin
    wb_en   = 1'b1;
    wb_val  = alu_y;
    pc_next = pc4;
    case (opcode)
      OP_LUI:   wb_val = imm_u;
      OP_AUIPC: wb_val = pc + imm_u;
      OP_JAL:   begin wb_val = pc4; pc_next = pc + imm_j; end
      OP_JALR:  begin wb_val = pc4; pc_next = (a + imm_i) & ~32'd1; end
      OP_BR:    begin wb_en = 1'b0; if (take) pc_next = pc + imm_b; end
      OP_LOAD:  wb_val = ld_val;
      OP_STORE: wb_en = 1'b0;
      OP_IMM, OP_REG: ;
      OP_SYS:   begin                                  // ECALL: write -> a0 = length
                  wb_en  = (x[17] == 32'd64);
                  wb_val = x[12];
                end
      OP_FENCE: wb_en = 1'b0;                          // FENCE: no effect on this core
      default:  wb_en = 1'b0;                          // unknown opcodes are ignored
    endcase
  end
  logic [4:0] wb_rd;
  assign wb_rd = (opcode == OP_SYS) ? 5'd10 : rd;

  always_ff @(posedge clk) begin
    if (rst) begin
      pc     <= RESET_PC;
      halted <= 1'b0;
      for (int i = 0; i < 32; i++) x[i] <= 32'd0;
    end else if (!halted) begin
      if (wb_en && wb_rd != 5'd0) x[wb_rd] <= wb_val;
      if (ecall && x[17] == 32'd93) halted <= 1'b1;    // exit
      else pc <= pc_next;
    end
  end

  assign ret_pc  = pc;
  assign ret_we  = wb_en && wb_rd != 5'd0 && !halted;
  assign ret_rd  = wb_rd;
  assign ret_val = wb_val;
endmodule

`default_nettype wire
