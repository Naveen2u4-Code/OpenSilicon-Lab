/* A01 · Bode plots: exact response vs straight-line asymptotes.
   H(s) = K · Z(s) · 1/(1 + s/ωp1) · [1/(1 + s/ωp2)] · [1/((s/ω0)² + 2ζ s/ω0 + 1)]
   Z(s) = 1, or s/ωz (zero at the origin), or 1 + s/ωz (left-half-plane zero).
   Every factor adds its own asymptote; the sum is the dashed line. Hover for exact values. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;
  var TAU = 2 * Math.PI;

  function cmul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function cdiv(a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }

  function init(root) {
    var s = { kdb: 0, zero: "none", fz: 1e3, p1: 159.155e3, p2on: false, p2: 1e6, pair: false, f0: 50.33e3, zeta: 0.1 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:440px" });
    var read = el("div", { class: "readout" });
    var hover = null, geom = null;

    function H(f) {
      var w = TAU * f, h = [Math.pow(10, s.kdb / 20), 0];
      if (s.zero === "origin") h = cmul(h, [0, f / s.fz]);
      if (s.zero === "lhp") h = cmul(h, [1, f / s.fz]);
      h = cdiv(h, [1, f / s.p1]);
      if (s.p2on) h = cdiv(h, [1, f / s.p2]);
      if (s.pair) { var u = f / s.f0; h = cdiv(h, [1 - u * u, 2 * s.zeta * u]); }
      return h;
    }
    function mag(f) { var h = H(f); return 10 * Math.log10(h[0] * h[0] + h[1] * h[1]); }
    function phase(f) { // unwrapped by summing factor phases
      var p = 0;
      if (s.zero === "origin") p += 90;
      if (s.zero === "lhp") p += Math.atan(f / s.fz) * 180 / Math.PI;
      p -= Math.atan(f / s.p1) * 180 / Math.PI;
      if (s.p2on) p -= Math.atan(f / s.p2) * 180 / Math.PI;
      if (s.pair) { var u = f / s.f0; p -= Math.atan2(2 * s.zeta * u, 1 - u * u) * 180 / Math.PI; }
      return p;
    }
    function asymMag(f) {
      var m = s.kdb;
      if (s.zero === "origin") m += 20 * Math.log10(f / s.fz);
      if (s.zero === "lhp" && f > s.fz) m += 20 * Math.log10(f / s.fz);
      if (f > s.p1) m -= 20 * Math.log10(f / s.p1);
      if (s.p2on && f > s.p2) m -= 20 * Math.log10(f / s.p2);
      if (s.pair && f > s.f0) m -= 40 * Math.log10(f / s.f0);
      return m;
    }
    function ramp(f, fc, deg) { // 0 below fc/10, linear in log f, full value above 10·fc
      var x = Math.log10(f / fc); return x <= -1 ? 0 : x >= 1 ? deg : deg * (x + 1) / 2;
    }
    function asymPh(f) {
      var p = 0;
      if (s.zero === "origin") p += 90;
      if (s.zero === "lhp") p += ramp(f, s.fz, 90);
      p += ramp(f, s.p1, -90);
      if (s.p2on) p += ramp(f, s.p2, -90);
      if (s.pair) { var x = Math.log10(f / s.f0), w = Math.max(s.zeta, 0.02); p += x <= -w ? 0 : x >= w ? -180 : -180 * (x + w) / (2 * w); }
      return p;
    }

    function phTicks(a, b) { var st = (b - a) / 45 > 5 ? 90 : 45, out = []; for (var v = a; v <= b; v += st) out.push(v); return out; }
    function range() {
      var fs = s.p1 < 1e10 ? [s.p1] : [];
      if (s.zero !== "none") fs.push(s.fz);
      if (s.p2on) fs.push(s.p2);
      if (s.pair) fs.push(s.f0);
      if (!fs.length) fs = [1e3];
      var lo = Math.pow(10, Math.floor(Math.log10(Math.min.apply(null, fs))) - 2), hi = Math.pow(10, Math.ceil(Math.log10(Math.max.apply(null, fs))) + 2);
      return [Math.max(0.01, lo), Math.min(1e11, hi)];
    }

    function render() {
      var fr = range(), fsx = P.logspace(fr[0], fr[1], 600);
      var mg = fsx.map(mag), am = fsx.map(asymMag), ph = fsx.map(phase), ap = fsx.map(asymPh);
      var mx = Math.max.apply(null, mg.concat(am)), mn = Math.min.apply(null, mg);
      var top = Math.ceil((mx + 5) / 20) * 20, bot = Math.max(top - 160, Math.floor((mn - 5) / 20) * 20);
      var pmax = Math.max(0, Math.ceil(Math.max.apply(null, ph) / 45) * 45), pmin = Math.min(0, Math.floor(Math.min.apply(null, ph) / 45) * 45);
      if (pmax - pmin < 90) pmin = pmax - 90;
      var g = P.setup(cv), c = g.c, L = 62, W = g.W - L - 16;
      var f1 = P.frame(c, { x: L, y: 12, w: W, h: 230 }, { xr: fr, yr: [bot, top], xlog: true, ylabel: "|H| (dB)", noxlabels: true, ny: 6, yfmt: function (v) { return v.toFixed(0); } });
      var f2 = P.frame(c, { x: L, y: 260, w: W, h: 140 }, { xr: fr, yr: [pmin, pmax], xlog: true, xlabel: "frequency (Hz)", ylabel: "phase (°)", yticks: phTicks(pmin, pmax), yfmt: function (v) { return v.toFixed(0); } });
      geom = { f1: f1, f2: f2, fr: fr };
      P.hline(c, f1, 0, P.css("--ink-3"), [1, 0]);
      P.trace(c, f1, fsx, am, P.css("--ink-3"), 1.6, [6, 4]);
      P.trace(c, f1, fsx, mg, P.css("--analog"), 2.6);
      P.trace(c, f2, fsx, ap, P.css("--ink-3"), 1.6, [6, 4]);
      P.trace(c, f2, fsx, ph, P.css("--digital"), 2.6);
      // corner markers
      var corners = s.p1 < 1e10 ? [["p1", s.p1]] : [];
      if (s.zero !== "none") corners.push([s.zero === "origin" ? "0 dB ref" : "zero", s.fz]);
      if (s.p2on) corners.push(["p2", s.p2]);
      if (s.pair) corners.push(["f0", s.f0]);
      corners.forEach(function (cn) { P.vline(c, f1, cn[1], P.css("--line")); P.label(c, f1.X(cn[1]) + 3, f1.r.y + 12, cn[0], P.css("--ink-3")); });
      P.label(c, f1.r.x + f1.r.w - 8, f1.r.y + f1.r.h - 24, "— exact", P.css("--analog"), "right");
      P.label(c, f1.r.x + f1.r.w - 8, f1.r.y + f1.r.h - 8, "- - straight-line asymptotes", P.css("--ink-2"), "right");

      // key numbers
      var dc = mag(fr[0]), f3 = null, fu = null, pk = Math.max.apply(null, mg), fpk = fsx[mg.indexOf(pk)];
      for (var i = 1; i < fsx.length; i++) {
        if (f3 === null && s.zero !== "origin" && mg[i - 1] >= dc - 3.0103 && mg[i] < dc - 3.0103) f3 = interp(i, dc - 3.0103);
        if (fu === null && mg[i - 1] >= 0 && mg[i] < 0) fu = interp(i, 0);
      }
      function interp(i, lvl) { var t = (lvl - mg[i - 1]) / (mg[i] - mg[i - 1]); return Math.pow(10, Math.log10(fsx[i - 1]) + t * (Math.log10(fsx[i]) - Math.log10(fsx[i - 1]))); }
      if (fu !== null) { P.dot(c, f1, fu, 0, P.css("--ok"), 4); P.dot(c, f2, fu, phase(fu), P.css("--ok"), 4); }
      if (f3 !== null) P.dot(c, f1, f3, dc - 3.0103, P.css("--warn"), 4);
      if (hover) {
        var hf = hover;
        P.vline(c, f1, hf, P.css("--ink"), [1, 0]); P.vline(c, f2, hf, P.css("--ink"), [1, 0]);
        var txt = P.si(hf, "Hz") + "   |H| " + mag(hf).toFixed(2) + " dB (asymptote " + asymMag(hf).toFixed(1) + ")   phase " + phase(hf).toFixed(1) + "°";
        c.save(); c.font = "12px " + P.css("--mono"); var tw = c.measureText(txt).width; c.restore();
        var tx = Math.min(f1.X(hf) + 8, f1.r.x + f1.r.w - tw - 8);
        c.save(); c.fillStyle = P.css("--panel"); c.globalAlpha = 0.92; c.fillRect(tx - 4, f1.r.y + 20, tw + 8, 20); c.restore();
        P.label(c, tx, f1.r.y + 34, txt, P.css("--ink"));
      }
      read.innerHTML =
        (s.zero === "origin" ? "" : "<span>DC gain <b>" + (Math.abs(dc) < 0.05 ? 0 : dc).toFixed(1) + " dB</b></span>") +
        (f3 !== null ? "<span>−3 dB frequency <b>" + P.si(f3, "Hz") + "</b></span>" : "") +
        (pk > dc + 0.5 || s.zero === "origin" ? "<span>peak <b>" + pk.toFixed(2) + " dB at " + P.si(fpk, "Hz") + "</b></span>" : "") +
        (fu !== null ? "<span>unity-gain f<sub>u</sub> <b>" + P.si(fu, "Hz") + "</b></span><span>phase at f<sub>u</sub> <b>" + phase(fu).toFixed(1) + "°</b> → phase margin <b>" + (180 + phase(fu)).toFixed(1) + "°</b></span>" : "") +
        "<span>error at a single real pole's corner <b>−3.01 dB, −45°</b></span>";
    }

    cv.addEventListener("pointermove", function (e) {
      if (!geom) return;
      var b = cv.getBoundingClientRect(), x = e.clientX - b.left, r = geom.f1.r;
      if (x < r.x || x > r.x + r.w) { hover = null; render(); return; }
      hover = Math.pow(10, Math.log10(geom.fr[0]) + (x - r.x) / r.w * (Math.log10(geom.fr[1]) - Math.log10(geom.fr[0])));
      render();
    });
    cv.addEventListener("pointerleave", function () { hover = null; render(); });

    var hz = function (x) { return P.si(x, "Hz"); };
    var kSl = UI.slider("Gain K", -40, 120, 1, s.kdb, function (x) { return x + " dB"; }, function (x) { s.kdb = x; render(); });
    var zSl = P.logSlider("Zero frequency fz", 0.1, 1e9, s.fz, hz, function (x) { s.fz = x; render(); });
    var p1Sl = P.logSlider("Pole p1", 0.1, 1e9, s.p1, hz, function (x) { s.p1 = x; render(); });
    var p2Sl = P.logSlider("Pole p2", 0.1, 1e9, s.p2, hz, function (x) { s.p2 = x; render(); });
    var f0Sl = P.logSlider("Complex pair f0", 0.1, 1e9, s.f0, hz, function (x) { s.f0 = x; render(); });
    var zeSl = P.logSlider("Pair damping ζ", 0.01, 2, s.zeta, function (x) { return x.toFixed(3); }, function (x) { s.zeta = x; render(); });
    var zeroSeg = el("span"), p2Box = el("input", { type: "checkbox" }), pairBox = el("input", { type: "checkbox" });
    function sync() {
      kSl.input.value = s.kdb; kSl.refresh(); zSl.setValue(s.fz); p1Sl.setValue(s.p1); p2Sl.setValue(s.p2); f0Sl.setValue(s.f0); zeSl.setValue(s.zeta);
      p2Box.checked = s.p2on; pairBox.checked = s.pair;
      zeroSeg.innerHTML = ""; zeroSeg.appendChild(UI.seg([["none", "No zero"], ["origin", "Zero at origin"], ["lhp", "Zero at fz"]], s.zero, function (v) { s.zero = v; vis(); render(); }));
      vis();
    }
    function vis() { zSl.style.opacity = s.zero === "none" ? 0.4 : 1; p2Sl.style.opacity = s.p2on ? 1 : 0.4; f0Sl.style.opacity = zeSl.style.opacity = s.pair ? 1 : 0.4; }
    p2Box.addEventListener("change", function () { s.p2on = p2Box.checked; vis(); render(); });
    pairBox.addEventListener("change", function () { s.pair = pairBox.checked; vis(); render(); });
    function preset(name, cfg) {
      return el("button", { type: "button", class: "btn small", text: name, onclick: function () {
        Object.assign(s, { kdb: 0, zero: "none", p2on: false, pair: false }, cfg); sync(); render();
      } });
    }
    var big = 1e12; // a pole far above the plot range acts as "no pole"
    root.appendChild(el("div", { class: "btnrow" }, [
      el("span", { class: "inlab", text: "Circuits:" }),
      preset("RC low-pass (lab)", { p1: 159.155e3 }),
      preset("RC high-pass", { zero: "origin", fz: 159.155e3, p1: 159.155e3 }),
      preset("RLC low-pass ζ = 0.1 (lab)", { p1: big, pair: true, f0: 50.33e3, zeta: 0.1 }),
      preset("RLC band-pass Q = 5 (lab)", { p1: big, zero: "origin", fz: 50.33e3 / 0.2, pair: true, f0: 50.33e3, zeta: 0.1 }),
      preset("Two-pole op-amp", { kdb: 100, p1: 10, p2on: true, p2: 1e6 }),
      preset("Lead network", { zero: "lhp", fz: 1e3, p1: 1e4, kdb: 0 })
    ]));
    root.appendChild(el("div", { class: "simbar" }, [zeroSeg, el("label", {}, [p2Box, " Second pole p2"]), el("label", {}, [pairBox, " Complex pole pair"])]));
    root.appendChild(cv);
    root.appendChild(el("div", { class: "controls" }, [kSl, zSl, p1Sl, p2Sl, f0Sl, zeSl]));
    root.appendChild(read);
    root.appendChild(el("p", { class: "simnote", html: "Hover over the plot for exact values. The asymptotes are what you sketch by hand: each pole bends the magnitude down by 20 dB/decade and costs 90° spread over two decades; a complex pair bends it by 40 dB/decade and costs 180°. Near a corner the exact curve misses the asymptote by 3 dB for a real pole, and by 20·log<sub>10</sub>(1/2ζ) dB for a complex pair (+14 dB at ζ = 0.1)." }));
    sync();
    window.addEventListener("resize", render);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="bode"]').forEach(init);
  });
})();
