/* A15: sigma-delta modulator in the time domain: bits, integrator and the running average. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;
  function init(root) {
    var s = { ord: 1, src: "dc", u: 0.3, r: 32 }, SHOW = 128;
    var mk = function (h, a) { return el("canvas", { class: "plotcanvas", style: "height:" + h + "px", role: "img", "aria-label": a }); };
    var cvV = mk(240, "Input, bit stream and its running average"), cvX = mk(160, "Integrator output"), out = el("div");

    function run() {
      var N = 2048, a = 0, b = 0, u = [], v = [], x = [], i;
      for (i = 0; i < N; i++) {
        var ui = s.src === "dc" ? s.u : s.u * Math.sin(2 * Math.PI * i / 256), q = s.ord === 1 ? a : b, y = q >= 0 ? 1 : -1;
        u.push(ui); v.push(y); x.push(q);
        if (s.ord === 1) a += ui - y; else { var a0 = a; a += 0.5 * (ui - y); b += 0.5 * (a0 - y); }
      }
      return { N: N, u: u, v: v, x: x };
    }
    function render() {
      var d = run(), s0 = 1024, i, j, t = [], uu = [], xx = [], av = [], acc;
      for (i = 0; i < SHOW; i++) {
        t.push(i); uu.push(d.u[s0 + i]); xx.push(d.x[s0 + i]);
        acc = 0; for (j = 0; j < s.r; j++) acc += d.v[s0 + i - j]; av.push(acc / s.r);
      }
      var g = P.setup(cvV), c = g.c, L = 50, f = P.frame(c, { x: L, y: 8, w: g.W - L - 16, h: g.H - 34 }, { xr: [0, SHOW], yr: [-1.3, 1.3], yticks: [-1, -0.5, 0, 0.5, 1], yfmt: function (v) { return v.toFixed(1); }, xfmt: String, ylabel: "V" });
      var bw = f.X(1) - f.X(0);
      for (i = 0; i < SHOW; i++) {
        c.save(); c.globalAlpha = 0.3; c.fillStyle = d.v[s0 + i] > 0 ? P.css("--analog") : P.css("--ink-3");
        var y0 = f.Y(0), y1 = f.Y(d.v[s0 + i]); c.fillRect(f.X(i), Math.min(y0, y1), Math.max(1, bw - 0.6), Math.abs(y1 - y0)); c.restore();
      }
      P.trace(c, f, t, av, P.css("--digital"), 2.4);
      P.trace(c, f, t, uu, P.css("--ink"), 1.4, [5, 4]);
      var m = 1; xx.forEach(function (v) { m = Math.max(m, Math.abs(v) * 1.1); });
      var gx = P.setup(cvX), fx = P.frame(gx.c, { x: L, y: 8, w: gx.W - L - 16, h: gx.H - 50 }, { xr: [0, SHOW], yr: [-m, m], ny: 4, xfmt: String, xlabel: "clock", ylabel: s.ord === 1 ? "x" : "x2" });
      P.trace(gx.c, fx, t, xx, P.css("--analog"), 1.4);
      var ones = 0; for (i = s0; i < s0 + 1000; i++) if (d.v[i] > 0) ones++;
      var mean = 2 * ones / 1000 - 1, msg;
      if (Math.abs(s.u) > 1) msg = "The input exceeds ±1. No stream of ±1 can average to it, so the integrator runs away: overload.";
      else if (s.src === "dc" && s.u === 0) msg = "With zero input the bits repeat a short pattern. Such a pattern is a tone; if its frequency falls inside the band you can hear it (an idle tone).";
      else if (s.src === "dc") msg = "Each bit is crude. The loop makes sure that their errors cancel in the long run: the average is the input.";
      else msg = "Longer averages are smoother but lag further behind a moving input. The decimation filter makes that trade.";
      out.innerHTML = "<div class='readout'><span>dashed: <b>input</b></span><span>line: <b>average of the last " + s.r + " bits</b></span>" + (s.src === "dc" ? "<span>ones <b>" + (ones / 10).toFixed(1) + " %</b></span><span>mean of 1000 bits <b>" + mean.toFixed(3) + "</b></span>" : "") + "</div><p class='simnote'>" + msg + "</p>";
    }
    root.appendChild(el("div", { class: "chips" }, [
      UI.seg([[1, "1st order"], [2, "2nd order"]], 1, function (v) { s.ord = v; render(); }),
      UI.seg([["dc", "DC input"], ["sine", "sine"]], "dc", function (v) { s.src = v; render(); })
    ]));
    root.appendChild(cvV); root.appendChild(cvX);
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("input (or amplitude) / VREF", -1.1, 1.1, 0.01, s.u, function (v) { return v.toFixed(2); }, function (v) { s.u = v; render(); }),
      UI.slider("average over", 1, 128, 1, s.r, function (v) { return v + " bits"; }, function (v) { s.r = v; render(); })
    ]));
    root.appendChild(out); render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="bitstream"]').forEach(init); });
})();
