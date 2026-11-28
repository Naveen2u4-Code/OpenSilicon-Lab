/* D06 · Metastability and synchronizer MTBF.
   Part 1: a flip-flop's clock-to-Q delay against the time its input changed relative
   to the clock edge. Far from the edge it is the normal t_cq; inside the window the
   flop starts near its balance point and needs t_cq + tau * ln(Tw / |dt|) to resolve.
   Part 2: MTBF = exp(t_r / tau) / (Tw * f_clk * f_data), with t_r the time the first
   flop is given to settle. Values are illustrative, of the order of a 130 nm process. */
(function () {
  "use strict";
  var el = UI.el;
  var TCQ = 120, TSU = 60;                       // ps

  function fmtTime(s) {
    if (!isFinite(s) || s > 1e30) return "longer than 10<sup>22</sup> years";
    var y = s / 3.156e7;
    if (s < 1e-3) return (s * 1e6).toFixed(1) + " µs";
    if (s < 1) return (s * 1e3).toFixed(1) + " ms";
    if (s < 120) return s.toFixed(1) + " s";
    if (s < 7200) return (s / 60).toFixed(1) + " minutes";
    if (s < 172800) return (s / 3600).toFixed(1) + " hours";
    if (y < 2) return (s / 86400).toFixed(0) + " days";
    if (y < 1e4) return y.toFixed(0) + " years";
    var e = Math.floor(Math.log10(y));
    return (y / Math.pow(10, e)).toFixed(1) + " × 10<sup>" + e + "</sup> years";
  }

  function init(root) {
    var dt = 4, tau = 25, tw = 30, fclk = 500, fdata = 50, stages = 2, seed = 1;
    var plot = el("canvas", { class: "plotcanvas" });
    var wave = el("canvas", { class: "plotcanvas" });
    var r1 = el("div", { class: "readout" });
    var v1 = el("div");
    var r2 = el("div", { class: "readout" });
    var v2 = el("div");

    function tcqOf(d) {                          // ps; d = data change time minus clock edge (negative = before)
      var a = Math.abs(d);
      return a >= tw ? TCQ : TCQ + tau * Math.log(tw / Math.max(a, 1e-6));
    }
    function setup(canvas, H) {
      var dpr = window.devicePixelRatio || 1, W = canvas.clientWidth;
      canvas.style.height = H + "px"; canvas.width = W * dpr; canvas.height = H * dpr;
      var c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      c.font = "11px " + Wave.css("--mono");
      return { c: c, W: W, H: H };
    }

    function drawPlot() {
      var g = setup(plot, 220), c = g.c, L = 46, R = 10, T = 12, B = 30, W = g.W - L - R, H = g.H - T - B;
      var X0 = -80, X1 = 80, Y1 = 600;
      function X(v) { return L + (v - X0) / (X1 - X0) * W; }
      function Y(v) { return T + H - Math.min(v, Y1) / Y1 * H; }
      c.strokeStyle = Wave.css("--line"); c.fillStyle = Wave.css("--ink-3"); c.lineWidth = 1;
      for (var y = 0; y <= Y1; y += 100) { c.beginPath(); c.moveTo(L, Y(y)); c.lineTo(L + W, Y(y)); c.stroke(); c.textAlign = "right"; c.fillText(y, L - 4, Y(y) + 3); }
      for (var x = X0; x <= X1; x += 20) { c.textAlign = "center"; c.fillText(x, X(x), T + H + 14); }
      c.fillText("data change − clock edge (ps)", L + W / 2, T + H + 27);
      c.save(); c.translate(11, T + H / 2); c.rotate(-Math.PI / 2); c.fillText("clk → Q (ps)", 0, 0); c.restore();
      // window
      c.fillStyle = Wave.css("--warn"); c.globalAlpha = 0.12; c.fillRect(X(-tw), T, X(tw) - X(-tw), H); c.globalAlpha = 1;
      // next-stage deadline: the second flop samples one period later
      var dead = 1e6 / fclk - TSU;
      if (dead < Y1) { c.strokeStyle = "#d64545"; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(L, Y(dead)); c.lineTo(L + W, Y(dead)); c.stroke(); c.setLineDash([]); c.fillStyle = "#d64545"; c.textAlign = "left"; c.fillText("2nd flop samples (T − t_su)", L + 4, Y(dead) - 4); }
      c.strokeStyle = Wave.css("--digital"); c.lineWidth = 2; c.beginPath();
      for (var i = 0; i <= 600; i++) { var d = X0 + (X1 - X0) * i / 600; var yy = Y(tcqOf(d)); if (i) c.lineTo(X(d), yy); else c.moveTo(X(d), yy); }
      c.stroke();
      c.fillStyle = Wave.css("--ink"); c.beginPath(); c.arc(X(dt), Y(tcqOf(dt)), 5, 0, 7); c.fill();
    }
    function drawWave() {
      // Q starting at 0, data 1 arriving dt ps from the edge: output hovers, then resolves
      var g = setup(wave, 120), c = g.c, L = 46, W = g.W - L - 10, T0 = -100, T1 = 700;
      function X(t) { return L + (t - T0) / (T1 - T0) * W; }
      var hi = 22, lo = 98, mid = 60, ink = Wave.css("--ink-3");
      c.fillStyle = ink; c.textAlign = "right"; c.fillText("clk", L - 6, 22); c.fillText("Q", L - 6, 80);
      c.strokeStyle = ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(T0), 34); c.lineTo(X(0), 34); c.lineTo(X(0), 10); c.lineTo(X(T1), 10); c.stroke();
      var tc = tcqOf(dt), a = Math.abs(dt), meta = a < tw;
      // outcome inside the window: captured if the data came before the edge (dt < 0), with noise near 0
      var wins = meta ? (dt < -1 ? 1 : dt > 1 ? 0 : (seed % 2)) : (dt < 0 ? 1 : 0);
      c.strokeStyle = meta ? Wave.css("--warn") : Wave.css("--digital"); c.lineWidth = 2; c.beginPath();
      var final = wins ? hi : lo;
      c.moveTo(X(T0), lo);
      if (meta) {
        // rises towards the balance point, hangs there, then diverges exponentially
        var t1 = TCQ * 0.5, t2 = Math.max(t1 + 10, tc - 3 * tau);
        c.lineTo(X(t1), lo); c.lineTo(X(t1 + 25), mid);
        c.lineTo(X(t2), mid + (wins ? -2 : 2));
        for (var t = t2; t <= tc; t += 4) c.lineTo(X(t), mid + (final - mid) * Math.exp((t - tc) / tau));
      } else {
        c.lineTo(X(TCQ - 20), lo);
      }
      c.lineTo(X(tc), final); c.lineTo(X(T1), final); c.stroke();
      var dead = 1e6 / fclk - TSU;
      if (dead < T1) { c.strokeStyle = "#d64545"; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(X(dead), 4); c.lineTo(X(dead), 116); c.stroke(); c.setLineDash([]); }
      c.fillStyle = Wave.css("--ink-2"); c.textAlign = "left";
      c.fillText(meta ? "metastable for " + (tc - TCQ).toFixed(0) + " ps, then resolves to " + wins : "clean capture: Q = " + wins, X(Math.min(tc, T1 - 200)) + 6, final === hi ? hi + 14 : lo - 6);
    }

    function render() {
      drawPlot(); drawWave();
      var tc = tcqOf(dt), period = 1e6 / fclk, slack = period - TSU - tc;
      r1.innerHTML = "<span>data changed <b>" + (dt > 0 ? "+" : "") + dt + " ps</b> from the edge</span><span>clk → Q <b>" + tc.toFixed(0) + " ps</b></span>" +
        "<span>clock period <b>" + period.toFixed(0) + " ps</b></span><span>time left before the next flop samples <b>" + slack.toFixed(0) + " ps</b></span>";
      if (Math.abs(dt) >= tw) v1.innerHTML = "<div class='verdict ok'><b>Outside the window.</b> The input settled well before (or after) the edge, so the flop captures it cleanly in the normal t<sub>cq</sub>. Drag the data change towards 0.</div>";
      else if (slack > 0) v1.innerHTML = "<div class='verdict warnv'><b>Metastable, but resolved in time.</b> The flop hovered near V<sub>DD</sub>/2 for " + (tc - TCQ).toFixed(0) + " ps and then fell to one side. Which side is not predictable. The second synchronizer flop still sees a clean value, because the first one settled before it sampled.</div>";
      else v1.innerHTML = "<div class='verdict bad'><b>Not resolved before the next flop samples.</b> The metastable value reaches the next stage. With logic there, some gates may see 0 and others 1: the design is now in a state it was never meant to be in. Only a longer settling time (another flop, a slower clock) makes this rarer. It never makes it impossible.</div>";

      var tr = stages >= 2 ? (stages - 1) * period - TSU - TCQ : 0.3 * period - TSU;   // ps
      var mtbf = Math.exp(tr / tau) / (tw * 1e-12 * fclk * 1e6 * fdata * 1e6);
      var rate = 1 / mtbf;
      r2.innerHTML = "<span>settling time t<sub>r</sub> <b>" + tr.toFixed(0) + " ps</b></span><span>e<sup>t<sub>r</sub>/τ</sup> = <b>10<sup>" + (tr / tau / Math.LN10).toFixed(1) + "</sup></b></span>" +
        "<span>MTBF <b>" + fmtTime(mtbf) + "</b></span><span>for 1,000 synchronizers in 1,000,000 chips: one failure every <b>" + fmtTime(mtbf / 1e9) + "</b></span>";
      var yrs = mtbf / 3.156e7;
      v2.innerHTML = stages === 1
        ? "<div class='verdict bad'><b>No synchronizer.</b> The flop's output feeds logic directly and has only the slack left in the cycle (assumed 30% of the period) to resolve. Failures come every " + fmtTime(mtbf) + ".</div>"
        : yrs > 1e4 ? "<div class='verdict ok'><b>Safe.</b> Each extra stage adds a whole period to t<sub>r</sub>, and MTBF grows <i>exponentially</i> with t<sub>r</sub>: multiplied by e<sup>T/τ</sup> = 10<sup>" + (period / tau / Math.LN10).toFixed(0) + "</sup> per stage here.</div>"
        : "<div class='verdict warnv'><b>Not safe enough for a product.</b> Add a stage, or slow the synchronizer clock. Note how sensitive this is to τ: a faster process (smaller τ) helps a lot.</div>";
    }

    var sl = [
      UI.slider("Data change relative to the clock edge:", -80, 80, 1, dt, function (v) { return (v > 0 ? "+" : "") + v + " ps"; }, function (v) { dt = v; seed++; render(); })
    ];
    var sl2 = [
      UI.slider("Clock f_clk:", 50, 2000, 50, fclk, function (v) { return v + " MHz"; }, function (v) { fclk = v; render(); }),
      UI.slider("Data change rate f_data:", 1, 500, 1, fdata, function (v) { return v + " MHz"; }, function (v) { fdata = v; render(); }),
      UI.slider("Time constant τ:", 10, 60, 1, tau, function (v) { return v + " ps"; }, function (v) { tau = v; render(); }),
      UI.slider("Window T_w:", 10, 100, 5, tw, function (v) { return v + " ps"; }, function (v) { tw = v; render(); }),
      UI.slider("Synchronizer flops:", 1, 4, 1, stages, function (v) { return v + (v === 1 ? " (none)" : ""); }, function (v) { stages = v; render(); })
    ];
    root.appendChild(el("h4", { text: "One flip-flop: clock-to-Q against data timing" }));
    root.appendChild(el("div", { class: "controls" }, sl));
    root.appendChild(plot);
    root.appendChild(wave);
    root.appendChild(r1);
    root.appendChild(v1);
    root.appendChild(el("h4", { text: "A synchronizer: mean time between failures" }));
    root.appendChild(el("pre", { class: "mini", text: "MTBF = exp(t_r / τ) / (T_w · f_clk · f_data)        t_r = (stages − 1) · T − t_su − t_cq" }));
    root.appendChild(el("div", { class: "controls" }, sl2));
    root.appendChild(r2);
    root.appendChild(v2);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="meta"]').forEach(init);
  });
})();
