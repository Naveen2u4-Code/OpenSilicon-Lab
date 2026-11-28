/* D01 · Sequential circuits: counters and shift registers with a live timing diagram. */
(function () {
  "use strict";
  var el = UI.el;
  var TICK = 50, CAP = 240;

  var MODES = {
    up: { name: "4-bit up counter", next: function (q) { return (q + 1) & 15; }, v: "always @(posedge clk or negedge rst_n)\n  if (!rst_n) q <= 4'd0;\n  else        q <= q + 4'd1;" },
    down: { name: "4-bit down counter", next: function (q) { return (q + 15) & 15; }, v: "always @(posedge clk or negedge rst_n)\n  if (!rst_n) q <= 4'd0;\n  else        q <= q - 4'd1;" },
    modn: { name: "Mod-N counter", next: function (q, s) { return q + 1 >= s.N ? 0 : q + 1; }, v: "always @(posedge clk or negedge rst_n)\n  if (!rst_n)          q <= 4'd0;\n  else if (q == N - 1) q <= 4'd0;\n  else                 q <= q + 4'd1;" },
    ring: { name: "Ring counter", reset: 1, next: function (q) { return ((q << 1) | (q >> 3)) & 15; }, v: "// reset loads 4'b0001\nalways @(posedge clk or negedge rst_n)\n  if (!rst_n) q <= 4'b0001;\n  else        q <= {q[2:0], q[3]};" },
    johnson: { name: "Johnson (twisted-ring) counter", next: function (q) { return ((q << 1) | ((q >> 3) ^ 1)) & 15; }, v: "always @(posedge clk or negedge rst_n)\n  if (!rst_n) q <= 4'b0000;\n  else        q <= {q[2:0], ~q[3]};" },
    sipo: { name: "Shift register (serial in)", next: function (q, s) { return ((q << 1) | s.sin) & 15; }, v: "always @(posedge clk)\n  q <= {q[2:0], serial_in};   // shift left, new bit enters at Q0" },
    lfsr: { name: "4-bit LFSR (x⁴ + x³ + 1)", reset: 1, next: function (q) { return ((q << 1) | (((q >> 3) ^ (q >> 2)) & 1)) & 15; }, v: "// maximal-length: 15 states, used for test patterns (DFT) and scramblers\nalways @(posedge clk or negedge rst_n)\n  if (!rst_n) q <= 4'b0001;\n  else        q <= {q[2:0], q[3] ^ q[2]};" }
  };

  function init(root) {
    var mode = "up", s = { N: 10, sin: 1 }, q = 0, t = 0, half = 6, running = true, prevClk = 0;
    var hist = [], edges = [], loop = null;
    var canvas = el("canvas", { class: "wavecanvas" });
    var leds = [3, 2, 1, 0].map(function (i) { return UI.led("Q" + i); });
    var big = el("div", { class: "bigexpr" });
    var seq = el("div", { class: "seqlist" });
    var code = el("pre", { class: "mini" });
    var extra = el("div", { class: "inrow" });

    function sequence() { // states visited from reset
      var m = MODES[mode], st = m.reset || 0, list = [st], seen = {};
      seen[st] = 1;
      for (var i = 0; i < 20; i++) { st = m.next(st, s); if (seen[st]) break; seen[st] = 1; list.push(st); }
      return list;
    }
    function reset() { q = MODES[mode].reset || 0; hist = []; edges = []; t = 0; prevClk = 0; show(); }
    function b4(v) { return v.toString(2).padStart(4, "0"); }

    function show() {
      leds.forEach(function (l, k) { l.set((q >> (3 - k)) & 1); });
      big.innerHTML = "Q = " + b4(q) + "<sub>2</sub> = " + q;
      var list = mode === "sipo" ? null : sequence();
      seq.innerHTML = list
        ? "<span class='muted'>State sequence (" + list.length + " states): </span>" + list.map(function (x) { return "<span class='st" + (x === q ? " cur" : "") + "'>" + b4(x) + "</span>"; }).join("<span class='arr'>→</span>") + "<span class='arr'>↺</span>"
        : "<span class='muted'>Each clock edge shifts Q left by one place and loads the serial input into Q0. After 4 edges, a 4-bit word has entered serially and can be read in parallel (serial-to-parallel conversion, as in a UART or SPI receiver).</span>";
    }

    function step() {
      var clk = Math.floor(t / half) % 2 === 1 ? 1 : 0;
      if (clk && !prevClk) { q = MODES[mode].next(q, s); edges.push(hist.length); show(); }
      hist.push({ clk: clk, q: q, sin: s.sin });
      if (hist.length > CAP) { hist.shift(); edges = edges.map(function (e) { return e - 1; }).filter(function (e) { return e >= 0; }); }
      prevClk = clk; t++;
    }
    function draw() {
      var sig = [{ name: "CLK", values: hist.map(function (h) { return h.clk; }), color: Wave.css("--ink-2") }];
      if (mode === "sipo") sig.push({ name: "SIN", values: hist.map(function (h) { return h.sin; }), color: Wave.css("--analog") });
      for (var i = 0; i < 4; i++) (function (i) { sig.push({ name: "Q" + i, values: hist.map(function (h) { return (h.q >> i) & 1; }) }); })(i);
      sig.push({ name: "Q[3:0]", bus: true, values: hist.map(function (h) { return mode === "up" || mode === "down" || mode === "modn" ? h.q : b4(h.q); }), color: Wave.css("--ok") });
      Wave.draw(canvas, sig, { capacity: CAP, edges: edges, rowH: 30 });
    }

    function buildExtra() {
      extra.innerHTML = "";
      if (mode === "modn") extra.appendChild(el("div", { class: "controls", style: "margin:0;min-width:220px" }, [
        UI.slider("N (modulus)", 2, 16, 1, s.N, function (v) { return String(v); }, function (v) { s.N = v; if (q >= v) q = 0; show(); })]));
      if (mode === "sipo") extra.appendChild(UI.bit({ label: "Serial in", value: s.sin, key: "i", onchange: function (v) { s.sin = v; } }));
      code.textContent = MODES[mode].v;
    }

    function play() { if (!loop) loop = setInterval(function () { step(); draw(); }, TICK); }
    function stop() { clearInterval(loop); loop = null; }
    UI.onVisible(root, function (vis) { if (vis && running) play(); else stop(); });

    var sel = el("select", { class: "search", style: "flex:0;min-width:230px" });
    Object.keys(MODES).forEach(function (k) { sel.appendChild(el("option", { value: k, text: MODES[k].name })); });
    sel.addEventListener("change", function () { mode = sel.value; buildExtra(); reset(); });
    var pauseBtn = el("button", { type: "button", class: "btn small", text: "Pause", onclick: function () {
      running = !running; pauseBtn.textContent = running ? "Pause" : "Run"; if (running) play(); else stop();
    } });
    var stepBtn = el("button", { type: "button", class: "btn small", text: "Single clock", onclick: function () {
      var target = t + (half * 2 - (t % (half * 2))); // run to the next full period
      while (t < target) step();
      draw();
    } });
    var resetBtn = el("button", { type: "button", class: "btn small", text: "Reset", onclick: function () { reset(); draw(); } });
    var spd = UI.slider("Clock period", 4, 40, 2, half * 2, function (v) { return (v * TICK / 1000).toFixed(1) + " s"; }, function (v) { half = v / 2; });

    root.appendChild(el("div", { class: "simbar" }, [sel, pauseBtn, stepBtn, resetBtn, el("div", { class: "controls", style: "margin:0;min-width:200px" }, [spd])]));
    root.appendChild(el("div", { class: "simbar" }, [el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Outputs" })].concat(leds)), big, extra]));
    root.appendChild(seq);
    root.appendChild(canvas);
    root.appendChild(el("p", { class: "simnote", html: "In the up counter, Q0 toggles every clock, Q1 every 2, Q2 every 4, Q3 every 8: each output divides the clock frequency by 2, 4, 8, 16." }));
    root.appendChild(code);
    buildExtra(); reset();
    for (var i = 0; i < 80; i++) step();
    draw();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="counters"]').forEach(init);
  });
})();
