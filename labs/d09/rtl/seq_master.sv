// D09 lab: a boot-ROM sequencer, the APB master of the lab SoC.
//
// A real SoC's CPU runs boot code from a ROM at the reset vector. To keep the FPGA build small
// and the bus traffic easy to follow, this lab replaces the CPU with a tiny programmable bus
// master: after reset it fetches 64-bit instructions from a ROM (loaded from a .hex file made by
// scripts/asm.py from boot.s) and turns each into APB transfers.
//
//   word = {op[63:60], addr[59:44], a[43:28], b[27:12], target[11:0]}
//   op  name  action
//   0   HALT  stop
//   1   WR    write a to addr
//   2   POLL  read addr until (data & a) == b
//   3   RD    read addr; B <= data[7:0]                (B is the one data register)
//   4   BEQ   read addr; if (data & a) == b jump to target
//   5   JMP   jump to target
//   6   TXH   write the ASCII hex digit of B[7:4] to addr
//   7   TXL   write the ASCII hex digit of B[3:0] to addr
//   8   TXB   write B to addr
//   9   XOR   read addr, write (data ^ a) back       (read-modify-write, e.g. toggle an LED)
// err goes high (and stays) if any transfer gets PSLVERR.
`default_nettype none

module seq_master #(
  parameter ROMFILE = "build/boot.hex",
  parameter int DEPTH = 256
) (
  input  logic        clk,
  input  logic        rst_n,
  output logic        psel,
  output logic        penable,
  output logic        pwrite,
  output logic [15:0] paddr,
  output logic [31:0] pwdata,
  input  logic [31:0] prdata,
  input  logic        pready,
  input  logic        pslverr,
  output logic        halted,
  output logic        err
);
  localparam logic [3:0] HALT = 4'd0, WR = 4'd1, POLL = 4'd2, RD = 4'd3, BEQ = 4'd4, JMP = 4'd5,
                         TXH = 4'd6, TXL = 4'd7, TXB = 4'd8, XOR = 4'd9;
  localparam logic [2:0] S_FETCH = 3'd0, S_DECODE = 3'd1, S_SETUP = 3'd2, S_ACCESS = 3'd3,
                         S_EXEC = 3'd4, S_HALT = 3'd5;

  logic [63:0] rom [0:DEPTH-1];
  initial $readmemh(ROMFILE, rom);

  logic [63:0] q;
  logic [7:0]  pc, breg;
  logic [2:0]  st;
  logic [31:0] rdata;
  logic        phase;                 // XOR: 0 = read done, 1 = write done

  wire [3:0]  op   = q[63:60];
  wire [15:0] addr = q[59:44];
  wire [15:0] a    = q[43:28];
  wire [15:0] b    = q[27:12];
  wire [7:0]  tgt  = q[7:0];
  wire        hit  = ((rdata[15:0] & a) == b);

  function automatic logic [7:0] hexc(input logic [3:0] n);
    hexc = (n < 4'd10) ? (8'h30 + {4'h0, n}) : (8'h37 + {4'h0, n});   // '0'..'9', 'A'..'F'
  endfunction

  always_ff @(posedge clk) q <= rom[pc];   // synchronous ROM read: maps onto block RAM

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      st <= S_FETCH; pc <= '0; breg <= '0; rdata <= '0; phase <= 1'b0; err <= 1'b0;
      psel <= 1'b0; penable <= 1'b0; pwrite <= 1'b0; paddr <= '0; pwdata <= '0;
    end else begin
      case (st)
        S_FETCH: st <= S_DECODE;                       // q is valid one cycle after pc
        S_DECODE: begin
          paddr <= addr;
          case (op)
            HALT: st <= S_HALT;
            JMP:  begin pc <= tgt; st <= S_FETCH; end
            WR:   begin pwrite <= 1'b1; pwdata <= {16'h0, a};         st <= S_SETUP; end
            TXH:  begin pwrite <= 1'b1; pwdata <= {24'h0, hexc(breg[7:4])}; st <= S_SETUP; end
            TXL:  begin pwrite <= 1'b1; pwdata <= {24'h0, hexc(breg[3:0])}; st <= S_SETUP; end
            TXB:  begin pwrite <= 1'b1; pwdata <= {24'h0, breg};      st <= S_SETUP; end
            default: begin pwrite <= 1'b0; st <= S_SETUP; end         // POLL, RD, BEQ, XOR read
          endcase
        end
        S_SETUP:  begin psel <= 1'b1; penable <= 1'b0; st <= S_ACCESS; end
        S_ACCESS: begin
          penable <= 1'b1;
          if (penable && pready) begin                 // the ACCESS cycle completes
            psel <= 1'b0; penable <= 1'b0;
            rdata <= prdata;
            if (pslverr) err <= 1'b1;
            st <= S_EXEC;
          end
        end
        S_EXEC: begin
          st <= S_FETCH;
          case (op)
            POLL: if (hit) pc <= pc + 8'd1;            // otherwise fetch the same POLL again
            RD:   begin breg <= rdata[7:0]; pc <= pc + 8'd1; end
            BEQ:  pc <= hit ? tgt : pc + 8'd1;
            XOR:  if (!phase) begin                    // now write the modified value back
                    phase <= 1'b1; pwrite <= 1'b1; pwdata <= rdata ^ {16'h0, a}; st <= S_SETUP;
                  end else begin phase <= 1'b0; pc <= pc + 8'd1; end
            default: pc <= pc + 8'd1;
          endcase
        end
        default: st <= S_HALT;
      endcase
    end
  end
  assign halted = (st == S_HALT);
endmodule
`default_nettype wire
