// D03 lab: exhaustive self-checking testbench for alu8.
// Every a (256) x every b (256) x every op (8) = 524,288 vectors, each compared
// against a reference model written in plain integer arithmetic.
`timescale 1ns/1ps

module tb_alu8;
  reg  [7:0] a, b;
  reg  [2:0] op;
  wire [7:0] y;
  wire       z, n, c, v;

  alu8 #(.WIDTH(8)) dut (.a(a), .b(b), .op(op), .y(y), .z(z), .n(n), .c(c), .v(v));

  // ---------------- reference model ----------------
  // Independent of the RTL on purpose: uses integers and signed arithmetic
  // instead of bit slicing, so a shared mistake is unlikely.
  reg [7:0] ey;
  reg       ec, ev;
  integer   sa, sb, sr;   // signed values of a, b and the exact result

  task model;
    begin
      sa = (a > 127) ? a - 256 : a;
      sb = (b > 127) ? b - 256 : b;
      ec = 0; ev = 0;
      case (op)
        3'd0: begin ey = a + b; ec = (a + b) > 255; sr = sa + sb; ev = (sr > 127) || (sr < -128); end
        3'd1: begin ey = a - b; ec = a < b;         sr = sa - sb; ev = (sr > 127) || (sr < -128); end
        3'd2: ey = a & b;
        3'd3: ey = a | b;
        3'd4: ey = a ^ b;
        3'd5: begin ey = a * 2;            ec = a >= 128; end
        3'd6: begin ey = a / 2;            ec = a % 2;    end
        3'd7: begin ey = (sa >>> 1) & 255; ec = a % 2;    end
      endcase
    end
  endtask

  integer errors = 0, vectors = 0;
  integer ia, ib, iop;
  reg [8*3-1:0] name;

  initial begin
    $dumpfile("alu8.vcd");
    $dumpvars(0, tb_alu8);
    for (iop = 0; iop < 8; iop = iop + 1)
      for (ia = 0; ia < 256; ia = ia + 1)
        for (ib = 0; ib < 256; ib = ib + 1) begin
          op = iop; a = ia; b = ib;
          #1;
          model;
          vectors = vectors + 1;
          if ({y, z, n, c, v} !== {ey, ey == 8'd0, ey[7], ec, ev}) begin
            errors = errors + 1;
            if (errors <= 10)
              $display("FAIL op=%0d a=%3d b=%3d : y=%3d z%b n%b c%b v%b  expected y=%3d z%b n%b c%b v%b",
                       op, a, b, y, z, n, c, v, ey, ey == 0, ey[7], ec, ev);
          end
        end
    // keep the VCD small: only the first few thousand vectors are interesting to look at
    if (errors == 0) $display("PASS: alu8, %0d vectors, 0 errors", vectors);
    else             $display("FAIL: alu8, %0d errors in %0d vectors", errors, vectors);
    $finish;
  end

  // stop dumping after 2000 ns so the VCD stays a few hundred kB
  initial #2000 $dumpoff;
endmodule
