/* D02 · CMOS inverter: schematic with live transistor regions + VTC with regions A–E. */
(function () {
  "use strict";
  var el = UI.el, css = Wave.css;
  var RCOL = { cutoff: "var(--ink-3)", linear: "var(--ok)", saturation: "var(--analog)" };

  function solve(vin, p) {
    var lo = 0, hi = p.vdd;
    for (var i = 0; i < 50; i++) {
      var mid = (lo + hi) / 2;
      if (MOS.invCurrent(vin, mid, p.vdd, p.n, p.p) > 0) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function init(root) {
    var s = { vdd: 1.8, ratio: 2, vin: 0.85 };
    var sch = el("div", { class: "invsch" });
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var read = el("div", { class: "readout" });

    function params() {
      return { vdd: s.vdd, n: MOS.device("n", 1, 0.15), p: MOS.device("p", s.ratio, 0.15) };
    }

    function analyse(p) {
      var N = 361, pts = [];
      for (var j = 0; j < N; j++) { var vi = p.vdd * j / (N - 1); pts.push({ vin: vi, vout: solve(vi, p) }); }
      var vm = null, gmax = 0, vil = null, vih = null;
      for (var i = 1; i < N; i++) {
        var a = pts[i - 1], b = pts[i], g = (b.vout - a.vout) / (b.vin - a.vin);
        if (vm === null && a.vout >= a.vin && b.vout < b.vin) vm = a.vin + (a.vout - a.vin) / ((a.vout - a.vin) - (b.vout - b.vin)) * (b.vin - a.vin);
        if (-g > gmax) gmax = -g;
        if (vil === null && g <= -1) vil = a.vin;
        if (g <= -1) vih = b.vin;
      }
      return { pts: pts, vm: vm, gain: gmax, vil: vil, vih: vih, voh: pts[0].vout, vol: pts[N - 1].vout };
    }

    function regions(vin, vout, p) {
      return {
        n: MOS.region(vin, vout, p.n.vt),
        p: MOS.region(p.vdd - vin, p.vdd - vout, p.p.vt)
      };
    }

    function render() {
      var p = params(), r = analyse(p), vout = solve(s.vin, p), rg = regions(s.vin, vout, p);
      var id = MOS.ids(s.vin, vout, p.n);
      // schematic
      var hi = "var(--ok)", lo = "var(--ink-3)";
      function lvl(v) { return v > p.vdd / 2 ? hi : lo; }
      sch.innerHTML =
        '<svg viewBox="0 0 260 300" width="260" height="300">' +
        '<text x="130" y="16" text-anchor="middle" font-size="12" fill="var(--ink-2)" font-family="monospace">VDD = ' + p.vdd.toFixed(2) + ' V</text>' +
        '<line x1="90" y1="24" x2="170" y2="24" stroke="var(--ink)" stroke-width="3"/>' +
        '<line x1="150" y1="24" x2="150" y2="62" stroke="var(--ink)" stroke-width="2"/>' +
        mos(150, 62, true, rg.p, "PMOS " + s.ratio.toFixed(1) + "/0.15") +
        '<line x1="150" y1="118" x2="150" y2="182" stroke="' + lvl(vout) + '" stroke-width="3"/>' +
        '<line x1="150" y1="150" x2="230" y2="150" stroke="' + lvl(vout) + '" stroke-width="3"/>' +
        '<circle cx="150" cy="150" r="4" fill="' + lvl(vout) + '"/>' +
        '<text x="234" y="140" font-size="12" fill="var(--ink)" font-family="monospace" text-anchor="end">Vout</text>' +
        '<text x="234" y="168" font-size="13" fill="var(--ink)" font-family="monospace" font-weight="bold" text-anchor="end">' + vout.toFixed(2) + ' V</text>' +
        mos(150, 182, false, rg.n, "NMOS 1.0/0.15") +
        '<line x1="150" y1="238" x2="150" y2="272" stroke="var(--ink)" stroke-width="2"/>' +
        '<line x1="120" y1="272" x2="180" y2="272" stroke="var(--ink)" stroke-width="3"/><line x1="132" y1="279" x2="168" y2="279" stroke="var(--ink)" stroke-width="2"/><line x1="143" y1="286" x2="157" y2="286" stroke="var(--ink)" stroke-width="2"/>' +
        '<line x1="20" y1="150" x2="90" y2="150" stroke="' + lvl(s.vin) + '" stroke-width="3"/>' +
        '<line x1="90" y1="90" x2="90" y2="210" stroke="' + lvl(s.vin) + '" stroke-width="3"/>' +
        '<line x1="90" y1="90" x2="118" y2="90" stroke="' + lvl(s.vin) + '" stroke-width="2"/><line x1="90" y1="210" x2="124" y2="210" stroke="' + lvl(s.vin) + '" stroke-width="2"/>' +
        '<text x="20" y="140" font-size="12" fill="var(--ink)" font-family="monospace">Vin</text>' +
        '<text x="20" y="168" font-size="13" fill="var(--ink)" font-family="monospace" font-weight="bold">' + s.vin.toFixed(2) + ' V</text>' +
        "</svg>" +
        "<div class='simnote' style='margin:0'>Current through both: <b>" + (id * 1e6).toFixed(1) + " µA</b>" + (id > 5e-6 ? " (short-circuit current: both transistors on)" : "") + "</div>";

      // VTC
      var g = cv.getContext("2d"), dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      g.font = "12px " + css("--mono");
      var L = 44, R = 12, T = 22, B = 32, pw = W - L - R, ph = H - T - B;
      var X = function (v) { return L + v / p.vdd * pw; }, Y = function (v) { return T + ph - v / p.vdd * ph; };
      // regions bands
      var bands = [], prev = null;
      r.pts.forEach(function (q) {
        var rr = regions(q.vin, q.vout, p);
        var key = rr.n === "cutoff" ? "A" : rr.p === "cutoff" ? "E" : rr.n === "saturation" && rr.p === "linear" ? "B" : rr.n === "linear" && rr.p === "saturation" ? "D" : rr.n === "saturation" && rr.p === "saturation" ? "C" : "?";
        if (!prev || prev.k !== key) { prev = { k: key, a: q.vin, b: q.vin }; bands.push(prev); } else prev.b = q.vin;
      });
      var shade = { A: 0.0, B: 0.06, C: 0.16, D: 0.06, E: 0.0 };
      bands.forEach(function (b) {
        g.fillStyle = css("--digital"); g.globalAlpha = shade[b.k] || 0.03;
        g.fillRect(X(b.a), T, Math.max(1, X(b.b) - X(b.a)), ph); g.globalAlpha = 1;
        if (X(b.b) - X(b.a) > 12) { g.fillStyle = css("--ink-2"); g.textAlign = "center"; g.fillText(b.k, (X(b.a) + X(b.b)) / 2, T - 8); }
      });
      g.strokeStyle = css("--line"); g.fillStyle = css("--ink-2");
      for (var t = 0; t <= p.vdd + 1e-9; t += 0.3) {
        g.beginPath(); g.moveTo(X(t), T); g.lineTo(X(t), T + ph); g.stroke();
        g.textAlign = "center"; g.fillText(t.toFixed(1), X(t), T + ph + 14);
        g.textAlign = "right"; g.fillText(t.toFixed(1), L - 6, Y(t) + 4);
      }
      g.textAlign = "center"; g.fillText("Vin (V)", L + pw / 2, H - 4);
      g.setLineDash([4, 4]); g.strokeStyle = css("--ink-3");
      g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(p.vdd), Y(p.vdd)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = css("--digital"); g.lineWidth = 2.6; g.beginPath();
      r.pts.forEach(function (q, i) { if (i) g.lineTo(X(q.vin), Y(q.vout)); else g.moveTo(X(q.vin), Y(q.vout)); });
      g.stroke(); g.lineWidth = 1;
      g.fillStyle = css("--analog"); g.beginPath(); g.arc(X(s.vin), Y(vout), 6, 0, 2 * Math.PI); g.fill();

      function f(x) { return x === null ? "–" : x.toFixed(2) + " V"; }
      read.innerHTML =
        "<span>NMOS <b style='color:" + RCOL[rg.n] + "'>" + rg.n + "</b></span><span>PMOS <b style='color:" + RCOL[rg.p] + "'>" + rg.p + "</b></span>" +
        "<span>V<sub>M</sub> <b>" + f(r.vm) + "</b></span><span>|gain|max <b>" + r.gain.toFixed(1) + "</b></span>" +
        "<span>V<sub>IL</sub> <b>" + f(r.vil) + "</b></span><span>V<sub>IH</sub> <b>" + f(r.vih) + "</b></span>" +
        "<span>NM<sub>L</sub> <b>" + f(r.vil !== null ? r.vil - r.vol : null) + "</b></span><span>NM<sub>H</sub> <b>" + f(r.vih !== null ? r.voh - r.vih : null) + "</b></span>";
    }

    function mos(x, y, isP, reg, label) { // drain at y (top) to source at y+56
      var col = RCOL[reg];
      return '<g>' +
        '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y + 14) + '" stroke="var(--ink)" stroke-width="2"/>' +
        '<line x1="' + (x - 14) + '" y1="' + (y + 14) + '" x2="' + x + '" y2="' + (y + 14) + '" stroke="var(--ink)" stroke-width="2"/>' +
        '<line x1="' + (x - 14) + '" y1="' + (y + 42) + '" x2="' + x + '" y2="' + (y + 42) + '" stroke="var(--ink)" stroke-width="2"/>' +
        '<line x1="' + x + '" y1="' + (y + 42) + '" x2="' + x + '" y2="' + (y + 56) + '" stroke="var(--ink)" stroke-width="2"/>' +
        '<line x1="' + (x - 14) + '" y1="' + (y + 8) + '" x2="' + (x - 14) + '" y2="' + (y + 48) + '" stroke="' + col + '" stroke-width="5"/>' +
        '<line x1="' + (x - 22) + '" y1="' + (y + 10) + '" x2="' + (x - 22) + '" y2="' + (y + 46) + '" stroke="var(--ink)" stroke-width="2"/>' +
        (isP ? '<circle cx="' + (x - 28) + '" cy="' + (y + 28) + '" r="5" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/>' : "") +
        '<text x="' + (x + 8) + '" y="' + (y + 24) + '" font-size="11" fill="var(--ink-2)" font-family="monospace">' + label + "</text>" +
        '<text x="' + (x + 8) + '" y="' + (y + 40) + '" font-size="12" fill="' + col + '" font-family="monospace" font-weight="bold">' + reg + "</text>" +
        "</g>";
    }

    var vinS = UI.slider("Vin", 0, 1.8, 0.01, s.vin, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vin = v; render(); });
    root.appendChild(el("div", { class: "invlayout" }, [sch, cv]));
    root.appendChild(el("div", { class: "controls" }, [
      vinS,
      UI.slider("VDD", 0.9, 1.8, 0.05, s.vdd, function (v) { return v.toFixed(2) + " V"; }, function (v) {
        s.vdd = v; vinS.input.max = v; if (s.vin > v) { s.vin = v; vinS.input.value = v; vinS.refresh(); } render();
      }),
      UI.slider("Wp / Wn", 0.5, 5, 0.1, s.ratio, function (v) { return v.toFixed(1); }, function (v) { s.ratio = v; render(); })
    ]));
    root.appendChild(read);
    root.appendChild(el("p", { class: "simnote", html: "Regions: <b>A</b> NMOS off · <b>B</b> NMOS saturated, PMOS linear · <b>C</b> both saturated (high gain, around V<sub>M</sub>) · <b>D</b> NMOS linear, PMOS saturated · <b>E</b> PMOS off. Exercise: find the W<sub>p</sub>/W<sub>n</sub> that puts V<sub>M</sub> exactly at V<sub>DD</sub>/2, then check what that costs in PMOS area. Libraries usually stop near 2." }));
    window.addEventListener("resize", render);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="inverter2"]').forEach(init);
  });
})();
