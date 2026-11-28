// D04 lab: self-checking testbench for the traffic-light controller.
// Instead of a second copy of the FSM, this testbench checks the RULES the
// controller must obey on every clock (a first taste of assertions, D11):
//   1. safety:  never green or yellow in both directions at once
//   2. order:   each light only goes GREEN -> YELLOW -> RED -> GREEN
//   3. yellow lasts exactly T_YELLOW clocks
//   4. highway green lasts at least T_HW_MIN clocks
//   5. farm green lasts at most T_FARM_MAX clocks, and ends early when the road empties
//   6. a waiting car gets a green within 2*T_YELLOW + T_HW_MIN + 1 clocks
//      (worst case: it arrives as the farm yellow starts)
// The raw reset goes through reset_sync, and is pulsed at random times.
`timescale 1ns/1ps

module tb_traffic;
  import fsm_pkg::*;

  localparam int T_HW_MIN = 8, T_FARM_MAX = 6, T_YELLOW = 3;

  logic    clk = 0, rst_n_raw = 0, rst_n, car = 0;
  lights_t lights;
  always #5 clk = ~clk;

  reset_sync u_rs (.clk, .rst_n_in(rst_n_raw), .rst_n_out(rst_n));
  traffic #(.T_HW_MIN(T_HW_MIN), .T_FARM_MAX(T_FARM_MAX), .T_YELLOW(T_YELLOW))
    dut (.clk, .rst_n, .car, .lights);

  function automatic string nm(light_t l);
    case (l) RED: return "R"; YELLOW: return "Y"; GREEN: return "G"; default: return "?"; endcase
  endfunction

  // ---------------- rule checker ----------------
  int errors = 0, checks = 0, wait_time = 0, farm_greens = 0;
  int run_len = 0;           // clocks the current light pattern has lasted
  lights_t prev;

  task automatic fail(string why);
    errors++;
    if (errors <= 10) $display("FAIL t=%0t hw=%s farm=%s car=%b : %s", $time, nm(lights.hw), nm(lights.farm), car, why);
  endtask

  function automatic logic legal_step(light_t a, light_t b);
    return (a == b) || (a == GREEN && b == YELLOW) || (a == YELLOW && b == RED) || (a == RED && b == GREEN);
  endfunction

  always @(negedge clk) begin
    if (!rst_n) begin
      // in reset the lights must already be in the safe state: highway green
      if (lights.hw !== GREEN || lights.farm !== RED) fail("not highway-green during reset");
      prev = lights; run_len = 0; wait_time = 0;
    end else begin
      checks++;
      if (lights.hw != RED && lights.farm != RED)            fail("both directions open");
      if (!legal_step(prev.hw, lights.hw))                   fail("illegal highway sequence");
      if (!legal_step(prev.farm, lights.farm))               fail("illegal farm sequence");
      if (lights != prev) begin                              // a pattern just ended: check its length
        if ((prev.hw == YELLOW || prev.farm == YELLOW) && run_len != T_YELLOW) fail($sformatf("yellow lasted %0d", run_len));
        if (prev.hw == GREEN && run_len < T_HW_MIN)                            fail($sformatf("highway green only %0d", run_len));
        if (prev.farm == GREEN && run_len > T_FARM_MAX)                        fail($sformatf("farm green lasted %0d", run_len));
        if (lights.farm == GREEN) farm_greens++;
        run_len = 1;
      end else run_len++;
      if (lights.farm == GREEN && run_len > T_FARM_MAX)       fail("farm green too long");
      // liveness: count how long a car has waited for a farm green
      wait_time = (car && lights.farm != GREEN) ? wait_time + 1 : 0;
      if (wait_time > 2 * T_YELLOW + T_HW_MIN + 1)                fail($sformatf("car waited %0d clocks", wait_time));
      prev = lights;
    end
  end

  // a readable trace of the first 40 clocks
  string t_car, t_hw, t_farm;
  always @(negedge clk) if (rst_n && $time < 450) begin
    t_car  = {t_car,  car ? "c" : "."};
    t_hw   = {t_hw,   nm(lights.hw)};
    t_farm = {t_farm, nm(lights.farm)};
  end

  initial begin
    $dumpfile("traffic.vcd");
    $dumpvars(0, tb_traffic);

    #23 rst_n_raw = 1;                 // released between clock edges: reset_sync aligns it
    // directed: a car arrives early, waits for the minimum highway green, then leaves
    repeat (3)  @(posedge clk); #1 car = 1;
    repeat (14) @(posedge clk); #1 car = 0;
    repeat (8)  @(posedge clk); #1 car = 1;   // a long queue: farm green is cut at T_FARM_MAX
    repeat (15) @(posedge clk); #1 car = 0;
    $display("car  %s", t_car);
    $display("hw   %s", t_hw);
    $display("farm %s", t_farm);

    // random traffic with occasional asynchronous resets
    repeat (4000) begin
      @(posedge clk);
      #1 if ($urandom_range(0, 7) == 0) car = ~car;
      if ($urandom_range(0, 999) == 0) begin
        #($urandom_range(1, 8)) rst_n_raw = 0;     // assert at a random point in the cycle
        #($urandom_range(3, 25)) rst_n_raw = 1;
      end
    end

    if (farm_greens < 10) fail("farm road almost never got green: stimulus too weak");
    if (errors == 0) $display("PASS: traffic, %0d checks, %0d farm-road greens, 0 errors", checks, farm_greens);
    else             $display("FAIL: traffic, %0d errors in %0d checks", errors, checks);
    $finish;
  end
endmodule
