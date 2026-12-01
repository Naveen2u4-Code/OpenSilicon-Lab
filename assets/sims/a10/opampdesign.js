/* A10 · Op-amp design.
   View 1, two-stage design to spec: from GBW, CL, phase margin and slew rate, size the two-stage Miller op-amp
   with the square-law models of the lab (KPn = 200 µA/V², KPp = 80 µA/V², VTH = 0.5 V, λ = 0.1 V⁻¹, L = 1 µm),
   then plot the open-loop Bode response of the result (two poles and the Miller zero).
   View 2, output stages: class A source follower, class B and class AB push-pull into a resistive load,
   solved point by point with the square law; transfer curve, sine output, efficiency and distortion. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;
  var KPN = 200e-6, KPP = 80e-6, VT = 0.5, LAM = 0.1, VDD = 1.8, VOVN = 0.15;

  function fmtWL(x) { return x >= 10 ? x.toFixed(0) : x >= 1 ? x.toFixed(1) : x.toFixed(2); }
  function deg(x) { return x * 180 / Math.PI; }

  /* ------------------------------------------------------------------ two-stage design */
  function design(root) {
    var s = { gbw: 20e6, cl: 2e-12, pm: 65, sr: 20e6, ratio: 0.5, vov6: 0.35, rz: "cancel" };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var out = el("div");

    function size() {
      var d = {};
      d.cc = s.ratio * s.cl;
      d.i5 = s.sr * d.cc;
      d.gm1 = 2 * Math.PI * s.gbw * d.cc;
      d.vov1 = d.i5 / d.gm1;                 // = SR / (2 pi GBW), independent of Cc
      d.wl1 = d.gm1 / (KPN * d.vov1);
      // non-dominant pole placed for the target phase margin, with the RHP zero cancelled
      d.p2 = s.gbw * Math.tan(s.pm * Math.PI / 180);
      d.gm6 = 2 * Math.PI * d.p2 * s.cl;
      d.i6 = d.gm6 * s.vov6 / 2;
      d.wl6 = 2 * d.i6 / (KPP * s.vov6 * s.vov6);
      d.wl4 = d.wl6 * (d.i5 / 2) / d.i6;     // same overdrive as M6: no systematic offset
      d.wl5 = 2 * d.i5 / (KPN * VOVN * VOVN);
      d.wl7 = d.wl5 * d.i6 / d.i5;
      d.a1 = 1 / (LAM * d.vov1); d.a2 = 1 / (LAM * s.vov6); d.a0 = d.a1 * d.a2;
      d.rz = s.rz === "none" ? 0 : s.rz === "cancel" ? 1 / d.gm6 : 2 / d.gm6;
      var k = 1 / d.gm6 - d.rz;                // zero at 1/(Cc (1/gm6 - Rz)): RHP if k > 0
      d.fz = Math.abs(k) < 1e-12 ? Infinity : 1 / (2 * Math.PI * d.cc * k);
      d.f1 = s.gbw / d.a0;
      d.f2 = d.gm6 / (2 * Math.PI * s.cl);
      d.srm = (d.i6 - d.i5) / s.cl;             // falling edge: M7 must sink Cc's current as well
      d.power = VDD * (2 * d.i5 + d.i6);        // bias branch + tail + second stage
      d.icmMin = VOVN + VT + d.vov1; d.icmMax = VDD - s.vov6;   // M3 stays saturated: Vin < VDD - VSG3 + VTH
      d.swing = [VOVN, VDD - s.vov6];
      return d;
    }
    function H(d, f) {
      var re = 1, im = 0;
      function mul(a, b) { var r = re * a - im * b; im = re * b + im * a; re = r; }
      function div(a, b) { var m = a * a + b * b; mul(a / m, -b / m); }
      if (isFinite(d.fz)) mul(1, -f / d.fz);   // (1 - s/wz), wz signed
      div(1, f / d.f1); div(1, f / d.f2);
      return { db: 20 * Math.log10(d.a0 * Math.hypot(re, im)), ph: deg(Math.atan2(im, re)) };
    }
    function unwrap(arr) { for (var i = 1; i < arr.length; i++) { while (arr[i] - arr[i - 1] > 180) arr[i] -= 360; while (arr[i] - arr[i - 1] < -180) arr[i] += 360; } return arr; }

    function render() {
      var d = size();
      var fs = P.logspace(1, 1e10, 600), hs = fs.map(function (f) { return H(d, f); });
      var ph = unwrap(hs.map(function (h) { return h.ph; }));
      var fu = null, pm = null;
      for (var i = 1; i < fs.length; i++) if (hs[i - 1].db > 0 && hs[i].db <= 0) {
        var t = hs[i - 1].db / (hs[i - 1].db - hs[i].db);
        fu = Math.pow(10, Math.log10(fs[i - 1]) + t * (Math.log10(fs[i]) - Math.log10(fs[i - 1])));
        pm = 180 + ph[i - 1] + t * (ph[i] - ph[i - 1]); break;
      }
      var g = P.setup(cv), c = g.c, L = 60, w = g.W - L - 16;
      var top = Math.ceil((20 * Math.log10(d.a0) + 10) / 20) * 20;
      var fm = P.frame(c, { x: L, y: 10, w: w, h: 135 }, { xr: [1, 1e10], yr: [-60, top], xlog: true, ylabel: "|A| dB", noxlabels: true });
      P.hline(c, fm, 0, P.css("--ink-3"));
      P.trace(c, fm, fs, hs.map(function (h) { return h.db; }), P.css("--analog"), 2.4);
      var fp = P.frame(c, { x: L, y: 155, w: w, h: 115 }, { xr: [1, 1e10], yr: [-270, 0], xlog: true, ylabel: "∠A °", xlabel: "frequency (Hz)", yticks: [-270, -180, -90, 0] });
      P.hline(c, fp, -180, "#d64545");
      P.trace(c, fp, fs, ph, P.css("--digital"), 2.4);
      if (fu) { P.vline(c, fm, fu, P.css("--ok")); P.vline(c, fp, fu, P.css("--ok")); P.dot(c, fp, fu, pm - 180, P.css("--ok")); }

      var warn = [];
      if (d.vov1 < 0.07) warn.push("V<sub>ov1</sub> = SR/(2π·GBW) is below 70 mV: the input pair is near weak inversion, where g<sub>m</sub>/I<sub>D</sub> stops rising and the square law overestimates g<sub>m1</sub>. Raise the slew-rate spec (more current) or accept a lower GBW.");
      if (d.vov1 > 0.4) warn.push("V<sub>ov1</sub> above 0.4 V: the input pair wastes headroom and its gain 1/(λV<sub>ov1</sub>) is low. A smaller SR spec or larger GBW brings it down.");
      if (d.srm < s.sr) warn.push("Falling slew rate (I<sub>6</sub> − I<sub>5</sub>)/C<sub>L</sub> = " + P.si(d.srm / 1e6, "V/µs") + " is below the spec: M<sub>7</sub> cannot sink C<sub>L</sub>'s current and C<sub>c</sub>'s. Lower V<sub>ov6</sub> or the C<sub>c</sub>/C<sub>L</sub> ratio raises I<sub>6</sub>.");
      if (d.icmMin > d.icmMax) warn.push("No valid input common-mode range: the overdrives do not fit in 1.8 V.");
      if (pm !== null && pm < s.pm - 1) warn.push("Phase margin below target: the Miller zero sits in the right half-plane and removes phase. Choose R<sub>z</sub> = 1/g<sub>m6</sub> or larger.");

      var row = function (a, b, c2) { return "<tr><td>" + a + "</td><td>" + b + "</td><td>" + c2 + "</td></tr>"; };
      out.innerHTML =
        "<div class='readout'><span>A<sub>0</sub> = <b>" + (20 * Math.log10(d.a0)).toFixed(1) + " dB</b></span><span>f<sub>u</sub> = <b>" + P.si(fu, "Hz") + "</b></span>" +
        "<span>PM = <b style='color:" + (pm >= s.pm - 1 ? "var(--ok)" : pm > 45 ? "var(--warn)" : "#c03535") + "'>" + (pm !== null ? pm.toFixed(1) + "°" : "–") + "</b></span>" +
        "<span>SR = <b>" + P.si(Math.min(s.sr, d.srm) / 1e6, "V/µs") + "</b></span><span>power <b>" + P.si(d.power, "W") + "</b></span></div>" +
        "<div class='table-scroll'><table><tr><th>Step</th><th>Rule</th><th>Result</th></tr>" +
        row("1. C<sub>c</sub>", "C<sub>c</sub> = ratio · C<sub>L</sub>", P.si(d.cc, "F")) +
        row("2. Tail current", "I<sub>5</sub> = SR · C<sub>c</sub>", P.si(d.i5, "A")) +
        row("3. Input pair", "g<sub>m1</sub> = 2π·GBW·C<sub>c</sub>, V<sub>ov1</sub> = I<sub>5</sub>/g<sub>m1</sub>", P.si(d.gm1, "S") + ", " + P.si(d.vov1, "V") + ", W/L<sub>1,2</sub> = " + fmtWL(d.wl1)) +
        row("4. Second pole", "f<sub>p2</sub> = GBW · tan(PM)", P.si(d.p2, "Hz")) +
        row("5. Second stage", "g<sub>m6</sub> = 2π f<sub>p2</sub> C<sub>L</sub>, I<sub>6</sub> = g<sub>m6</sub>V<sub>ov6</sub>/2", P.si(d.gm6, "S") + ", " + P.si(d.i6, "A") + ", W/L<sub>6</sub> = " + fmtWL(d.wl6)) +
        row("6. Mirror load", "W/L<sub>3,4</sub> = W/L<sub>6</sub> · (I<sub>5</sub>/2)/I<sub>6</sub>", fmtWL(d.wl4)) +
        row("7. Current sinks", "V<sub>ov</sub> = 150 mV: W/L<sub>5</sub>, W/L<sub>7</sub>", fmtWL(d.wl5) + ", " + fmtWL(d.wl7)) +
        row("8. Nulling resistor", s.rz === "none" ? "none: RHP zero at g<sub>m6</sub>/C<sub>c</sub>" : s.rz === "cancel" ? "R<sub>z</sub> = 1/g<sub>m6</sub>" : "R<sub>z</sub> = 2/g<sub>m6</sub>: LHP zero", s.rz === "none" ? "f<sub>z</sub> = " + P.si(d.fz, "Hz") : P.si(d.rz, "Ω")) +
        row("Check", "A<sub>0</sub> = 1/(λV<sub>ov1</sub>) · 1/(λV<sub>ov6</sub>)", d.a1.toFixed(0) + " × " + d.a2.toFixed(0)) +
        row("Check", "input CM range, output swing", P.si(d.icmMin, "V") + " to " + P.si(d.icmMax, "V") + "; " + P.si(d.swing[0], "V") + " to " + P.si(d.swing[1], "V")) +
        "</table></div>" +
        (warn.length ? "<p class='simnote'>" + warn.map(function (x) { return "⚠ " + x; }).join("<br>") + "</p>" :
          "<p class='simnote'>A consistent design. Note step 3: once SR and GBW are fixed, the input pair's overdrive is SR/(2π·GBW) whatever C<sub>c</sub> you pick. C<sub>c</sub> only scales all the currents (and the power) up or down.</p>");
    }

    var ctl = el("div", { class: "controls" }, [
      P.logSlider("GBW", 1e6, 200e6, s.gbw, function (v) { return P.si(v, "Hz"); }, function (v) { s.gbw = v; render(); }),
      P.logSlider("CL", 0.2e-12, 50e-12, s.cl, function (v) { return P.si(v, "F"); }, function (v) { s.cl = v; render(); }),
      UI.slider("PM target (°)", 45, 80, 1, s.pm, function (v) { return v + "°"; }, function (v) { s.pm = v; render(); }),
      P.logSlider("slew rate", 1e6, 500e6, s.sr, function (v) { return P.si(v / 1e6, "V/µs"); }, function (v) { s.sr = v; render(); }),
      UI.slider("Cc / CL", 0.1, 1, 0.05, s.ratio, function (v) { return v.toFixed(2); }, function (v) { s.ratio = v; render(); }),
      UI.slider("Vov6 (V)", 0.1, 0.6, 0.01, s.vov6, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vov6 = v; render(); })
    ]);
    var rz = UI.seg([["none", "Rz = 0"], ["cancel", "Rz = 1/gm6"], ["lhp", "Rz = 2/gm6"]], s.rz, function (v) { s.rz = v; render(); });
    root.appendChild(el("div", { class: "chips" }, [rz]));
    root.appendChild(cv);
    root.appendChild(ctl);
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
    return render;
  }

  /* ------------------------------------------------------------------ output stages */
  function stages(root) {
    var VS = 1.5, K = 100e-3;  // ±1.5 V supplies; both devices K = KP·W/L = 100 mA/V² (large output devices)
    var s = { cls: "ab", vb: 1.2, rl: 500, amp: 1.0, i1: 2e-3 };
    var cvT = el("canvas", { class: "plotcanvas", style: "height:240px" });
    var cvW = el("canvas", { class: "plotcanvas", style: "height:200px" });
    var out = el("div");
    function sq(v) { return v > VT ? 0.5 * K * (v - VT) * (v - VT) : 0; }

    function solve(vin) {
      var vb = s.cls === "b" ? 0 : s.vb;
      // class A: the gate is level-shifted by the idle VGS so that the output rests at 0 V
      var vga = vin + VT + Math.sqrt(2 * s.i1 / K);
      function f(vo) {
        if (s.cls === "a") return sq(vga - vo) - s.i1 - vo / s.rl;
        return sq(vin + vb / 2 - vo) - sq(vo - (vin - vb / 2)) - vo / s.rl;
      }
      var lo = -VS, hi = VS;
      if (f(hi) > 0) return { vo: hi }; if (f(lo) < 0) return { vo: lo };
      for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
      var vo = (lo + hi) / 2;
      var inn = s.cls === "a" ? sq(vga - vo) : sq(vin + vb / 2 - vo);
      var ip = s.cls === "a" ? s.i1 : sq(vo - (vin - vb / 2));
      return { vo: vo, in: inn, ip: ip };
    }

    function render() {
      var xs = P.linspace(-VS, VS, 301), ys = xs.map(function (v) { return solve(v).vo; });
      var g = P.setup(cvT), c = g.c, L = 60, w = g.W - L - 16;
      var fr = P.frame(c, { x: L, y: 10, w: w, h: 190 }, { xr: [-VS, VS], yr: [-VS, VS], xlabel: "Vin (V)", ylabel: "Vout (V)" });
      P.trace(c, fr, [-VS, VS], [-VS, VS], P.css("--ink-3"), 1, [4, 4]);
      P.trace(c, fr, xs, ys, P.css("--analog"), 2.4);

      // sine drive: one period, 256 points
      var N = 256, ts = [], vi = [], vo = [], pl = 0, psup = 0;
      for (var n = 0; n < N; n++) {
        var v = s.amp * Math.sin(2 * Math.PI * n / N), r = solve(v);
        ts.push(n / N); vi.push(v); vo.push(r.vo);
        pl += r.vo * r.vo / s.rl / N;
        psup += VS * (r.in + r.ip) / N;   // NMOS draws from +VS, PMOS (or the sink) returns to −VS
      }
      var a1 = 0, b1 = 0, hp = 0;
      for (var h = 1; h <= 9; h++) {
        var re = 0, im = 0;
        for (n = 0; n < N; n++) { re += vo[n] * Math.cos(2 * Math.PI * h * n / N); im += vo[n] * Math.sin(2 * Math.PI * h * n / N); }
        var mag = 2 * Math.hypot(re, im) / N;
        if (h === 1) a1 = mag; else hp += mag * mag;
      }
      var thd = a1 > 1e-4 ? 100 * Math.sqrt(hp) / a1 : null;
      var gw = P.setup(cvW), cw = gw.c, ww = gw.W - L - 16;
      var fw = P.frame(cw, { x: L, y: 10, w: ww, h: 150 }, { xr: [0, 1], yr: [-VS, VS], xlabel: "time (one period)", ylabel: "V", nx: 4 });
      P.trace(cw, fw, ts, vi, P.css("--ink-3"), 1.4, [4, 4]);
      P.trace(cw, fw, ts, vo, P.css("--analog"), 2.4);

      var q = solve(0), iq = s.cls === "a" ? s.i1 : q.in;
      var dz = 0;
      if (s.cls === "b") { for (var i = 150; i < 301; i++) if (Math.abs(ys[i]) > 1e-3) { dz = xs[i]; break; } }
      var g0 = (solve(0.01).vo - solve(-0.01).vo) / 0.02;
      out.innerHTML = "<div class='readout'><span>quiescent current <b>" + P.si(iq, "A") + "</b></span><span>small-signal gain at 0 V <b>" + g0.toFixed(3) + "</b></span>" +
        (s.cls === "b" ? "<span>dead zone <b>±" + P.si(dz, "V") + "</b></span>" : "") +
        "<span>THD <b>" + (thd === null ? "no output" : thd.toFixed(2) + " %") + "</b></span><span>efficiency P<sub>L</sub>/P<sub>supply</sub> <b>" + (psup > 0 ? (100 * pl / psup).toFixed(1) + " %" : "–") + "</b></span></div>" +
        "<p class='simnote'>" + (s.cls === "a" ? "Class A: M<sub>1</sub> always conducts and the sink always draws I<sub>1</sub>, signal or not, so the stage burns power at idle and its efficiency cannot exceed 25 %. Raise the amplitude with a small I<sub>1</sub>: once the load needs more than I<sub>1</sub> on the negative half-cycle, M<sub>1</sub> cuts off and the bottom of the sine is clipped." :
          s.cls === "b" ? "Class B: no idle current, high efficiency, but for |V<sub>in</sub>| &lt; V<sub>TH</sub> neither transistor conducts. The flat step at the zero crossings is <b>crossover distortion</b>. It is worst for small signals: lower the amplitude and watch the THD rise; below V<sub>TH</sub> the output vanishes altogether." :
          "Class AB: the bias V<sub>B</sub> holds both gates about V<sub>TH</sub> from their sources, so a small quiescent current flows and one device takes over as the other turns off. Distortion drops sharply while efficiency stays close to class B. Raise V<sub>B</sub> and watch the idle current grow.") + "</p>";
    }

    var sl = {
      vb: UI.slider("VB (V), class AB", 0, 1.4, 0.01, s.vb, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vb = v; render(); }),
      i1: P.logSlider("I1, class A", 0.1e-3, 6e-3, s.i1, function (v) { return P.si(v, "A"); }, function (v) { s.i1 = v; render(); })
    };
    var ctl = el("div", { class: "controls" }, [
      UI.slider("amplitude (V)", 0.05, 1.4, 0.01, s.amp, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.amp = v; render(); }),
      P.logSlider("RL", 50, 10e3, s.rl, function (v) { return P.si(v, "Ω"); }, function (v) { s.rl = v; render(); }),
      sl.vb, sl.i1
    ]);
    var seg = UI.seg([["a", "Class A"], ["b", "Class B"], ["ab", "Class AB"]], s.cls, function (v) { s.cls = v; render(); });
    root.appendChild(el("div", { class: "chips" }, [seg]));
    root.appendChild(cvT);
    root.appendChild(cvW);
    root.appendChild(ctl);
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
    return render;
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="opampdesign"]').forEach(design);
    document.querySelectorAll('[data-sim="outstage"]').forEach(stages);
  });
})();
