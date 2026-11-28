/* F01 · How many LUTs? Estimate what common RTL blocks cost on an FPGA with 4-input
   LUTs (iCE40) or 6-input LUTs (Xilinx 7-series, UltraScale), and compare the
   estimate with what Yosys really produced in the lab ("make map"). */
(function () {
  "use strict";
  var el = UI.el;

  // lab results, Yosys 0.33 synth_ice40 (LUT4, CARRY, DFF, BRAM, DSP)
  var MEASURED = {
    and: { 4: [1, 0, 5], 16: [5, 0, 17], 64: [21, 0, 65] },
    xor: { 16: [5, 0, 17] },
    cnt: { 8: [8, 6, 8], 16: [16, 14, 16], 32: [32, 30, 32] }
  };

  var BLOCKS = {
    and: { label: "N-input AND / OR / XOR", nmin: 2, nmax: 64, n: 16,
      calc: function (n, k) {
        var luts = Math.ceil((n - 1) / (k - 1)), lv = Math.ceil(Math.log(n) / Math.log(k) - 1e-9);
        return { luts: luts, levels: Math.max(1, lv), note: "A tree: each LUT combines up to K signals, so every LUT after the first adds K−1 new inputs: ⌈(N−1)/(K−1)⌉ LUTs, ⌈log<sub>K</sub> N⌉ levels." };
      } },
    cnt: { label: "N-bit adder or counter", nmin: 2, nmax: 64, n: 16,
      calc: function (n, k) {
        return { luts: n, levels: 1, carry: true, note: "One LUT per bit computes the sum bit. The carry does <i>not</i> go through LUTs: a dedicated carry chain (SB_CARRY on iCE40, CARRY4/CARRY8 on Xilinx) ripples it through fast hard-wired logic beside the LUTs. So an adder costs N LUTs and its delay grows by only ~0.1–0.3 ns per bit." };
      } },
    any: { label: "Any function of N inputs (worst case)", nmin: 2, nmax: 12, n: 8,
      calc: function (n, k) {
        if (n <= k) return { luts: 1, levels: 1, note: "N ≤ K: one LUT, whatever the function." };
        var leaves = Math.pow(2, n - k), mux, lv;
        if (k === 4) { mux = leaves - 1; lv = 1 + (n - k); }                 // 2:1 muxes, one LUT4 each (3 inputs)
        else { mux = 0; var w = leaves; lv = 1; while (w > 1) { var q = Math.ceil(w / 4); mux += q; w = q; lv++; } } // 4:1 mux = LUT6
        return { luts: leaves + mux, levels: lv, note: "Shannon expansion: split on N−K inputs into 2<sup>N−K</sup> sub-functions of K inputs, one LUT each, then a multiplexer tree picks one (a LUT4 is a 2:1 mux, a LUT6 a 4:1 mux). The cost doubles with every extra input, which is why wide random logic is expensive on an FPGA." };
      } },
    mem: { label: "Memory, N = address bits (8-bit words)", nmin: 4, nmax: 14, n: 9,
      calc: function (n, k) {
        var bits = 8 * Math.pow(2, n);
        var bram = k === 4 ? Math.ceil(bits / 4096) : Math.ceil(bits / 36864);
        var lutram = k === 6 ? Math.ceil(Math.pow(2, n) / 64) * 8 : null;
        return { luts: null, levels: null, mem: { bits: bits, bram: bram, lutram: lutram }, note: "Memory with a <b>registered</b> read maps to block RAM (iCE40: 4 kbit SB_RAM40_4K; Xilinx: 36 kbit RAMB36). A combinational read cannot use block RAM. Xilinx can then use LUTs as small RAMs (distributed RAM, 64 bits per LUT6); the iCE40 has no LUT RAM, so it uses flip-flops." };
      } },
    mul: { label: "N × N multiplier", nmin: 4, nmax: 32, n: 16,
      calc: function (n, k) {
        var luts = Math.round(n * n * (k === 4 ? 2.9 : 1.1));
        var dsp = k === 4 ? Math.pow(Math.ceil(n / 16), 2) : Math.ceil(n / 25) * Math.ceil(n / 18);
        return { luts: luts, levels: null, dsp: dsp, note: "Without a DSP block a multiplier is an array of N² partial-product ANDs plus adders (D05). FPGAs have hard multipliers: SB_MAC16 (16×16) on the iCE40 UP5K, DSP48E1 (25×18) on 7-series. The LUT figure here is a rough rule of thumb; the lab measured 741 LUT4 for a 16×16 MAC." };
      } }
  };

  function init(root) {
    var cur = "and", K = 4, N = BLOCKS.and.n;
    var out = el("div");
    var nsl = UI.slider("N", 2, 64, 1, N, function (v) { return v; }, function (v) { N = v; render(); });
    var blockSeg = UI.seg(Object.keys(BLOCKS).map(function (k) { return [k, BLOCKS[k].label.split(",")[0].replace(" (worst case)", "")]; }), cur, function (v) {
      cur = v; var b = BLOCKS[v]; nsl.input.min = b.nmin; nsl.input.max = b.nmax; N = b.n; nsl.input.value = N; nsl.refresh(); render();
    });
    var kSeg = UI.seg([[4, "LUT4 (iCE40, ECP5)"], [6, "LUT6 (Xilinx 7-series)"]], K, function (v) { K = v; render(); });

    function render() {
      var b = BLOCKS[cur], r = b.calc(N, K), h = "<div class='readout'><span><b>" + b.label + "</b>, N = " + N + ", K = " + K + "</span></div>";
      if (r.luts != null) h += "<div class='readout'><span>LUTs: <b>" + r.luts.toLocaleString() + "</b></span>" + (r.levels ? "<span>logic levels: <b>" + r.levels + "</b></span>" : "") + (r.carry ? "<span>+ carry chain: <b>" + N + "</b> cells</span>" : "") + (r.dsp ? "<span>or <b>" + r.dsp + "</b> DSP block(s)</span>" : "") + "</div>";
      if (r.mem) h += "<div class='readout'><span>" + r.mem.bits.toLocaleString() + " bits</span><span>block RAMs: <b>" + r.mem.bram + "</b></span>" +
        (r.mem.lutram != null ? "<span>or distributed RAM: <b>" + r.mem.lutram + "</b> LUT6</span>" : "<span>or <b>" + r.mem.bits.toLocaleString() + "</b> flip-flops + a read mux (no LUT RAM)</span>") + "</div>";
      h += "<p class='simnote'>" + r.note + "</p>";
      var m = MEASURED[cur === "and" ? "and" : cur];
      if (K === 4 && m && m[N]) h += "<div class='verdict ok'><b>Measured in the lab</b> (Yosys synth_ice40): " + m[N][0] + " LUT4, " + m[N][1] + " SB_CARRY, " + m[N][2] + " flip-flops." + (cur === "cnt" ? " Yosys needs N−2 carry cells: the LSB has no carry in and the MSB has no carry out." : " The extra flip-flop is the registered output.") + "</div>";
      else if (K === 4 && cur === "mem" && N === 9) h += "<div class='verdict ok'><b>Measured in the lab</b>: ram_sync 512×8 → 1 SB_RAM40_4K (+14 LUTs and 27 flops that Yosys adds to give the read-during-write behaviour the RTL describes). ram_async 512×8 → 3,945 LUTs and 4,096 flops.</div>";
      else if (K === 4 && cur === "mul" && N === 16) h += "<div class='verdict ok'><b>Measured in the lab</b>: mac16 → 741 LUT4 + 25 carries without DSP inference, 1 SB_MAC16 with <code>synth_ice40 -dsp</code>.</div>";
      else if (K === 4) h += "<p class='simnote'>Lab measurements exist for: AND N = 4, 16, 64; counter N = 8, 16, 32; memory N = 9; multiplier N = 16.</p>";
      out.innerHTML = h;
    }
    root.appendChild(el("div", { class: "simbar" }, [blockSeg]));
    root.appendChild(el("div", { class: "simbar" }, [kSeg]));
    root.appendChild(el("div", { class: "controls" }, [nsl]));
    root.appendChild(out);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="lutmap"]').forEach(init);
  });
})();
