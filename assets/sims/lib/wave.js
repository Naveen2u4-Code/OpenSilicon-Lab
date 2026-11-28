/* Tiny digital waveform renderer (GTKWave-style) for canvas.
   Wave.draw(canvas, signals, opts)
     signals: [{ name, values: [...], color?, bus?: true }]
       bit values: 0 | 1 | 'x' (unknown/invalid, drawn red) | 'm' (metastable)
       bus values: any number/string, drawn as hex-style segments
     opts: { edges: [sampleIndex...] (dotted clock-edge markers), cursor: index } */
(function (global) {
  "use strict";
  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }

  function draw(canvas, signals, opts) {
    opts = opts || {};
    var dpr = window.devicePixelRatio || 1;
    var rowH = opts.rowH || 34;
    var H = signals.length * rowH + 10;
    canvas.style.height = H + "px";
    var W = canvas.clientWidth;
    canvas.width = W * dpr; canvas.height = H * dpr;
    var c = canvas.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    var L = opts.labelW || 64, R = 8;
    var N = Math.max(1, signals.reduce(function (m, s) { return Math.max(m, s.values.length); }, 0));
    var cap = opts.capacity || N;
    var dx = (W - L - R) / cap;
    var ink = css("--ink-2"), line = css("--line"), def = css("--digital"), bad = "#d64545", meta = css("--warn");
    c.font = "12px " + css("--mono");

    // clock-edge guide lines
    if (opts.edges) {
      c.strokeStyle = line; c.setLineDash([2, 4]); c.lineWidth = 1;
      opts.edges.forEach(function (e) {
        var x = L + e * dx; c.beginPath(); c.moveTo(x, 4); c.lineTo(x, H - 4); c.stroke();
      });
      c.setLineDash([]);
    }

    signals.forEach(function (s, r) {
      var y0 = r * rowH + 8, hi = y0 + 4, lo = y0 + rowH - 12, mid = (hi + lo) / 2;
      c.fillStyle = ink; c.textAlign = "right"; c.textBaseline = "middle";
      c.fillText(s.name, L - 8, mid);
      var col = s.color || def;
      var v = s.values;
      if (s.bus) {
        var start = 0;
        for (var i = 1; i <= v.length; i++) {
          if (i === v.length || v[i] !== v[start]) {
            var x0 = L + start * dx, x1 = L + i * dx, sl = Math.min(4, (x1 - x0) / 2);
            c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath();
            c.moveTo(x0, mid); c.lineTo(x0 + sl, hi); c.lineTo(x1 - sl, hi); c.lineTo(x1, mid);
            c.lineTo(x1 - sl, lo); c.lineTo(x0 + sl, lo); c.closePath(); c.stroke();
            if (x1 - x0 > 16) {
              c.fillStyle = css("--ink"); c.textAlign = "center";
              c.fillText(String(v[start]), (x0 + x1) / 2, mid + 1);
            }
            start = i;
          }
        }
        return;
      }
      var prevY = null;
      for (var k = 0; k < v.length; k++) {
        var x = L + k * dx, val = v[k];
        if (val === "x" || val === "m") {
          c.fillStyle = val === "x" ? bad : meta; c.globalAlpha = 0.25;
          c.fillRect(x, hi, dx + 0.5, lo - hi); c.globalAlpha = 1;
          c.strokeStyle = val === "x" ? bad : meta; c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(x, mid); c.lineTo(x + dx, mid); c.stroke();
          prevY = mid; continue;
        }
        var y = val ? hi : lo;
        c.strokeStyle = col; c.lineWidth = 2; c.beginPath();
        if (prevY !== null && prevY !== y) { c.moveTo(x, prevY); c.lineTo(x, y); } else c.moveTo(x, y);
        c.lineTo(x + dx, y); c.stroke();
        if (val) { c.fillStyle = col; c.globalAlpha = 0.08; c.fillRect(x, hi, dx + 0.5, lo - hi); c.globalAlpha = 1; }
        prevY = y;
      }
    });

    if (opts.cursor != null) {
      var cx = L + opts.cursor * dx;
      c.strokeStyle = css("--ink"); c.globalAlpha = 0.4; c.lineWidth = 1;
      c.beginPath(); c.moveTo(cx, 2); c.lineTo(cx, H - 2); c.stroke(); c.globalAlpha = 1;
    }
  }

  global.Wave = { draw: draw, css: css };
})(window);
