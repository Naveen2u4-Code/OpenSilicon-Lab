/* D01 · Latches and flip-flops with a live, scrolling timing diagram.
   Time advances in samples (TICK ms each). The clock is generated from the sample count. */
(function () {
  "use strict";
  var el = UI.el;
  var TICK = 40, CAP = 320;

  var DEV = {
    sr: { name: "SR latch (NOR)", inputs: ["S", "R"], clocked: false,
      eq: "Q⁺ = S + R'·Q  (S·R = 0 required)",
      table: [["S", "R", "Q⁺", ""], ["0", "0", "Q", "hold"], ["0", "1", "0", "reset"], ["1", "0", "1", "set"], ["1", "1", "–", "invalid: Q = Q' = 0"]],
      row: function (i) { return 1 + i.S * 2 + i.R; },
      v: "// cross-coupled NOR gates\nassign q  = ~(r | qn);\nassign qn = ~(s | q);" },
    dlatch: { name: "D latch (level-sensitive)", inputs: ["D"], clocked: true, clk: "EN",
      eq: "Q = D while EN = 1; hold while EN = 0",
      table: [["EN", "D", "Q", ""], ["0", "X", "Q", "hold (opaque)"], ["1", "0", "0", "transparent"], ["1", "1", "1", "transparent"]],
      row: function (i, clk) { return clk ? 2 + i.D : 1; },
      v: "always @* \n  if (en) q = d;   // infers a latch" },
    dff: { name: "D flip-flop (rising edge)", inputs: ["D"], clocked: true, clk: "CLK",
      eq: "Q⁺ = D  (sampled at the rising edge only)",
      table: [["CLK", "D", "Q⁺", ""], ["↑", "0", "0", "capture"], ["↑", "1", "1", "capture"], ["0/1/↓", "X", "Q", "hold"]],
      row: function (i, clk, edge) { return edge ? 1 + i.D : 3; },
      v: "always @(posedge clk)\n  q <= d;" },
    jk: { name: "JK flip-flop", inputs: ["J", "K"], clocked: true, clk: "CLK",
      eq: "Q⁺ = J·Q' + K'·Q",
      table: [["J", "K", "Q⁺", ""], ["0", "0", "Q", "hold"], ["0", "1", "0", "reset"], ["1", "0", "1", "set"], ["1", "1", "Q'", "toggle"]],
      row: function (i) { return 1 + i.J * 2 + i.K; },
      v: "always @(posedge clk)\n  case ({j,k})\n    2'b01: q <= 1'b0;\n    2'b10: q <= 1'b1;\n    2'b11: q <= ~q;\n    default: q <= q;\n  endcase" },
    tff: { name: "T flip-flop", inputs: ["T"], clocked: true, clk: "CLK",
      eq: "Q⁺ = T ⊕ Q",
      table: [["T", "Q⁺", ""], ["0", "Q", "hold"], ["1", "Q'", "toggle (divide by 2)"]],
      row: function (i) { return 1 + i.T; },
      v: "always @(posedge clk)\n  if (t) q <= ~q;" },
    cmp: { name: "D latch vs D flip-flop", inputs: ["D"], clocked: true, clk: "CLK",
      eq: "Same D and CLK into both: the latch follows D during the whole high phase, the flip-flop changes only at rising edges.",
      table: null,
      v: "always @* if (clk) q_latch = d;      // latch\nalways @(posedge clk) q_ff <= d;    // flip-flop" }
  };

  function init(root) {
    var dev = "dff", inputs = { S: 0, R: 0, D: 0, J: 0, K: 0, T: 1 }, q = 0, qn = 1, q2 = 0;
    var t = 0, half = 20, running = true, manual = false, mclk = 0, prevClk = 0, meta = 0, lastSR = { S: 0, R: 0 };
    var hist = [], edges = [];
    var canvas = el("canvas", { class: "wavecanvas" });
    var inBox = el("div", { class: "inrow" });
    var info = el("div", { class: "ffinfo" });
    var qLed = UI.led("Q"), qnLed = UI.led("Q'"), q2Led = UI.led("Q ff");
    var btns = {};

    function clkNow() { return manual ? mclk : (Math.floor(t / half) % 2 === 1 ? 1 : 0); }

    function buildInputs() {
      inBox.innerHTML = "";
      inBox.appendChild(el("span", { class: "inlab", text: "Inputs" }));
      btns = {};
      DEV[dev].inputs.forEach(function (n) {
        btns[n] = UI.bit({ label: n, value: inputs[n], key: n.toLowerCase(), onchange: function (v) { inputs[n] = v; renderInfo(); } });
        inBox.appendChild(btns[n]);
      });
      q2Led.style.display = dev === "cmp" ? "" : "none";
      qnLed.style.display = dev === "cmp" ? "none" : "";
      qLed.querySelector(".ledlab").textContent = dev === "cmp" ? "Q latch" : "Q";
    }

    function step() {
      var clk = clkNow(), edge = clk === 1 && prevClk === 0, d = DEV[dev];
      if (edge) edges.push(hist.length);
      var qv = q, qnv = qn;
      if (dev === "sr") {
        var S = inputs.S, R = inputs.R;
        if (meta > 0) {
          meta--;
          if (meta === 0) { q = Math.random() < 0.5 ? 1 : 0; qn = 1 - q; }
          qv = qnv = "m";
          if (S || R) meta = 0; // a driven input resolves it immediately
        }
        if (meta === 0) {
          if (S && R) { q = 0; qn = 0; }
          else if (S) { q = 1; qn = 0; }
          else if (R) { q = 0; qn = 1; }
          else if (lastSR.S && lastSR.R) { meta = 8 + Math.floor(Math.random() * 12); } // both released together: race
          qv = meta ? "m" : q; qnv = meta ? "m" : qn;
        }
        lastSR = { S: S, R: R };
      } else if (dev === "dlatch") {
        if (clk) q = inputs.D; qn = 1 - q; qv = q; qnv = qn;
      } else if (dev === "cmp") {
        if (clk) q = inputs.D;
        if (edge) q2 = inputs.D;
        qv = q; qnv = q2;
      } else if (edge) {
        if (dev === "dff") q = inputs.D;
        else if (dev === "jk") q = inputs.J && inputs.K ? 1 - q : inputs.J ? 1 : inputs.K ? 0 : q;
        else if (dev === "tff") q = inputs.T ? 1 - q : q;
        qn = 1 - q; qv = q; qnv = qn;
      } else { qv = q; qnv = qn; }

      var rec = { clk: clk, q: qv, qn: qnv, edge: edge };
      d.inputs.forEach(function (n) { rec[n] = inputs[n]; });
      hist.push(rec);
      if (hist.length > CAP) {
        hist.shift();
        edges = edges.map(function (e) { return e - 1; }).filter(function (e) { return e >= 0; });
      }
      prevClk = clk; t++;
      qLed.set(qv === "m" ? "x" : qv);
      qnLed.set(qnv === "m" ? "x" : qnv);
      q2Led.set(q2);
      if (edge || dev === "sr" || dev === "dlatch") renderInfo(edge);
    }

    function draw() {
      var d = DEV[dev], sig = [];
      if (d.clocked) sig.push({ name: d.clk, values: hist.map(function (h) { return h.clk; }), color: Wave.css("--ink-2") });
      d.inputs.forEach(function (n) { sig.push({ name: n, values: hist.map(function (h) { return h[n]; }), color: Wave.css("--analog") }); });
      if (dev === "cmp") {
        sig.push({ name: "Q latch", values: hist.map(function (h) { return h.q; }) });
        sig.push({ name: "Q ff", values: hist.map(function (h) { return h.qn; }), color: Wave.css("--ok") });
      } else {
        sig.push({ name: "Q", values: hist.map(function (h) { return h.q; }) });
        sig.push({ name: "Q'", values: hist.map(function (h) { return h.qn; }), color: Wave.css("--ok") });
      }
      Wave.draw(canvas, sig, { capacity: CAP, edges: d.clocked && dev !== "dlatch" ? edges : null, labelW: 70 });
    }

    function renderInfo(edge) {
      var d = DEV[dev], tbl = "";
      if (d.table) {
        var r = dev === "sr" ? d.row(inputs) : d.row(inputs, clkNow(), edge);
        tbl = "<table class='tt'>" + d.table.map(function (row, i) {
          var tag = i === 0 ? "th" : "td";
          return "<tr class='" + (i === r ? "cur" : "") + "'>" + row.map(function (c) { return "<" + tag + ">" + c + "</" + tag + ">"; }).join("") + "</tr>";
        }).join("") + "</table>";
      }
      var warn = "";
      if (dev === "sr" && inputs.S && inputs.R) warn = "<p class='warnline'>S = R = 1: both outputs are forced to 0, so Q' is no longer the complement of Q. Release S and R together to see the race.</p>";
      if (dev === "sr" && meta > 0) warn = "<p class='warnline'>Race! Both inputs were released together; the latch is metastable and will settle to a random value.</p>";
      info.innerHTML = "<h4>" + d.name + "</h4><p><b>Characteristic equation:</b> " + d.eq + "</p>" + tbl + "<pre class='mini'>" + d.v + "</pre>";
      if (warn) info.insertAdjacentHTML("afterbegin", warn);
    }

    var loop = null;
    function play() {
      if (loop) return;
      loop = setInterval(function () { step(); draw(); }, TICK);
    }
    function stop() { clearInterval(loop); loop = null; }
    UI.onVisible(root, function (vis) { if (vis && running) play(); else stop(); });

    var devSel = el("select", { class: "search", style: "flex:0;min-width:210px" });
    Object.keys(DEV).forEach(function (k) { devSel.appendChild(el("option", { value: k, text: DEV[k].name, selected: k === dev })); });
    devSel.addEventListener("change", function () { dev = devSel.value; q = 0; qn = 1; q2 = 0; meta = 0; hist = []; edges = []; buildInputs(); renderInfo(); });

    var pauseBtn = el("button", { type: "button", class: "btn small", text: "Pause" });
    pauseBtn.addEventListener("click", function () {
      running = !running; pauseBtn.textContent = running ? "Pause" : "Run";
      if (running) play(); else stop();
    });
    var manualBtn = UI.bit({ label: "Manual CLK", value: 0, onchange: function (v) { manual = !!v; mclk = 0; clkBtn.disabled = !manual; } });
    var clkBtn = el("button", { type: "button", class: "btn small", text: "Toggle CLK (C)", disabled: true, onclick: function () { mclk ^= 1; } });
    var spd = UI.slider("Clock period", 10, 80, 2, half * 2, function (v) { return (v * TICK / 1000).toFixed(2) + " s"; }, function (v) { half = v / 2; });

    var keymap = { c: function () { if (manual) mclk ^= 1; }, " ": function () { pauseBtn.click(); } };
    ["s", "r", "d", "j", "k", "t"].forEach(function (k) { keymap[k] = function () { var n = k.toUpperCase(); if (btns[n]) btns[n].set(!btns[n].get()); }; });
    UI.keys(root, keymap);

    root.appendChild(el("div", { class: "simbar" }, [devSel, pauseBtn, manualBtn, clkBtn, el("div", { class: "controls", style: "margin:0;min-width:200px" }, [spd])]));
    root.appendChild(el("div", { class: "simbar" }, [inBox, el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Outputs" }), qLed, qnLed, q2Led])]));
    root.appendChild(canvas);
    root.appendChild(el("p", { class: "simnote", text: "Toggle inputs with the buttons or keys (D, J, K, T, S, R). Dotted lines mark rising clock edges. Space pauses." }));
    root.appendChild(info);
    buildInputs(); renderInfo();
    for (var i = 0; i < 60; i++) step();
    draw();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="flipflops"]').forEach(init);
  });
})();
