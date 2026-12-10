/* F04 · Instruments: what a logic analyzer's sample rate and an oscilloscope's bandwidth and
   probe ground lead do to what you see.
   Logic analyzer: the lab's "F04 ready" starts with 'F' (0x46) at 115200 baud, and the button
   adds a 300 ns glitch. Oscilloscope: a 3.3 V edge with a 1 ns rise time, through the probe's
   ground lead (about 1 nH per mm, with 10 pF at the tip and 33 ohms of source) and a scope whose
   response is one pole at its bandwidth. */
(function () {
  "use strict";
  var el = UI.el;
  var BAUD = 115200, TB = 1e6 / BAUD;                 // bit time in us: 8.68
  var BYTE = 0x46, T0 = 10, GL = [100.2, 100.5];      // start bit at 10 us; glitch 100.2-100.5 us, on the idle line
  function line(t) {                                  // the real tx pin (us)
    if (t >= GL[0] && t < GL[1]) return 0;
    var b = Math.floor((t - T0) / TB);
    if (b < 0 || b > 9) return 1;
    if (b === 0) return 0;
    if (b === 9) return 1;
    return (BYTE >> (b - 1)) & 1;
  }
  var RATES = [100e3, 250e3, 500e3, 1e6, 2e6, 4e6, 12e6, 24e6, 100e6];
  var BWS = [20e6, 50e6, 100e6, 200e6, 500e6, 1e9, 2e9];
  var LEADS = [[5, "spring tip, 5 mm"], [25, "short lead, 25 mm"], [150, "15 cm clip lead"]];

  function la(root) {
    var o = { r: 3, ph: 0 }, out = el("div");
    function render() {
      var fs = RATES[o.r], dt = 1e6 / fs, W = 900, X0 = 40, span = 110, sx = (W - X0 - 10) / span;
      function X(t) { return X0 + t * sx; }
      var real = "M" + X0 + " 20", v = 1, s = [];
      for (var t = 0; t < span; t += 0.01) { var n = line(t); if (n !== v) { real += " H" + X(t) + " V" + (n ? 20 : 50); v = n; } }
      real += " H" + X(span);
      for (var ts = o.ph / 100 * dt; ts < span; ts += dt) s.push([ts, line(ts)]);
      var d = "", dots = "";
      s.forEach(function (p, i) { d += (i ? " H" + X(p[0]) + " V" : "M" + X(p[0]) + " ") + (p[1] ? 80 : 110); if (s.length < 400) dots += "<circle cx='" + X(p[0]) + "' cy='" + (p[1] ? 80 : 110) + "' r='2.2' class='sc-dot'/>"; });
      d += " H" + X(span);
      // decode the samples the way a UART decoder does: find the start edge, then read mid-bit
      var dec = null, start = null;
      for (var i = 1; i < s.length; i++) if (s[i - 1][1] === 1 && s[i][1] === 0 && s[i][0] < 40) { start = s[i][0]; break; }
      var marks = "";
      if (start !== null) {
        dec = 0;
        for (var b = 1; b <= 8; b++) {
          var tm = start + (b + 0.5) * TB, k = Math.round((tm - s[0][0]) / dt);
          k = Math.max(0, Math.min(s.length - 1, k));
          dec |= s[k][1] << (b - 1);
          marks += "<line class='sc-mid' x1='" + X(s[k][0]) + "' x2='" + X(s[k][0]) + "' y1='70' y2='118'/>";
        }
      }
      var glSeen = s.some(function (p) { return p[0] >= GL[0] && p[0] < GL[1]; });
      var per = TB / dt, axis = "";
      for (var a = 0; a <= span; a += 10) axis += "<text class='il-ax' x='" + X(a) + "' y='136'>" + a + " µs</text>";
      out.innerHTML = "<svg class='slk' viewBox='0 0 " + W + " 142' width='100%' role='img' aria-label='The real signal and the samples a logic analyzer takes'>" +
        "<text x='2' y='40'>pin</text><path class='w' d='" + real + "'/><text x='2' y='100'>LA</text><path class='d' d='" + d + "'/>" + dots + marks +
        "<rect class='il-win' x='" + X(GL[0] - 0.6) + "' y='14' width='" + (X(GL[1] + 0.6) - X(GL[0] - 0.6)) + "' height='100'/>" + axis + "</svg>" +
        "<div class='readout'><span>sample every <b>" + (dt >= 1 ? dt.toFixed(2) + " µs" : (dt * 1000).toFixed(1) + " ns") + "</b></span><span>samples per UART bit <b>" + per.toFixed(1) + "</b></span>" +
        "<span>decoded <b>" + (dec === null ? "nothing" : "0x" + dec.toString(16).padStart(2, "0") + (dec >= 32 && dec < 127 ? " '" + String.fromCharCode(dec) + "'" : "")) + "</b> (sent 0x46 'F')</span><span>300 ns glitch <b>" + (glSeen ? "seen" : "missed") + "</b></span></div>" +
        "<div class='verdict " + (dec === BYTE && glSeen ? "ok" : dec === BYTE ? "warnv" : "bad") + "'>" +
        (dec !== BYTE ? "<b>Wrong byte.</b> With " + per.toFixed(1) + " samples per bit the decoder cannot find the middle of each bit. Sample at least 4 times, better 10 times, faster than the fastest signal you want to read." :
          !glSeen ? "The byte decodes, but the glitch fell between two samples, so the analyzer shows a clean line. Move the sample phase: at this rate, seeing it is luck. To be sure of a pulse, sample faster than its width (here 300 ns: above 3.3 MS/s), or use the analyzer's glitch trigger." :
          "The byte decodes and the glitch is visible. A $10 analyzer (24 MS/s, the fx2lafw firmware that sigrok uses) does this easily; for a 50 MHz SPI bus it would not.") + "</div>";
    }
    root.appendChild(out);
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("sample rate", 0, RATES.length - 1, 1, o.r, function (v) { var f = RATES[v]; return f >= 1e6 ? f / 1e6 + " MS/s" : f / 1e3 + " kS/s"; }, function (v) { o.r = v; render(); }),
      UI.slider("sample phase", 0, 99, 1, o.ph, function (v) { return v + " % of a sample"; }, function (v) { o.ph = v; render(); })]));
    render();
  }

  function osc(root) {
    var o = { bw: 2, lead: 2 }, out = el("div");
    function step(bw, Lmm) {
      var L = Lmm * 1e-9, C = 10e-12, R = 33, tau = 1 / (2 * Math.PI * bw), dt = 5e-12, T = 40e-9;
      var i = 0, vc = 0, vs = 0, ys = [], ts = [];
      for (var t = 0; t <= T; t += dt) {
        var vin = 3.3 * Math.min(1, Math.max(0, (t - 5e-9) / 1.25e-9));     // a ramp: 10-90 % in 1 ns
        var di = (vin - R * i - vc) / L; i += di * dt; vc += i / C * dt;       // series R-L into the tip capacitance
        vs += (vc - vs) / tau * dt;                                             // the scope's bandwidth
        if (Math.round(t / dt) % 10 === 0) { ys.push(vs); ts.push(t); }
      }
      return { ts: ts, ys: ys };
    }
    function rise(r) {
      var a = null, b = null;
      for (var k = 0; k < r.ys.length; k++) { if (a === null && r.ys[k] >= 0.33) a = r.ts[k]; if (b === null && r.ys[k] >= 2.97) { b = r.ts[k]; break; } }
      return a !== null && b !== null ? (b - a) * 1e9 : null;
    }
    function render() {
      var bw = BWS[o.bw], lead = LEADS[o.lead][0], r = step(bw, lead), ideal = { ts: r.ts, ys: r.ts.map(function (t) { return 3.3 * Math.min(1, Math.max(0, (t - 5e-9) / 1.25e-9)); }) };
      var W = 900, H = 200, X0 = 40, sx = (W - X0 - 10) / 40e-9;
      function P(res) { return res.ts.map(function (t, k) { return (k ? "L" : "M") + (X0 + t * sx).toFixed(1) + " " + (176 - res.ys[k] * 34).toFixed(1); }).join(""); }
      var peak = Math.max.apply(null, r.ys), tr = rise(r), axis = "";
      for (var a = 0; a <= 40; a += 5) axis += "<text class='il-ax' x='" + (X0 + a * 1e-9 * sx) + "' y='196'>" + a + " ns</text>";
      out.innerHTML = "<svg class='slk' viewBox='0 0 " + W + " " + H + "' width='100%' role='img' aria-label='A 1 ns edge as the oscilloscope shows it'>" +
        "<line class='e' x1='" + X0 + "' x2='" + W + "' y1='63.8' y2='63.8'/><text x='2' y='68'>3.3</text><line class='e' x1='" + X0 + "' x2='" + W + "' y1='176' y2='176'/><text x='2' y='180'>0</text>" +
        "<path class='sc-ideal' d='" + P(ideal) + "'/><path class='w' d='" + P(r) + "'/>" + axis + "</svg>" +
        "<div class='readout'><span>rise time on screen <b>" + (tr ? tr.toFixed(2) + " ns" : "-") + "</b> (real 1.00 ns)</span><span>overshoot <b>" + Math.max(0, (peak / 3.3 - 1) * 100).toFixed(0) + " %</b></span>" +
        "<span>0.35 / bandwidth <b>" + (0.35 / bw * 1e9).toFixed(2) + " ns</b></span><span>ground-lead resonance <b>" + (1 / (2 * Math.PI * Math.sqrt(lead * 1e-9 * 10e-12)) / 1e6).toFixed(0) + " MHz</b></span></div>" +
        "<div class='verdict " + (tr && tr < 1.5 && peak < 3.3 * 1.15 ? "ok" : "warnv") + "'>" +
        (peak > 3.3 * 1.15 ? "<b>The ringing is not on the board.</b> The ground lead and the probe's capacitance form a resonant circuit, and a fast edge makes it ring. Use the spring tip that came with the probe, and you measure the board again." + (tr && tr > 1.5 ? " (The rise time shown is wrong too: the overshoot crosses 90 % early.)" : "") :
          tr && tr > 1.5 ? "The edge looks slower than it is: the scope's own rise time (about 0.35 / bandwidth) adds to the signal's, roughly as the root of the sum of squares. For edges, choose a scope whose bandwidth is 3 to 5 times 0.35 / rise time." :
          "A faithful picture: enough bandwidth, and a short ground connection. The grey line is the real edge.") + "</div>";
    }
    root.appendChild(out);
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("scope bandwidth", 0, BWS.length - 1, 1, o.bw, function (v) { var b = BWS[v]; return b >= 1e9 ? b / 1e9 + " GHz" : b / 1e6 + " MHz"; }, function (v) { o.bw = v; render(); }),
      UI.slider("probe ground", 0, LEADS.length - 1, 1, o.lead, function (v) { return LEADS[v][1]; }, function (v) { o.lead = v; render(); })]));
    render();
  }

  function init(root) {
    var a = el("div"), b = el("div");
    b.style.display = "none";
    root.appendChild(el("div", { class: "simbar" }, [UI.seg([["la", "Logic analyzer: sample rate"], ["osc", "Oscilloscope: bandwidth and probe"]], "la", function (v) {
      a.style.display = v === "la" ? "" : "none"; b.style.display = v === "osc" ? "" : "none";
    })]));
    root.appendChild(a); root.appendChild(b);
    la(a); osc(b);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="scope"]').forEach(init); });
})();
