// D04 lab: self-checking testbench for the vending machine.
// The DUT's signals are bundled in a vend_if interface; the testbench drives coins
// through the interface's task. A reference model counts money in rupees, and at
// the end the books must balance:  money in = 15 x items + 5 x change + credit left.
// Needs interface support: run it with Verilator (make vending).
`timescale 1ns/1ps

module tb_vending;
  import fsm_pkg::*;

  logic clk = 0, rst_n = 0;
  always #5 clk = ~clk;

  vend_if bus (clk);                     // one interface instance

  vending dut (.clk, .rst_n, .coin(bus.coin), .vend(bus.vend), .change(bus.change));

  // ---------------- reference model ----------------
  int credit = 0;                        // rupees inserted towards the current item
  logic exp_vend = 0, exp_change = 0;

  function automatic int value(coin_t c);
    case (c)
      COIN_5:  return 5;
      COIN_10: return 10;
      default: return 0;                 // COIN_NONE and the illegal code
    endcase
  endfunction

  always @(posedge clk or negedge rst_n)
    if (!rst_n) begin
      credit = 0; exp_vend = 0; exp_change = 0;
    end else begin
      int total;
      total = credit + value(bus.coin);
      exp_vend   = (total >= 15);
      exp_change = (total == 20);
      credit     = (total >= 15) ? 0 : total;
    end

  // ---------------- checker and bookkeeping ----------------
  int errors = 0, checks = 0, money_in = 0, items = 0, changes = 0;
  always @(negedge clk) if (rst_n) begin
    checks++;
    if (bus.vend !== exp_vend || bus.change !== exp_change) begin
      errors++;
      if (errors <= 10) $display("FAIL t=%0t coin=%s : vend=%b change=%b, expected %b %b",
                                 $time, bus.coin.name(), bus.vend, bus.change, exp_vend, exp_change);
    end
    items   += int'(bus.vend);
    changes += int'(bus.change);
  end
  always @(posedge clk) if (rst_n) money_in += value(bus.coin);

  // ---------------- stimulus ----------------
  task automatic buy(input string label, input coin_t c[$]);
    $write("%-22s", label);
    foreach (c[i]) begin
      // .name() prints the enum label, or "" for a value that has no label
      $write(" %s", c[i].name() == "" ? "2'b11" : c[i].name());
      bus.insert(c[i]);
    end
    @(negedge clk);
    $display("  -> vend=%b change=%b", bus.vend, bus.change);
  endtask

  initial begin
    $dumpfile("vending.vcd");
    $dumpvars(0, tb_vending);
    bus.coin = COIN_NONE;
    repeat (2) @(posedge clk);
    #1 rst_n = 1;

    buy("5 + 10",          '{COIN_5, COIN_10});
    buy("10 + 5",          '{COIN_10, COIN_5});
    buy("5 + 5 + 5",       '{COIN_5, COIN_5, COIN_5});
    buy("10 + 10 (change)", '{COIN_10, COIN_10});
    buy("illegal code",    '{coin_t'(2'b11), COIN_10, COIN_5});   // 2'b11 must be ignored

    // random: 3000 cycles, a coin on about half of them, back to back allowed
    repeat (3000) begin
      case ($urandom_range(0, 3))
        0:       bus.coin = COIN_5;
        1:       bus.coin = COIN_10;
        default: bus.coin = COIN_NONE;
      endcase
      @(posedge clk) #1;
    end
    bus.coin = COIN_NONE;
    @(posedge clk) #1;

    if (money_in != 15 * items + 5 * changes + credit) begin
      errors++;
      $display("FAIL: books do not balance: in=%0d items=%0d change=%0d credit=%0d", money_in, items, changes, credit);
    end
    if (errors == 0) $display("PASS: vending, %0d checks, %0d items, Rs %0d in, 0 errors", checks, items, money_in);
    else             $display("FAIL: vending, %0d errors in %0d checks", errors, checks);
    $finish;
  end
endmodule
