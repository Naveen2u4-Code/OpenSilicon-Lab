// Capstone: mixed-signal testbench. The real RTL (adc_top: SAR controller + FIFO) runs
// against behavioural models of the analog front end, written with real numbers:
//
//   vin(t)  a sine, VREF/2 + AMP*VREF/2*sin(2*pi*fin*t), with fin = M/NS * fs (coherent:
//           exactly M periods in NS samples, so the FFT needs no window)
//   T/H     samples vin at the clock edge that ends the SAMPLE cycle
//   C-DAC   charge-redistribution DAC of 256 unit capacitors (bit i uses 2^i units, plus one
//           dummy): vdac = VREF * (units switched to VREF) / (all units). Each unit has a
//           random error of SIGMA % (Gaussian), the dominant static error of a real SAR ADC.
//   comp    decides at the falling edge: cmp = (vin_s + offset + noise >= vdac), with a
//           Gaussian noise of NOISE LSB rms per decision and an offset of OFFSET LSB
//
// The host pops the FIFO every HOSTGAP cycles (1 = as fast as it can). Codes go to
// build/codes.txt for scripts/enob.py. (When run falls, the conversion in progress still
// finishes, so there is one conversion more than NS; only the first NS codes are written.)
//
// Checks: with an ideal front end (SIGMA = NOISE = OFFSET = 0) every code must equal
// floor(vin_s / LSB), conversions must be exactly 10 cycles apart, and every code must
// reach the host in order. With HOSTGAP > 10 the host is slower than the ADC: the FIFO
// fills, codes are lost, and the overflow flag must rise.
//
// Plusargs: +NS=1024 +M=63 +AMP=0.98 +SIGMA=0 +NOISE=0 +OFFSET=0 +SEED=1 +HOSTGAP=1 +VCD
`timescale 1ns/1ps

module tb_adc;
  localparam int    N = 8, AW = 4, CODES = 1 << N;
  localparam real   VREF = 1.8, LSB = VREF / CODES, TCLK = 100.0;   // 10 MHz, 1 MS/s
  localparam real   PI = 3.14159265358979;

  logic clk = 0, rst_n = 0, run = 0, cmp = 0, pop = 0, clr_ovf = 0;
  logic sample, empty, overflow;
  logic [N-1:0] dac, rdata;
  logic [AW:0]  count;
  always #(TCLK / 2) clk = ~clk;

  adc_top #(.N(N), .AW(AW)) dut (.*);

  // ---------------------------------------------------------------- settings
  int  ns, m, seed, hostgap;
  real amp, sigma, noise, offset, fin;
  real unit [CODES];                 // unit capacitors, nominal 1.0
  real ctot;

  // Gaussian random numbers (Box-Muller) from $urandom, so the run is set by +SEED
  function automatic real gauss();
    real u1, u2;
    u1 = ($urandom % 1000000 + 1) / 1000001.0;
    u2 = ($urandom % 1000000) / 1000000.0;
    return $sqrt(-2.0 * $ln(u1)) * $cos(2.0 * PI * u2);
  endfunction

  function automatic real vdac_of(input logic [N-1:0] d);
    real on = 0.0;
    for (int i = 0; i < N; i++)
      if (d[i]) for (int j = (1 << i) - 1; j < (1 << (i + 1)) - 1; j++) on += unit[j];
    return VREF * on / ctot;
  endfunction

  // ---------------------------------------------------------------- analog front end
  real vin_s = 0.0;
  always @(posedge clk) if (sample) vin_s <= VREF / 2 + amp * VREF / 2 * $sin(2.0 * PI * fin * $realtime * 1e-9);
  always @(negedge clk) cmp <= (vin_s + (offset + noise * gauss()) * LSB >= vdac_of(dac));

  // ---------------------------------------------------------------- expected codes
  int exp_q[$];
  int expected_now, lost = 0, conversions = 0, last_valid = -1, cyc = 0, timing_err = 0;
  always @(posedge clk) cyc++;
  always @(posedge clk) if (sample) begin
    real v;
    v = VREF / 2 + amp * VREF / 2 * $sin(2.0 * PI * fin * $realtime * 1e-9);
    expected_now = $floor(v / LSB);
    if (expected_now < 0) expected_now = 0;
    if (expected_now > CODES - 1) expected_now = CODES - 1;
  end
  always @(posedge clk) if (dut.valid) begin
    conversions++;
    if (last_valid >= 0 && cyc - last_valid != N + 2) timing_err++;
    last_valid = cyc;
    if (dut.u_fifo.full) lost++;              // the FIFO will ignore this push
    else exp_q.push_back(expected_now);
  end

  // ---------------------------------------------------------------- host
  int got = 0, code_err = 0, fd;
  always @(negedge clk) pop <= rst_n && !empty && (cyc % hostgap == 0);
  always @(posedge clk) if (pop && !empty) begin
    int e;
    e = exp_q.pop_front();
    if (got < ns) $fdisplay(fd, "%0d", rdata);   // the first NS codes: an exact number of periods
    if (rdata !== e[N-1:0]) begin
      code_err++;
      if (sigma == 0 && noise == 0 && offset == 0 && code_err <= 5)
        $display("FAIL sample %0d: code %0d, expected %0d", got, rdata, e);
    end
    got++;
  end

  // ---------------------------------------------------------------- test
  initial begin
    if (!$value$plusargs("NS=%d", ns)) ns = 1024;
    if (!$value$plusargs("M=%d", m)) m = 63;
    if (!$value$plusargs("SEED=%d", seed)) seed = 1;
    if (!$value$plusargs("HOSTGAP=%d", hostgap)) hostgap = 1;
    if (!$value$plusargs("AMP=%f", amp)) amp = 0.98;
    if (!$value$plusargs("SIGMA=%f", sigma)) sigma = 0.0;
    if (!$value$plusargs("NOISE=%f", noise)) noise = 0.0;
    if (!$value$plusargs("OFFSET=%f", offset)) offset = 0.0;
    if ($test$plusargs("VCD")) begin $dumpfile("build/tb_adc.vcd"); $dumpvars(0, tb_adc); end
    void'($urandom(seed));
    fin = 1.0e6 * m / ns;                    // fs = 1 MS/s
    ctot = 0.0;
    foreach (unit[j]) begin unit[j] = 1.0 + sigma / 100.0 * gauss(); ctot += unit[j]; end
    fd = $fopen("build/codes.txt", "w");

    repeat (3) @(negedge clk);
    rst_n = 1;
    @(negedge clk) run = 1;
    wait (conversions == ns);
    @(negedge clk) run = 0;
    repeat (20 * (1 << AW) * hostgap + 50) @(posedge clk);   // let the host drain the FIFO
    $fclose(fd);

    $display("tb_adc: %0d conversions, %0d codes read, %0d lost, overflow=%0b", conversions, got, lost, overflow);
    $display("  front end: SIGMA=%0.3f %%  NOISE=%0.3f LSB  OFFSET=%0.2f LSB  fin=%0.4f kHz  amplitude=%0.2f FS",
             sigma, noise, offset, fin / 1e3, amp);
    $display("  codes different from an ideal ADC: %0d of %0d", code_err, got);
    if (timing_err) $display("FAIL: %0d conversions not %0d cycles apart", timing_err, N + 2);
    if (hostgap > N + 2) begin
      if (overflow && lost > 0 && got + lost == conversions && timing_err == 0)
        $display("PASS tb_adc (host too slow: overflow raised, %0d codes lost, the rest in order)", lost);
      else $display("FAIL tb_adc: overflow=%0b lost=%0d got=%0d", overflow, lost, got);
    end else if (sigma == 0 && noise == 0 && offset == 0) begin
      if (code_err == 0 && got == conversions && lost == 0 && !overflow && timing_err == 0)
        $display("PASS tb_adc (ideal front end: every code exact)");
      else $display("FAIL tb_adc");
    end else begin
      if (got == conversions && lost == 0 && timing_err == 0) $display("PASS tb_adc (non-ideal front end: run scripts/enob.py for the quality)");
      else $display("FAIL tb_adc");
    end
    $finish;
  end
endmodule
