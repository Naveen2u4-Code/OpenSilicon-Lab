/* F04 · ILA trigger explorer: one press of a bouncing button, and the lab's logic analyzer
   (rtl/ila.sv) set up to catch it. Choose the trigger, the history, the depth and the sample rate,
   and see what lands in the buffer. Times are scaled: the debounce is 125 us, not 10 ms. */
(function () {
  "use strict";
  var el = UI.el;
  var N = 40000, CLK_US = 1 / 12, DB = 1500;
  // The button: down at 6000 clocks, up at 22000, each with a burst of bounces (fixed, so every
  // visitor sees the same press). Gaps between bounces 4 to 400 clocks; one very short glitch.
  var EDGES = [6000, 6090, 6140, 6146, 6220, 6600, 6605,
               22000, 22300, 22340, 22720, 22760, 22762, 23100];
  function raw(t) { var v = 1; for (var i = 0; i < EDGES.length && EDGES[i] <= t; i++) v ^= 1; return v; }
  function trace(debounce) {
    var P = { btn_n: new Uint8Array(N), btn_s: new Uint8Array(N), btn_use: new Uint8Array(N), press: new Uint8Array(N), count: new Uint8Array(N) };
    var s1 = 1, s2 = 1, use = 1, db = 0, prev = 1, cnt = 0;
    for (var t = 0; t < N; t++) {
      var r = raw(t);
      P.btn_n[t] = r; P.btn_s[t] = s2; P.btn_use[t] = use; P.count[t] = cnt;
      var press = prev && !use ? 1 : 0; P.press[t] = press;
      // the flip-flops, at the clock edge that ends cycle t
      var nuse = use;
      if (debounce) { if (s2 === use) db = 0; else if (db === DB) { nuse = s2; db = 0; } else db++; }
      else nuse = r;
      prev = use; if (press) cnt++;
      s2 = s1; s1 = r; use = nuse;
    }
    return P;
  }
  var NAMES = ["btn_n", "btn_s", "btn_use", "press", "count"];
  var TRIG = {
    btn_fall: ["btn_n falls (the lab)", function (P, t) { return P.btn_n[t] === 0; }, true],
    btn_low: ["btn_n is 0 (level)", function (P, t) { return P.btn_n[t] === 0; }, false],
    use_fall: ["btn_use falls", function (P, t) { return P.btn_use[t] === 0; }, true],
    press: ["press is 1", function (P, t) { return P.press[t] === 1; }, false],
    cnt2: ["count == 2", function (P, t) { return P.count[t] === 2; }, false],
    rise: ["btn_n rises", function (P, t) { return P.btn_n[t] === 1; }, true],
    now: ["mask 0: at once", function () { return true; }, false]
  };

  function capture(P, o) {
    var depth = o.depth, pre = Math.round(o.pre / 100 * (depth - 1)), div = o.div;
    var st = pre ? "PRE" : "WAIT", cnt = 0, prevHit = true, buf = [], trigT = null, ignored = 0, doneT = null, postLeft = 0, f = TRIG[o.trig];
    for (var t = o.arm; t < N; t += div) {
      var hit = f[1](P, t), trig = hit && (!f[2] || !prevHit);
      buf.push(t); if (buf.length > depth) buf.shift();
      if (st === "PRE") { if (trig) ignored++; cnt++; if (cnt === pre) st = "WAIT"; }
      else if (st === "WAIT" && trig) { trigT = t; postLeft = depth - 1 - pre; if (!postLeft) { doneT = t; break; } st = "POST"; }
      else if (st === "POST") { postLeft--; if (!postLeft) { doneT = t; break; } }
      prevHit = hit;
    }
    return { buf: buf, trigT: trigT, doneT: doneT, pre: pre, ignored: ignored, st: doneT !== null ? "DONE" : st };
  }

  function init(root) {
    var o = { trig: "btn_fall", depth: 256, pre: 12, div: 4, arm: 0, deb: 0 };
    var out = el("div");
    function render() {
      var P = trace(o.deb), c = capture(P, o), W = 900, X0 = 70;
      // ---------------- the whole press, as it really happened
      function X(t) { return X0 + t / N * (W - X0 - 10); }
      var h = "", rows = ["btn_n", "btn_use", "count"];
      if (c.buf.length) h += "<rect class='il-win' x='" + X(c.buf[0]) + "' y='4' width='" + Math.max(2, X(c.buf[c.buf.length - 1] + o.div) - X(c.buf[0])) + "' height='" + (rows.length * 34 + 6) + "'/>";
      h += "<line class='il-arm' x1='" + X(o.arm) + "' x2='" + X(o.arm) + "' y1='2' y2='" + (rows.length * 34 + 14) + "'/><text class='il-armt' x='" + (X(o.arm) + 3) + "' y='" + (rows.length * 34 + 24) + "'>armed</text>";
      rows.forEach(function (n, k) {
        var y = 10 + k * 34, d = "", a = P[n];
        if (n === "count") {
          var last = -1, labs = [];
          for (var t = 0; t < N; t++) if (a[t] !== last) {
            if (labs.length && X(t) - labs[labs.length - 1][0] < 16) labs[labs.length - 1][1] = a[t];   // too close: show the later value
            else labs.push([X(t), a[t]]);
            last = a[t];
          }
          labs.forEach(function (l) { h += "<text class='il-num' x='" + (l[0] + 2) + "' y='" + (y + 16) + "'>" + l[1] + "</text>"; });
          h += "<text x='4' y='" + (y + 16) + "'>count</text>";
          return;
        }
        var v = a[0]; d = "M" + X0 + " " + (v ? y : y + 20);
        for (var t2 = 1; t2 < N; t2++) if (a[t2] !== v) { d += " H" + X(t2) + " V" + (a[t2] ? y : y + 20); v = a[t2]; }
        d += " H" + X(N);
        h += "<text x='4' y='" + (y + 15) + "'>" + n + "</text><path class='w' d='" + d + "'/>";
      });
      if (c.trigT !== null) h += "<line class='il-trig' x1='" + X(c.trigT) + "' x2='" + X(c.trigT) + "' y1='2' y2='" + (rows.length * 34 + 14) + "'/>";
      for (var ms = 0; ms <= N * CLK_US; ms += 500) h += "<text class='il-ax' x='" + X(ms / CLK_US) + "' y='" + (rows.length * 34 + 40) + "'>" + ms + " µs</text>";
      var over = "<svg class='slk' viewBox='0 0 " + W + " " + (rows.length * 34 + 46) + "' width='100%' role='img' aria-label='The whole button press, with the captured window shaded'>" + h + "</svg>";

      // ---------------- what the analyzer captured
      var cap = "";
      if (c.st !== "DONE") cap = "<div class='verdict bad'><b>No capture.</b> The analyzer is still in state " + c.st + " at the end of the trace" + (c.ignored ? ": the trigger condition came " + c.ignored + " time(s) while it was still filling its " + c.pre + " samples of history, and was ignored" : c.st === "WAIT" ? ": the condition never became true after it was armed" : "") + ". In the lab, OpenOCD would poll ILA_STATUS for ever.</div>";
      else {
        var n = c.buf.length, w = (W - X0 - 10) / n, g = "";
        NAMES.forEach(function (nm, k) {
          var y = 8 + k * 30, d = "", a = P[nm];
          if (nm === "count") {
            var last = -1;
            c.buf.forEach(function (t, i) { if (a[t] !== last) { g += "<text class='il-num' x='" + (X0 + i * w + 2) + "' y='" + (y + 15) + "'>" + a[t] + "</text>"; last = a[t]; } });
          } else {
            c.buf.forEach(function (t, i) { d += (i ? " H" + (X0 + i * w) + " V" : "M" + X0 + " ") + (a[t] ? y : y + 18); });
            d += " H" + (X0 + n * w);
            g += "<path class='w' d='" + d + "'/>";
          }
          g += "<text x='4' y='" + (y + 14) + "'>" + nm + "</text>";
        });
        g += "<line class='il-trig' x1='" + (X0 + c.pre * w) + "' x2='" + (X0 + c.pre * w) + "' y1='2' y2='" + (NAMES.length * 30 + 6) + "'/><text class='il-ax' x='" + (X0 + c.pre * w) + "' y='" + (NAMES.length * 30 + 20) + "'>trigger (sample " + c.pre + ")</text>";
        cap = "<svg class='slk' viewBox='0 0 " + W + " " + (NAMES.length * 30 + 26) + "' width='100%' role='img' aria-label='The captured samples'>" + g + "</svg>";
        // what did the samples miss?
        var t0 = c.buf[0], t1 = c.buf[n - 1] + o.div, realEdges = 0, seenEdges = 0, realPress = 0, seenPress = 0;
        for (var t = t0 + 1; t < Math.min(t1, N); t++) { if (P.btn_n[t] !== P.btn_n[t - 1]) realEdges++; if (P.press[t]) realPress++; }
        c.buf.forEach(function (t, i) { if (i && P.btn_n[t] !== P.btn_n[c.buf[i - 1]]) seenEdges++; if (P.press[t]) seenPress++; });
        var span = (t1 - t0) * CLK_US, msgs = [];
        msgs.push("The buffer covers <b>" + span.toFixed(0) + " µs</b> (" + n + " samples, one every " + o.div + " clock" + (o.div > 1 ? "s" : "") + ", " + (o.div * CLK_US * 1000).toFixed(0) + " ns).");
        if (c.ignored) msgs.push("<b>The first matching edge came while the analyzer was still filling its " + c.pre + " samples of history, and was ignored</b>: the trigger is a later bounce. Arm earlier, or keep less history.");
        if (seenEdges < realEdges) msgs.push("btn_n really changed <b>" + realEdges + "</b> times in that window; the samples show <b>" + seenEdges + "</b>. Changes shorter than a sample fall between them.");
        if (realPress && seenPress < realPress) msgs.push("The one-clock <b>press</b> pulse happened " + realPress + " time(s) and was sampled " + seenPress + " time(s). With div &gt; 1 a one-clock pulse is usually missed: probe the count instead, or sample every clock.");
        if (c.trigT !== null && P.count[N - 1] > (o.deb ? 1 : 0) && o.deb === 0) msgs.push("Count after the whole press and release: <b>" + P.count[N - 1] + "</b>, for one press. That is the bug.");
        if (o.deb && P.count[N - 1] === 1) msgs.push("With the debouncer the count goes up once, " + (DB * CLK_US).toFixed(0) + " µs after the bounces stop.");
        cap += "<div class='verdict " + (seenEdges < realEdges || c.ignored ? "warnv" : "ok") + "'>" + msgs.join(" ") + "</div>";
      }
      var bits = 8 * o.depth, blocks = Math.ceil(bits / 4096);
      out.innerHTML = "<div class='simnote' style='margin:0'>The whole press, 0 to 3.3 ms (the shaded box is what the analyzer keeps):</div>" + over +
        "<div class='simnote' style='margin:0.4rem 0 0'>What the analyzer captured, oldest sample on the left:</div>" + cap +
        "<div class='readout'><span>buffer <b>8 × " + o.depth + " = " + bits + " bits</b></span><span>iCE40 block RAMs <b>" + blocks + " of 30</b></span><span>history <b>" + c.pre + " samples</b></span><span>armed at <b>" + (o.arm * CLK_US).toFixed(0) + " µs</b></span></div>";
    }
    var trigSel = el("select", { class: "fex-mode", onchange: function () { o.trig = trigSel.value; render(); } });
    Object.keys(TRIG).forEach(function (k) { trigSel.appendChild(el("option", { value: k, text: TRIG[k][0] })); });
    function sl(k, lab, a, b, st, fmt) { return UI.slider(lab, a, b, st, o[k], fmt, function (v) { o[k] = v; render(); }); }
    var depthSl = UI.slider("depth", 6, 10, 1, 8, function (v) { return (1 << v) + " samples"; }, function (v) { o.depth = 1 << v; render(); });
    var divSl = UI.slider("one sample every", 0, 7, 1, 2, function (v) { return (1 << v) + " clock" + (v ? "s" : ""); }, function (v) { o.div = 1 << v; render(); });
    root.appendChild(el("div", { class: "simbar" }, [el("label", { class: "ck" }, ["trigger ", trigSel]),
      UI.seg([[0, "DEBOUNCE = 0"], [1, "DEBOUNCE = 1"]], 0, function (v) { o.deb = v; render(); })]));
    root.appendChild(out);
    root.appendChild(el("div", { class: "controls" }, [depthSl, sl("pre", "history before the trigger", 0, 100, 1, function (v) { return v + " %"; }), divSl,
      sl("arm", "armed at", 0, 20000, 100, function (v) { return (v * CLK_US).toFixed(0) + " µs"; })]));
    render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="ila"]').forEach(init); });
})();
