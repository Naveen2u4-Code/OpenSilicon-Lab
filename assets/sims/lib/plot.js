/* Small analog plotting kit for canvas (linear or log axes) plus SI formatting.
   var g = Plot.setup(canvas);                       // {c, W, H}, sized for the device pixel ratio
   var f = Plot.frame(g.c, {x, y, w, h}, { xr:[a,b], yr:[a,b], xlog, xlabel, ylabel, xfmt, yfmt });
   Plot.trace(g.c, f, xs, ys, color, width, dash);   // f.X(x), f.Y(y) map data to pixels */
(function (global) {
  "use strict";
  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }

  function setup(cv) {
    var dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var c = cv.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.font = "12px " + css("--mono"); c.lineJoin = "round";
    return { c: c, W: W, H: H };
  }

  function nice(x) { var e = Math.pow(10, Math.floor(Math.log10(x))), m = x / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; }
  function ticks(a, b, n) {
    var st = nice((b - a) / (n || 6)), out = [];
    for (var v = Math.ceil(a / st - 1e-9) * st; v <= b + st * 1e-9; v += st) out.push(Math.abs(v) < st * 1e-9 ? 0 : v);
    return out;
  }

  var PRE = [[1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"], [1e-15, "f"]];
  function si(v, unit, dig) {
    if (v === null || v === undefined || !isFinite(v)) return "–";
    if (v === 0) return "0 " + (unit || "");
    var a = Math.abs(v);
    for (var i = 0; i < PRE.length; i++) {
      if (a >= PRE[i][0] * 0.9995 || i === PRE.length - 1) {
        var x = v / PRE[i][0];
        var d = dig === undefined ? 3 : dig;
        var s = Math.abs(x) >= 100 ? x.toFixed(Math.max(0, d - 3)) : Math.abs(x) >= 10 ? x.toFixed(Math.max(0, d - 2)) : x.toFixed(Math.max(0, d - 1));
        return s + " " + PRE[i][1] + (unit || "");
      }
    }
  }
  function siShort(v) { return si(v, "", 2).replace(" ", ""); }

  function frame(c, r, o) {
    var xr = o.xr, yr = o.yr, line = css("--line"), ink = css("--ink-2");
    var lx = o.xlog ? Math.log10 : function (v) { return v; };
    var x0 = lx(xr[0]), x1 = lx(xr[1]);
    var X = function (v) { return r.x + (lx(v) - x0) / (x1 - x0) * r.w; };
    var Y = function (v) { return r.y + r.h - (v - yr[0]) / (yr[1] - yr[0]) * r.h; };
    c.save();
    c.fillStyle = css("--panel"); c.globalAlpha = 0.55; c.fillRect(r.x, r.y, r.w, r.h); c.globalAlpha = 1;
    c.lineWidth = 1; c.strokeStyle = line; c.fillStyle = ink; c.font = "11px " + css("--mono");
    // x grid
    c.textAlign = "center"; c.textBaseline = "top";
    var xf = o.xfmt || siShort;
    if (o.xlog) {
      for (var d = Math.floor(x0); d <= Math.ceil(x1); d++) {
        for (var m = 1; m < 10; m++) {
          var v = m * Math.pow(10, d);
          if (v < xr[0] * 0.999 || v > xr[1] * 1.001) continue;
          c.globalAlpha = m === 1 ? 1 : 0.45;
          c.beginPath(); c.moveTo(X(v), r.y); c.lineTo(X(v), r.y + r.h); c.stroke();
          c.globalAlpha = 1;
          if (m === 1 && !o.noxlabels) c.fillText(xf(v), X(v), r.y + r.h + 4);
        }
      }
    } else {
      ticks(xr[0], xr[1], o.nx || 6).forEach(function (v) {
        c.beginPath(); c.moveTo(X(v), r.y); c.lineTo(X(v), r.y + r.h); c.stroke();
        if (!o.noxlabels) c.fillText(xf(v), X(v), r.y + r.h + 4);
      });
    }
    // y grid
    c.textAlign = "right"; c.textBaseline = "middle";
    var yf = o.yfmt || siShort;
    (o.yticks || ticks(yr[0], yr[1], o.ny || 5)).forEach(function (v) {
      c.beginPath(); c.moveTo(r.x, Y(v)); c.lineTo(r.x + r.w, Y(v)); c.stroke();
      c.fillText(yf(v), r.x - 5, Y(v));
    });
    c.strokeStyle = css("--ink-3"); c.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    if (o.xlabel) { c.textAlign = "center"; c.textBaseline = "top"; c.fillText(o.xlabel, r.x + r.w / 2, r.y + r.h + 18); }
    if (o.ylabel) {
      c.save(); c.translate(r.x - (o.ylabelGap || 40), r.y + r.h / 2); c.rotate(-Math.PI / 2);
      c.textAlign = "center"; c.textBaseline = "bottom"; c.fillText(o.ylabel, 0, 0); c.restore();
    }
    c.restore();
    return { X: X, Y: Y, r: r, xr: xr, yr: yr };
  }

  function trace(c, f, xs, ys, color, width, dash) {
    var r = f.r;
    c.save();
    c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip();
    c.strokeStyle = color; c.lineWidth = width || 2; c.setLineDash(dash || []);
    c.beginPath();
    var pen = false;
    for (var i = 0; i < xs.length; i++) {
      var y = ys[i];
      if (y === null || !isFinite(y)) { pen = false; continue; }
      var px = f.X(xs[i]), py = f.Y(Math.max(f.yr[0] - 10 * (f.yr[1] - f.yr[0]), Math.min(f.yr[1] + 10 * (f.yr[1] - f.yr[0]), y)));
      if (pen) c.lineTo(px, py); else { c.moveTo(px, py); pen = true; }
    }
    c.stroke(); c.restore();
  }

  function hline(c, f, y, color, dash) {
    c.save(); c.strokeStyle = color; c.setLineDash(dash || [4, 4]); c.lineWidth = 1;
    c.beginPath(); c.moveTo(f.r.x, f.Y(y)); c.lineTo(f.r.x + f.r.w, f.Y(y)); c.stroke(); c.restore();
  }
  function vline(c, f, x, color, dash) {
    c.save(); c.strokeStyle = color; c.setLineDash(dash || [4, 4]); c.lineWidth = 1;
    c.beginPath(); c.moveTo(f.X(x), f.r.y); c.lineTo(f.X(x), f.r.y + f.r.h); c.stroke(); c.restore();
  }
  function dot(c, f, x, y, color, rad) {
    c.save(); c.fillStyle = color; c.beginPath(); c.arc(f.X(x), f.Y(y), rad || 4, 0, 2 * Math.PI); c.fill(); c.restore();
  }
  function label(c, x, y, text, color, align, base) {
    c.save(); c.fillStyle = color || css("--ink"); c.textAlign = align || "left"; c.textBaseline = base || "alphabetic";
    c.font = "12px " + css("--mono"); c.fillText(text, x, y); c.restore();
  }
  function logspace(a, b, n) { var out = [], la = Math.log10(a), lb = Math.log10(b); for (var i = 0; i < n; i++) out.push(Math.pow(10, la + (lb - la) * i / (n - 1))); return out; }
  function linspace(a, b, n) { var out = []; for (var i = 0; i < n; i++) out.push(a + (b - a) * i / (n - 1)); return out; }
  /* log slider: the range input runs 0..1000 and maps to [lo, hi] logarithmically.
     Values snap to 3 significant figures; the starting value is shown exactly. */
  function snap(v) { var e = Math.pow(10, Math.floor(Math.log10(v)) - 2); return Math.round(v / e) * e; }
  function logSlider(label, lo, hi, value, fmt, oninput) {
    var toPos = function (v) { return Math.round(1000 * Math.log(v / lo) / Math.log(hi / lo)); };
    var toVal = function (p) { return snap(lo * Math.pow(hi / lo, p / 1000)); };
    var cur = value;
    var out = UI.el("output", { text: fmt(cur) });
    var inp = UI.el("input", { type: "range", min: 0, max: 1000, step: 1, value: toPos(value) });
    inp.addEventListener("input", function () { cur = toVal(+inp.value); out.textContent = fmt(cur); oninput(cur); });
    var l = UI.el("label", {}, [label + " ", out, inp]);
    l.input = inp;
    l.setValue = function (v) { cur = v; inp.value = toPos(v); out.textContent = fmt(v); };
    return l;
  }

  global.Plot = { css: css, setup: setup, frame: frame, trace: trace, hline: hline, vline: vline, dot: dot, label: label,
    ticks: ticks, si: si, logspace: logspace, linspace: linspace, logSlider: logSlider };
})(window);
