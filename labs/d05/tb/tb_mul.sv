// D05 lab: self-checking testbench for the Booth/Wallace multiplier.
//   W = 8 : exhaustive, 65,536 signed products
//   W = 16: corners (most negative, +-1, 0, alternating bits) + N random (default
//           500,000; +N=20000 on the command line for a quicker run in Icarus)
// Reference: the signed '*' operator.
`timescale 1ns/1ps

module tb_mul;
  int errors = 0, checks = 0;

  logic signed [7:0]  a8, b8;   logic signed [15:0] y8;
  logic signed [15:0] a16, b16; logic signed [31:0] y16;
  booth_wallace #(.W(8))  u8  (.a(a8),  .b(b8),  .y(y8));
  booth_wallace #(.W(16)) u16 (.a(a16), .b(b16), .y(y16));

  task automatic chk16(input logic signed [15:0] x, input logic signed [15:0] z);
    logic signed [31:0] e;
    a16 = x; b16 = z;
    #1 e = 32'(x) * 32'(z);
    checks++;
    if (y16 !== e) begin
      errors++;
      if (errors <= 10) $display("FAIL W=16 %0d * %0d : got %0d expected %0d", x, z, y16, e);
    end
  endtask

  // the Booth digits of b, for the printed example
  function automatic string digits(logic [15:0] b);
    string s = "";
    logic [16:0] bx = {b, 1'b0};
    for (int j = 7; j >= 0; j--) begin
      case (bx[2*j +: 3])
        3'b001, 3'b010: s = {s, " +1"};
        3'b011:         s = {s, " +2"};
        3'b100:         s = {s, " -2"};
        3'b101, 3'b110: s = {s, " -1"};
        default:        s = {s, "  0"};
      endcase
    end
    return s;
  endfunction

  int n_rand = 500000;
  initial begin
    void'($value$plusargs("N=%d", n_rand));
    $display("Booth radix-4 digits of b = 16'h7B3D (31549), most significant first:");
    $display("  %s   (each digit d_j weighs 4^j)", digits(16'h7B3D));

    for (int i = -128; i < 128; i++)
      for (int j = -128; j < 128; j++) begin
        a8 = 8'(i); b8 = 8'(j);
        #1 checks++;
        if (y8 !== 16'(i * j)) begin
          errors++;
          if (errors <= 10) $display("FAIL W=8 %0d * %0d : got %0d", i, j, y8);
        end
      end

    chk16(-32768, -32768); chk16(-32768, 32767); chk16(32767, 32767);
    chk16(-1, -1); chk16(-1, 1); chk16(0, -32768); chk16(16'h5555, 16'hAAAA);
    repeat (n_rand) chk16(16'($urandom), 16'($urandom));

    if (errors == 0) $display("PASS: booth_wallace, %0d checks (8-bit exhaustive, 16-bit random), 0 errors", checks);
    else             $display("FAIL: booth_wallace, %0d errors in %0d checks", errors, checks);
    $finish;
  end
endmodule
