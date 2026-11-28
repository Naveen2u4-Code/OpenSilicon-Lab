/* D02 · Dynamic, short-circuit and leakage power of a whole chip, with VDD scaling plots. */
(function () {
  "use strict";
  var el = UI.el, css = Wave.css;
  var NSUB = 1.5, I0 = 5.9e-6, ETA = 0.05, SC = 0.10, ALPHA_LAW = 1.3;

  function vT(tc) { return 8.617e-5 * (tc + 273.15); }
  function ioff(s, vdd) { // per gate
    var vt = s.vt - 0.001 * (s.temp - 25), th = NSUB * vT(s.temp);
    return I0 * Math.exp(-vt / th) * Math.exp(ETA * (vdd - 1.8) / th) * Math.pow((s.temp + 273.15) / 298.15, 2);
  }
  function fAt(s, v) {
    // f ∝ I_on / (C·V). I_on uses an alpha-power law with a smooth (EKV-style) overdrive,
    // so it stays valid below threshold, where it becomes exponential. Normalised to the chosen point.
    var th = NSUB * vT(s.temp);
    function g(x) { var ov = 2 * th * Math.log(1 + Math.exp((x - s.vt) / (2 * th))); return Math.pow(ov, ALPHA_LAW) / x; }
    return s.f * g(v) / g(s.vdd);
  }
  function power(s, vdd, f) {
    var dyn = s.alpha * s.N * s.C * 1e-15 * vdd * vdd * f;
    return { dyn: dyn, sc: SC * dyn, leak: s.N * ioff(s, vdd) * vdd };
  }
  function fmtP(w) {
    var a = Math.abs(w);
    return a >= 1 ? w.toFixed(2) + " W" : a >= 1e-3 ? (w * 1e3).toFixed(2) + " mW" : a >= 1e-6 ? (w * 1e6).toFixed(2) + " µW" : (w * 1e9).toFixed(2) + " nW";
  }
  function fmtE(j) {
    var a = Math.abs(j);
    return a >= 1e-9 ? (j * 1e9).toFixed(2) + " nJ" : a >= 1e-12 ? (j * 1e12).toFixed(2) + " pJ" : (j * 1e15).toFixed(2) + " fJ";
  }
  function logSlider(label, lo, hi, val, fmt, cb) {
    var l = UI.slider(label, Math.log10(lo), Math.log10(hi), 0.01, Math.log10(val), function (x) { return fmt(Math.pow(10, x)); }, function (x) { cb(Math.pow(10, x)); });
    return l;
  }

  function init(root) {
    var s = { vdd: 1.8, f: 100e6, alpha: 0.1, N: 1e6, C: 5, vt: 0.45, temp: 25 };
    var bar = el("div", { class: "pbar" });
    var read = el("div", { class: "readout" });
    var c1 = el("canvas", { class: "plotcanvas", style: "height:230px" });
    var c2 = el("canvas", { class: "plotcanvas", style: "height:230px" });

    function plot(cv, title, ylab, fn, mark, fmt, log) {
      var dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      var c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      c.font = "11px " + css("--mono");
      var L = 62, R = 10, T = 26, B = 30, pw = W - L - R, ph = H - T - B, v0 = 0.15, v1 = 1.95;
      var series = fn.map(function (f) { var pts = []; for (var v = v0; v <= v1 + 1e-9; v += 0.01) pts.push([v, f(v)]); return pts; });
      var all = []; series.forEach(function (sr) { sr.forEach(function (q) { if (q[1] > 0 && isFinite(q[1])) all.push(q[1]); }); });
      var ymin = Math.min.apply(null, all), ymax = Math.max.apply(null, all);
      if (log) { ymin = Math.pow(10, Math.floor(Math.log10(ymin))); ymax = Math.pow(10, Math.ceil(Math.log10(ymax))); } else { ymin = 0; ymax *= 1.1; }
      var X = function (v) { return L + (v - v0) / (v1 - v0) * pw; };
      var Y = log ? function (y) { return T + ph - (Math.log10(y) - Math.log10(ymin)) / (Math.log10(ymax) - Math.log10(ymin)) * ph; }
                  : function (y) { return T + ph - (y - ymin) / (ymax - ymin) * ph; };
      c.strokeStyle = css("--line"); c.fillStyle = css("--ink-2");
      for (var v = Math.ceil(v0 * 5) / 5; v <= v1; v += 0.2) { c.beginPath(); c.moveTo(X(v), T); c.lineTo(X(v), T + ph); c.stroke(); c.textAlign = "center"; c.fillText(v.toFixed(1), X(v), T + ph + 13); }
      c.fillText("VDD (V)", L + pw / 2, H - 3);
      if (log) for (var e = Math.log10(ymin); e <= Math.log10(ymax); e++) { var yy = Y(Math.pow(10, e)); c.beginPath(); c.moveTo(L, yy); c.lineTo(L + pw, yy); c.stroke(); c.textAlign = "right"; c.fillText(fmt(Math.pow(10, e)), L - 4, yy + 4); }
      else for (var j = 0; j <= 4; j++) { var yv = ymax * j / 4; c.textAlign = "right"; c.fillText(fmt(yv), L - 4, Y(yv) + 4); }
      c.textAlign = "left"; c.fillStyle = css("--ink"); c.font = "600 12px " + css("--sans"); c.fillText(title, L, 14); c.font = "11px " + css("--mono");
      var cols = [css("--digital"), css("--analog"), css("--ok")];
      series.slice().reverse().forEach(function (sr, kr) { // first series drawn last (on top)
        var k = series.length - 1 - kr;
        c.strokeStyle = cols[k]; c.lineWidth = k === 0 ? 2.8 : 2; if (k === 1) c.setLineDash([5, 4]);
        c.beginPath(); var started = false;
        sr.forEach(function (q) { if (!(q[1] > 0) || !isFinite(q[1])) return; if (started) c.lineTo(X(q[0]), Y(q[1])); else { c.moveTo(X(q[0]), Y(q[1])); started = true; } });
        c.stroke(); c.setLineDash([]); c.lineWidth = 1;
      });
      if (mark) { c.fillStyle = css("--warn"); c.beginPath(); c.arc(X(mark[0]), Y(mark[1]), 5, 0, 2 * Math.PI); c.fill(); }
      return { X: X, Y: Y, c: c };
    }

    function render() {
      var P = power(s, s.vdd, s.f), tot = P.dyn + P.sc + P.leak;
      var parts = [["Dynamic αCV²f", P.dyn, "var(--digital)"], ["Short-circuit", P.sc, "var(--analog)"], ["Leakage", P.leak, "var(--ok)"]];
      bar.innerHTML = parts.map(function (q) {
        var pc = 100 * q[1] / tot;
        return "<span style='width:" + Math.max(pc, 0.5) + "%;background:" + q[2] + "' title='" + q[0] + "'></span>";
      }).join("");
      read.innerHTML = parts.map(function (q) {
        return "<span><i class='sw' style='background:" + q[2] + "'></i> " + q[0] + " <b>" + fmtP(q[1]) + "</b> (" + (100 * q[1] / tot).toFixed(1) + "%)</span>";
      }).join("") + "<span>Total <b>" + fmtP(tot) + "</b></span><span>Energy per clock <b>" + fmtE(tot / s.f) + "</b></span>" +
        "<span>Leakage per gate <b>" + (ioff(s, s.vdd) * 1e12).toFixed(1) + " pA</b></span>";

      plot(c1, "Power vs VDD", "", [
        function (v) { var q = power(s, v, fAt(s, v)); return q.dyn + q.sc + q.leak; },
        function (v) { var q = power(s, v, s.f); return q.dyn + q.sc + q.leak; }
      ], [s.vdd, tot], fmtP, true);
      // energy per operation with frequency scaled to the voltage: shows the minimum-energy point
      var ef = function (v) { var f = fAt(s, v); if (f <= 0) return NaN; var q = power(s, v, f); return (q.dyn + q.sc + q.leak) / f; };
      var best = null;
      for (var v = 0.15; v <= 1.95; v += 0.005) { var e = ef(v); if (isFinite(e) && (!best || e < best[1])) best = [v, e]; }
      if (best && (best[0] < 0.16 || best[0] > 1.94)) best = null; // minimum at the edge of the range: no interior optimum
      var pl = plot(c2, "Energy per operation vs VDD (f scaled with VDD)", "", [
        ef,
        function (v) { var f = fAt(s, v); return f > 0 ? power(s, v, f).leak / f : NaN; },
        function (v) { var f = fAt(s, v); if (f <= 0) return NaN; var q = power(s, v, f); return (q.dyn + q.sc) / f; }
      ], best, fmtE, true);
      if (best) { pl.c.fillStyle = css("--warn"); pl.c.textAlign = "left"; pl.c.fillText("minimum energy ≈ " + best[0].toFixed(2) + " V", pl.X(best[0]) + 8, pl.Y(best[1]) - 8); }
    }

    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("VDD", 0.6, 1.95, 0.01, s.vdd, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vdd = v; render(); }),
      logSlider("Clock frequency f", 1e6, 2e9, s.f, function (v) { return v >= 1e9 ? (v / 1e9).toFixed(2) + " GHz" : (v / 1e6).toFixed(0) + " MHz"; }, function (v) { s.f = v; render(); }),
      UI.slider("Activity factor α", 0.01, 0.5, 0.01, s.alpha, function (v) { return v.toFixed(2); }, function (v) { s.alpha = v; render(); }),
      logSlider("Number of gates", 1e3, 1e8, s.N, function (v) { return v >= 1e6 ? (v / 1e6).toFixed(1) + " M" : (v / 1e3).toFixed(0) + " k"; }, function (v) { s.N = v; render(); }),
      UI.slider("Switched C per gate", 1, 20, 0.5, s.C, function (v) { return v.toFixed(1) + " fF"; }, function (v) { s.C = v; render(); }),
      UI.slider("Threshold Vt", 0.2, 0.6, 0.01, s.vt, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vt = v; render(); }),
      UI.slider("Temperature", -40, 125, 1, s.temp, function (v) { return v + " °C"; }, function (v) { s.temp = v; render(); })
    ]));
    root.appendChild(bar);
    root.appendChild(read);
    root.appendChild(el("div", { class: "twocol" }, [c1, c2]));
    root.appendChild(el("p", { class: "simnote", html: "Left: solid = frequency scaled down with V<sub>DD</sub> (DVFS), dashed = same frequency. Right: blue = total energy per operation, orange dashed = leakage energy, green = switching energy. At low V<sub>DD</sub> the clock slows exponentially, so leakage integrated over the long cycle grows. At 25 °C with these defaults, switching energy still wins all the way down. Raise the temperature to 85 °C and lower α to 0.02 (a mostly idle chip) and a <b>minimum-energy point</b> appears near 0.47 V: going lower costs energy instead of saving it. Lower V<sub>t</sub> pushes it higher." }));
    window.addEventListener("resize", render);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="power"]').forEach(init);
  });
})();
