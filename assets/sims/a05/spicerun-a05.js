/* A05 · experiments for the in-page ngspice runner (assets/sims/lib/spicerun.js).
   Same square-law NMOS as the lab: KP = mu_n Cox = 200 uA/V^2, VTH = 0.5 V, VDD = 1.8 V. */
(function () {
  "use strict";
  var KP = 200e-6, VT = 0.5, VDD = 1.8;
  function si(v, u) { return Plot.si(v, u, 3); }
  function par(a, b) { return !isFinite(a) ? b : !isFinite(b) ? a : a * b / (a + b); }
  function col(n) { return Plot.css(n); }

  // hand analysis of the resistor-loaded CS stage, square law with lambda
  function bias(p) {
    var beta = KP * p.W / p.L, vov = p.VGS - VT;
    if (vov <= 0) return { off: true, vov: vov };
    var A = 0.5 * beta * vov * vov;
    var id = A * (1 + p.LAM * VDD) / (1 + A * p.LAM * p.RD), vds = VDD - id * p.RD;
    var gm = 2 * id / vov, ro = p.LAM > 0 ? (1 + p.LAM * vds) / (p.LAM * id) : Infinity;
    return { off: false, vov: vov, id: id, vds: vds, sat: vds >= vov, gm: gm, ro: ro, rout: par(p.RD, ro), av: gm * par(p.RD, ro) };
  }
  function regionNote(b) {
    if (b.off) return "<span><b style='color:var(--analog)'>M1 is off</b>: V<sub>GS</sub> is below V<sub>TH</sub> = 0.5 V, so there is no gain.</span>";
    if (!b.sat) return "<span><b style='color:var(--analog)'>M1 is in triode</b>: V<sub>DS</sub> = " + b.vds.toFixed(2) + " V is below V<sub>ov</sub> = " + b.vov.toFixed(2) + " V. The saturation formulas no longer hold, and the further into triode it goes, the faster the gain falls. Reduce R<sub>D</sub>, W/L or V<sub>GS</sub>.</span>";
    return "";
  }

  var CS_CIRCUIT =
    ".model NL NMOS(LEVEL=1 KP=200u VTO=0.5 LAMBDA={LAM})\n" +
    "VDD vdd 0 1.8\n" +
    "Vin in 0 DC {VGS} AC 1\n" +
    "RD  vdd out {RD}\n" +
    "M1  out in 0 0 NL W={W} L={L}\n";

  var common = [
    { name: "W", label: "W", lo: 1e-6, hi: 100e-6, value: 10e-6, log: true, unit: "m" },
    { name: "L", label: "L", lo: 0.3e-6, hi: 5e-6, value: 1e-6, log: true, unit: "m" },
    { name: "RD", label: "RD", lo: 500, hi: 100e3, value: 5e3, log: true, unit: "Ω" },
    { name: "VGS", label: "VGS (bias)", lo: 0.45, hi: 1.2, step: 0.005, value: 0.7, unit: "V", dec: 3 },
    { name: "LAM", label: "λ (channel-length modulation)", lo: 0, hi: 0.3, step: 0.005, value: 0.1, unit: "V⁻¹", dec: 3 }
  ];

  SpiceRun.register("a05", [
    {
      id: "ac", name: "CS stage: gain vs frequency",
      about: "An AC sweep of the resistor-loaded common-source stage driving a load capacitor C<sub>L</sub>. The flat part is the gain −g<sub>m</sub>(R<sub>D</sub> ‖ r<sub>o</sub>); the single pole sits at 1/(2π R<sub>out</sub>C<sub>L</sub>). Try doubling R<sub>D</sub>: the gain rises but the bandwidth falls, so the gain-bandwidth product g<sub>m</sub>/(2πC<sub>L</sub>) barely moves.",
      params: common.concat([{ name: "CL", label: "CL (load)", lo: 10e-15, hi: 10e-12, value: 1e-12, log: true, unit: "F" }]),
      netlist: "* A05: common-source stage, frequency response\n{PARAMS}\n" + CS_CIRCUIT + "CL  out 0 {CL}\n.ac dec 40 1k 100G\n.end\n",
      plot: function (res, p, H) {
        var f = H.sweep(res), g = H.db(H.vec(res, "v(out)")), b = bias(p);
        var a0 = g[0], f3 = H.crossing(f, g, a0 - 3, true);
        var spec = {
          xs: f, xlog: true, xr: [1e3, 1e11], xlabel: "frequency (Hz)", ylabel: "|Av| (dB)",
          traces: [{ ys: g, label: "ngspice |v(out)/v(in)|", color: col("--analog") }],
          hlines: [], vlines: [], readouts: []
        };
        var sim = "<span>ngspice: |A<sub>v</sub>| = <b>" + Math.pow(10, a0 / 20).toFixed(3) + " V/V</b> (" + a0.toFixed(2) + " dB)</span>" +
                  "<span>f<sub>−3dB</sub> = <b>" + (f3 ? si(f3, "Hz") : "beyond 100 GHz") + "</b></span>" +
                  (f3 ? "<span>GBW = <b>" + si(Math.pow(10, a0 / 20) * f3, "Hz") + "</b></span>" : "");
        spec.readouts.push(sim);
        if (!b.off && b.sat) {
          var f3h = 1 / (2 * Math.PI * b.rout * p.CL);
          spec.hlines.push({ y: 20 * Math.log10(b.av), label: "hand gm(RD‖ro)" });
          spec.vlines.push({ x: f3h, label: "hand f−3dB" });
          spec.readouts.push("<span>hand: I<sub>D</sub> = <b>" + si(b.id, "A") + "</b></span><span>g<sub>m</sub> = <b>" + si(b.gm, "S") + "</b></span><span>r<sub>o</sub> = <b>" + (isFinite(b.ro) ? si(b.ro, "Ω") : "∞") + "</b></span>" +
            "<span>|A<sub>v</sub>| = g<sub>m</sub>(R<sub>D</sub>‖r<sub>o</sub>) = <b>" + b.av.toFixed(3) + "</b></span><span>f<sub>−3dB</sub> = 1/(2πR<sub>out</sub>C<sub>L</sub>) = <b>" + si(f3h, "Hz") + "</b></span>");
        }
        var n = regionNote(b); if (n) spec.readouts.push(n);
        return spec;
      }
    },
    {
      id: "dc", name: "CS stage: DC transfer",
      about: "A DC sweep of the input from 0 to 1.8 V. Below V<sub>TH</sub> the transistor is off and V<sub>out</sub> = V<sub>DD</sub>; in saturation the curve is steep (that slope is the gain); once V<sub>out</sub> falls below the dashed line V<sub>in</sub> − V<sub>TH</sub> the transistor enters triode and the gain collapses. The dot is the bias point set by V<sub>GS</sub>: put it in the steep part, with room to swing.",
      params: common,
      netlist: "* A05: common-source stage, DC transfer curve\n{PARAMS}\n" + CS_CIRCUIT + ".dc Vin 0 1.8 2m\n.end\n",
      plot: function (res, p, H) {
        var x = H.sweep(res), y = H.vec(res, "v(out)"), d = H.deriv(x, y), b = bias(p);
        var edge = x.map(function (v) { return v > VT ? v - VT : null; });
        var vq = H.interp(x, y, p.VGS), aq = H.interp(x, d, p.VGS);
        var k = 0; d.forEach(function (v, i) { if (Math.abs(v) > Math.abs(d[k])) k = i; });
        var spec = {
          xs: x, xr: [0, 1.8], yr: [0, 1.9], xlabel: "Vin (V)", ylabel: "Vout (V)",
          traces: [{ ys: y, label: "ngspice v(out)", color: col("--analog") },
                   { ys: edge, label: "Vin − VTH: below it M1 is in triode", color: col("--ink-3"), dash: [5, 4], width: 1.4 }],
          vlines: [{ x: p.VGS, label: "bias" }], dots: [{ x: p.VGS, y: vq }],
          readouts: ["<span>ngspice at V<sub>GS</sub> = " + p.VGS.toFixed(3) + " V: V<sub>out</sub> = <b>" + (vq === null ? "–" : vq.toFixed(3) + " V") + "</b></span><span>slope dV<sub>out</sub>/dV<sub>in</sub> = <b>" + (aq === null ? "–" : aq.toFixed(3)) + "</b></span>" +
                     "<span>steepest: <b>" + d[k].toFixed(2) + "</b> at V<sub>in</sub> = " + x[k].toFixed(3) + " V</span>"]
        };
        if (!b.off && b.sat) spec.readouts.push("<span>hand: V<sub>out</sub> = V<sub>DD</sub> − I<sub>D</sub>R<sub>D</sub> = <b>" + b.vds.toFixed(3) + " V</b></span><span>A<sub>v</sub> = −g<sub>m</sub>(R<sub>D</sub>‖r<sub>o</sub>) = <b>" + (-b.av).toFixed(3) + "</b></span>");
        var n = regionNote(b); if (n) spec.readouts.push(n);
        return spec;
      }
    },
    {
      id: "gmid", name: "gm/ID vs overdrive",
      about: "One NMOS with V<sub>DS</sub> fixed, V<sub>GS</sub> swept. ngspice gives I<sub>D</sub>; g<sub>m</sub> is its slope. The square law predicts g<sub>m</sub>/I<sub>D</sub> = 2/V<sub>ov</sub> (dashed). Change W: I<sub>D</sub> and g<sub>m</sub> scale together but g<sub>m</sub>/I<sub>D</sub> does not move, which is why designers pick g<sub>m</sub>/I<sub>D</sub> first and size W afterwards. This level-1 model has no weak inversion, so g<sub>m</sub>/I<sub>D</sub> grows without limit at small V<sub>ov</sub>; a real transistor levels off near 25–30 S⁻¹.",
      params: [
        { name: "W", label: "W", lo: 1e-6, hi: 100e-6, value: 10e-6, log: true, unit: "m" },
        { name: "L", label: "L", lo: 0.3e-6, hi: 5e-6, value: 1e-6, log: true, unit: "m" },
        { name: "VDS", label: "VDS", lo: 0.3, hi: 1.8, step: 0.01, value: 0.9, unit: "V", dec: 2 },
        { name: "LAM", label: "λ", lo: 0, hi: 0.3, step: 0.005, value: 0.1, unit: "V⁻¹", dec: 3 }
      ],
      netlist: "* A05: gm/ID of one NMOS\n{PARAMS}\n.model NL NMOS(LEVEL=1 KP=200u VTO=0.5 LAMBDA={LAM})\nVds d 0 {VDS}\nVgs g 0 0.6\nM1  d g 0 0 NL W={W} L={L}\n.dc Vgs 0.5 1.5 2m\n.end\n",
      plot: function (res, p, H) {
        var vg = H.sweep(res), id = H.vec(res, "i(vds)").map(Math.abs), gm = H.deriv(vg, id);
        var vov = [], gi = [], hand = [], ids = [];
        vg.forEach(function (v, i) {
          var o = v - VT;
          if (o >= 0.03 && id[i] > 1e-12) { vov.push(o); gi.push(gm[i] / id[i]); hand.push(2 / o); ids.push(id[i]); }
        });
        var g02 = H.interp(vov, gi, 0.2), i02 = H.interp(vov, ids, 0.2);
        var ig = p.LAM > 0 ? 2 * (1 + p.LAM * p.VDS) / (p.LAM * 0.2) : Infinity;
        return {
          xs: vov, xr: [0, 1], yr: [0, 40], xlabel: "Vov = VGS − VTH (V)", ylabel: "gm/ID (1/V)",
          traces: [{ ys: hand, label: "hand 2/Vov", color: col("--ink-3"), dash: [5, 4], width: 1.6 },
                   { ys: gi, label: "ngspice gm/ID", color: col("--analog") }],
          vlines: [{ x: 0.2, label: "Vov = 0.2 V" }], dots: [{ x: 0.2, y: g02 }],
          readouts: ["<span>ngspice at V<sub>ov</sub> = 0.2 V: g<sub>m</sub>/I<sub>D</sub> = <b>" + (g02 === null ? "–" : g02.toFixed(2) + " V⁻¹") + "</b></span><span>I<sub>D</sub> = <b>" + (i02 === null ? "–" : si(i02, "A")) + "</b></span><span>g<sub>m</sub> = <b>" + (g02 === null ? "–" : si(g02 * i02, "S")) + "</b></span>",
                     "<span>hand: g<sub>m</sub>/I<sub>D</sub> = 2/V<sub>ov</sub> = <b>10.00 V⁻¹</b></span><span>intrinsic gain g<sub>m</sub>r<sub>o</sub> = 2(1 + λV<sub>DS</sub>)/(λV<sub>ov</sub>) = <b>" + (isFinite(ig) ? ig.toFixed(1) : "∞") + "</b></span>"]
        };
      }
    }
  ]);
})();
