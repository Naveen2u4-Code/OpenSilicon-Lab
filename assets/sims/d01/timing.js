/* D01 · Setup and hold: (1) drag the data edge across the clock's capture window,
   (2) register-to-register path: setup/hold slack and maximum clock frequency. */
(function () {
  "use strict";
  var el = UI.el;
  function css(n) { return Wave.css(n); }
  function setup(canvas) {
    var dpr = window.devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    var c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.font = "12px " + css("--mono"); c.textBaseline = "middle";
    return { c: c, W: W, H: H };
  }

  /* ---------------- capture window ---------------- */
  function windowSim(root) {
    var p = { td: -1.6, tsu: 0.6, th: 0.3, tcq: 0.5 }, roll = Math.random(), roll2 = Math.random();
    var T0 = -4, T1 = 5, L = 60, R = 16;
    var canvas = el("canvas", { class: "plotcanvas", style: "height:230px;cursor:ew-resize" });
    var verdict = el("div");

    function X(t, W) { return L + ((t - T0) / (T1 - T0)) * (W - L - R); }
    function draw() {
      var g = setup(canvas), c = g.c, W = g.W;
      var rows = { clk: 40, d: 105, q: 170 }, hh = 18;
      var ink = css("--ink-2"), acc = css("--digital"), ok = css("--ok"), bad = "#d64545", meta = css("--warn");
      // window band
      var viol = p.td >= -p.tsu && p.td <= p.th;
      c.fillStyle = viol ? bad : ok; c.globalAlpha = 0.12;
      c.fillRect(X(-p.tsu, W), 12, X(p.th, W) - X(-p.tsu, W), g.H - 34); c.globalAlpha = 1;
      c.fillStyle = ink; c.textAlign = "center";
      c.fillText("t_su", (X(-p.tsu, W) + X(0, W)) / 2, 18);
      c.fillText("t_h", (X(0, W) + X(p.th, W)) / 2, 18);
      // axis
      c.strokeStyle = css("--line"); c.lineWidth = 1;
      for (var t = T0; t <= T1; t++) {
        c.beginPath(); c.moveTo(X(t, W), g.H - 22); c.lineTo(X(t, W), g.H - 17); c.stroke();
        c.fillText(t + " ns", X(t, W), g.H - 8);
      }
      c.setLineDash([3, 3]); c.strokeStyle = ink;
      c.beginPath(); c.moveTo(X(0, W), 12); c.lineTo(X(0, W), g.H - 22); c.stroke(); c.setLineDash([]);
      // labels
      c.textAlign = "right"; c.fillStyle = ink;
      c.fillText("CLK", L - 10, rows.clk); c.fillText("D", L - 10, rows.d); c.fillText("Q", L - 10, rows.q);
      function trace(y, segs, color) { // segs: [[t, level]...]
        var ly = 0;
        c.strokeStyle = color; c.lineWidth = 2; c.beginPath();
        segs.forEach(function (s, i) {
          var x = X(s[0], W), yy = y + (s[1] ? -hh : hh);
          if (i === 0) c.moveTo(x, yy); else { c.lineTo(x, ly); c.lineTo(x, yy); }
          ly = yy;
        });
        c.lineTo(X(T1, W), ly); c.stroke();
      }
      trace(rows.clk, [[T0, 0], [0, 1], [4, 0]], ink);
      trace(rows.d, [[T0, 0], [p.td, 1]], css("--analog"));
      // data edge handle
      c.fillStyle = css("--analog"); c.beginPath(); c.arc(X(p.td, W), rows.d, 6, 0, 2 * Math.PI); c.fill();

      var text;
      if (!viol) {
        var captured = p.td < -p.tsu ? 1 : 0;
        trace(rows.q, captured ? [[T0, 0], [p.tcq, 1]] : [[T0, 0]], acc);
        text = captured
          ? "<div class='verdict ok'>Setup met: D changed " + (-p.tsu - p.td).toFixed(2) + " ns before the setup window. The new value 1 is captured; Q rises t<sub>cq</sub> = " + p.tcq + " ns after the edge.</div>"
          : "<div class='verdict ok'>Hold met: D changed " + (p.td - p.th).toFixed(2) + " ns after the hold window closed. The old value 0 is kept, which is correct: the new data belongs to the next clock edge.</div>";
      } else {
        var half = (p.tsu + p.th) / 2, mid = (p.th - p.tsu) / 2;
        var closeness = 1 - Math.min(1, Math.abs(p.td - mid) / Math.max(half, 0.01));
        var tres = 0.4 + roll * 1.2 + closeness * 2.2;
        var final = roll2 < 0.5 ? 0 : 1, tm0 = p.tcq * 0.7, tm1 = Math.min(T1 - 0.2, p.tcq + tres);
        c.fillStyle = meta; c.globalAlpha = 0.3;
        c.fillRect(X(tm0, W), rows.q - hh, X(tm1, W) - X(tm0, W), 2 * hh); c.globalAlpha = 1;
        c.strokeStyle = meta; c.lineWidth = 2; c.beginPath();
        c.moveTo(X(T0, W), rows.q + hh); c.lineTo(X(tm0, W), rows.q + hh);
        // wobbly metastable trace hovering near VDD/2
        for (var k = 0; k <= 40; k++) {
          var tt = tm0 + (k / 40) * (tm1 - tm0);
          c.lineTo(X(tt, W), rows.q + Math.sin(k * 1.7 + roll * 6) * (k / 40) * hh * 0.5 * (final ? -1 : 1));
        }
        c.lineTo(X(tm1, W), rows.q + (final ? -hh : hh)); c.lineTo(X(T1, W), rows.q + (final ? -hh : hh)); c.stroke();
        c.fillStyle = meta; c.textAlign = "left"; c.fillText("metastable", X(tm0, W) + 4, rows.q - hh - 8);
        text = "<div class='verdict bad'>" + (p.td < 0 ? "Setup" : "Hold") + " violation: D changed " + Math.abs(p.td).toFixed(2) + " ns " + (p.td < 0 ? "before" : "after") +
          " the edge, inside the window. Q goes metastable, needs " + tres.toFixed(2) + " ns extra to resolve, and settles to a <b>random</b> value (" + final + " this time). Press <i>Run again</i>: the result changes.</div>";
      }
      verdict.innerHTML = text;
    }

    function fromPointer(e) {
      var r = canvas.getBoundingClientRect();
      var t = T0 + ((e.clientX - r.left - L) / (r.width - L - R)) * (T1 - T0);
      p.td = Math.max(-3.5, Math.min(3.5, Math.round(t * 20) / 20));
      tdS.input.value = p.td; tdS.refresh(); draw();
    }
    var drag = false;
    canvas.addEventListener("pointerdown", function (e) { drag = true; canvas.setPointerCapture(e.pointerId); fromPointer(e); });
    canvas.addEventListener("pointermove", function (e) { if (drag) fromPointer(e); });
    canvas.addEventListener("pointerup", function () { drag = false; roll = Math.random(); roll2 = Math.random(); draw(); });

    var f = function (v) { return v.toFixed(2) + " ns"; };
    var tdS = UI.slider("D changes at (vs edge)", -3.5, 3.5, 0.05, p.td, f, function (v) { p.td = v; draw(); });
    var controls = el("div", { class: "controls" }, [
      tdS,
      UI.slider("Setup time t_su", 0.1, 1.5, 0.05, p.tsu, f, function (v) { p.tsu = v; draw(); }),
      UI.slider("Hold time t_h", 0, 1, 0.05, p.th, f, function (v) { p.th = v; draw(); }),
      UI.slider("Clock-to-Q t_cq", 0.1, 1.2, 0.05, p.tcq, f, function (v) { p.tcq = v; draw(); })
    ]);
    root.appendChild(el("p", { class: "simnote", text: "Drag the orange dot (the moment D changes) across the clock edge at 0 ns." }));
    root.appendChild(canvas);
    root.appendChild(controls);
    root.appendChild(el("div", { class: "btnrow" }, [el("button", { type: "button", class: "btn small", text: "Run again", onclick: function () { roll = Math.random(); roll2 = Math.random(); draw(); } })]));
    root.appendChild(verdict);
    window.addEventListener("resize", draw);
    draw();
  }

  /* ---------------- reg-to-reg path ---------------- */
  function pathSim(root) {
    var p = { T: 4, tcq: 0.4, tpd: 2.8, tcd: 0.3, tsu: 0.3, th: 0.2, skew: 0 };
    var canvas = el("canvas", { class: "plotcanvas", style: "height:200px" });
    var out = el("div");
    function draw() {
      var g = setup(canvas), c = g.c, W = g.W, L = 92, R = 16;
      var tmax = Math.max(p.T + p.skew, p.tcq + p.tpd) + 0.8;
      function X(t) { return L + ((t + 0.3) / (tmax + 0.3)) * (W - L - R); }
      var ok = css("--ok"), bad = "#d64545", ink = css("--ink-2"), acc = css("--digital"), ana = css("--analog");
      var arrival = p.tcq + p.tpd, required = p.T + p.skew - p.tsu, sslack = required - arrival;
      var harr = p.tcq + p.tcd, hreq = p.skew + p.th, hslack = harr - hreq;
      // clock edges
      [[0, "launch edge"], [p.T + p.skew, "capture edge"]].forEach(function (e) {
        c.strokeStyle = ink; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(X(e[0]), 14); c.lineTo(X(e[0]), g.H - 24); c.stroke(); c.setLineDash([]);
        c.fillStyle = ink; c.textAlign = "center"; c.fillText(e[1], X(e[0]), 8 + (e[0] ? 0 : 0));
      });
      function bar(y, t0, t1, color, label) {
        c.fillStyle = color; c.globalAlpha = 0.85; c.fillRect(X(t0), y - 11, Math.max(1, X(t1) - X(t0)), 22); c.globalAlpha = 1;
        if (X(t1) - X(t0) > 40) { c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(label, (X(t0) + X(t1)) / 2, y); }
      }
      function marker(y, t, color, label, above) {
        c.strokeStyle = color; c.lineWidth = 3; c.beginPath(); c.moveTo(X(t), y - 18); c.lineTo(X(t), y + 18); c.stroke(); c.lineWidth = 1;
        c.fillStyle = color; c.textAlign = "center"; c.fillText(label, X(t), above ? y - 26 : y + 28);
      }
      var y1 = 58, y2 = 140;
      c.fillStyle = ink; c.textAlign = "right"; c.fillText("Setup check", L - 10, y1); c.fillText("Hold check", L - 10, y2);
      bar(y1, 0, p.tcq, acc, "t_cq"); bar(y1, p.tcq, arrival, ana, "t_pd max");
      c.fillStyle = sslack >= 0 ? ok : bad; c.globalAlpha = 0.25;
      c.fillRect(Math.min(X(arrival), X(required)), y1 - 16, Math.abs(X(required) - X(arrival)), 32); c.globalAlpha = 1;
      marker(y1, required, sslack >= 0 ? ok : bad, "required");
      bar(y2, 0, p.tcq, acc, "t_cq"); bar(y2, p.tcq, harr, ana, "t_cd");
      c.fillStyle = hslack >= 0 ? ok : bad; c.globalAlpha = 0.25;
      c.fillRect(Math.min(X(harr), X(hreq)), y2 - 16, Math.abs(X(hreq) - X(harr)), 32); c.globalAlpha = 1;
      marker(y2, hreq, hslack >= 0 ? ok : bad, "hold limit", true);
      // axis
      c.fillStyle = ink; c.strokeStyle = css("--line");
      for (var t = 0; t <= tmax; t += tmax > 8 ? 2 : 1) { c.textAlign = "center"; c.fillText(t + " ns", X(t), g.H - 8); }

      var fmax = 1000 / (p.tcq + p.tpd + p.tsu - p.skew);
      out.innerHTML =
        "<table class='kv'>" +
        "<tr><th>Setup slack</th><td>(T<sub>clk</sub> + skew − t<sub>su</sub>) − (t<sub>cq</sub> + t<sub>pd</sub>) = (" + p.T + " + " + p.skew + " − " + p.tsu + ") − (" + p.tcq + " + " + p.tpd + ") = <b class='" + (sslack >= 0 ? "okline" : "warnline") + "'>" + sslack.toFixed(2) + " ns</b></td></tr>" +
        "<tr><th>Hold slack</th><td>(t<sub>cq</sub> + t<sub>cd</sub>) − (t<sub>h</sub> + skew) = (" + p.tcq + " + " + p.tcd + ") − (" + p.th + " + " + p.skew + ") = <b class='" + (hslack >= 0 ? "okline" : "warnline") + "'>" + hslack.toFixed(2) + " ns</b></td></tr>" +
        "<tr><th>Clock</th><td>" + (1000 / p.T).toFixed(0) + " MHz now; maximum f = 1 / (t<sub>cq</sub> + t<sub>pd</sub> + t<sub>su</sub> − skew) = <b>" + (fmax > 0 ? fmax.toFixed(0) + " MHz" : "∞") + "</b></td></tr>" +
        "</table>" +
        "<p class='simnote'>" + (sslack < 0 ? "<b>Setup fails:</b> slow the clock, shorten the logic (pipeline it, D05) or use faster cells. " : "") +
        (hslack < 0 ? "<b>Hold fails:</b> the clock period cannot fix it. Add delay (buffers) on the short path or reduce skew. " : "") +
        "Positive skew (capture clock later) helps setup but hurts hold. Module D16 does this with OpenSTA on a real design.</p>";
    }
    var f = function (v) { return v.toFixed(2) + " ns"; };
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("Clock period T_clk", 1, 10, 0.1, p.T, f, function (v) { p.T = v; draw(); }),
      UI.slider("Clock-to-Q t_cq", 0.1, 1, 0.05, p.tcq, f, function (v) { p.tcq = v; draw(); }),
      UI.slider("Logic delay, max t_pd", 0.2, 9, 0.1, p.tpd, f, function (v) { p.tpd = v; draw(); }),
      UI.slider("Logic delay, min t_cd", 0, 3, 0.05, p.tcd, f, function (v) { p.tcd = v; draw(); }),
      UI.slider("Setup t_su", 0.05, 1, 0.05, p.tsu, f, function (v) { p.tsu = v; draw(); }),
      UI.slider("Hold t_h", 0, 1.5, 0.05, p.th, f, function (v) { p.th = v; draw(); }),
      UI.slider("Clock skew", -1, 1, 0.05, p.skew, f, function (v) { p.skew = v; draw(); })
    ]));
    root.appendChild(canvas);
    root.appendChild(out);
    window.addEventListener("resize", draw);
    draw();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="setuphold"]').forEach(windowSim);
    document.querySelectorAll('[data-sim="regpath"]').forEach(pathSim);
  });
})();
