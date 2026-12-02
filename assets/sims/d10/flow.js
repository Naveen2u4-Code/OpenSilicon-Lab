/* D10 · A layered testbench, one transaction at a time: generator -> driver -> DUT -> monitor ->
   scoreboard, with the reference model beside the scoreboard. Each clock cycle is shown in five
   phases; a token carries the transaction along each arrow. Same FIFO, bugs and generators as the lab. */
(function () {
  "use strict";
  var el = UI.el, NS = "http://www.w3.org/2000/svg", hex2 = function (v) { return D10.hex2(v); };
  function S(tag, a, txt) {
    var e = document.createElementNS(NS, tag);
    Object.keys(a || {}).forEach(function (k) { e.setAttribute(k, a[k]); });
    if (txt != null) e.textContent = txt;
    return e;
  }
  // boxes: x, y, w, h
  var BX = {
    gen: [10, 10, 220, 120], drv: [330, 10, 180, 120], dut: [620, 60, 250, 180],
    mon: [330, 200, 180, 110], sb: [10, 170, 220, 140]
  };
  var PH = [
    ["gen", "drv", "1. The generator hands the next transaction to the driver (gen_q)."],
    ["drv", "dut", "2. At the falling edge the driver turns it into pin values: push, pop, wdata."],
    ["dut", "mon", "3. At the rising edge the DUT takes the inputs; the monitor records the pins, including the outputs from before the edge."],
    ["mon", "sb", "4. The monitor sends what it saw to the scoreboard (mon_q). It does not judge."],
    ["sb", "sb", "5. The scoreboard asks the reference model what should have happened and compares."]
  ];
  function centre(k) { var b = BX[k]; return [b[0] + b[2] / 2, b[1] + b[3] / 2]; }
  function edgePt(k, toward) {           // point on box k's border in the direction of box toward
    var b = BX[k], c = centre(k), t = centre(toward), dx = t[0] - c[0], dy = t[1] - c[1];
    var sx = dx ? (b[2] / 2) / Math.abs(dx) : 1e9, sy = dy ? (b[3] / 2) / Math.abs(dy) : 1e9, s = Math.min(sx, sy);
    return [c[0] + dx * s, c[1] + dy * s];
  }

  function init(root) {
    var st = { test: "directed", bug: 0, seed: 1, k: 1, ph: 0, play: false, timer: null };
    var data;
    var bar = el("div", { class: "simbar" }), bar2 = el("div", { class: "simbar" });
    bar.appendChild(UI.seg([["directed", "directed test"], ["random", "random test"]], st.test, function (v) { st.test = v; reset(); }));
    var bugSel = el("select");
    D10.BUGS.forEach(function (b) { bugSel.appendChild(el("option", { value: b[0], text: b[1] })); });
    bugSel.addEventListener("change", function () { st.bug = +bugSel.value; reset(); });
    bar.appendChild(el("label", {}, ["DUT: ", bugSel]));
    var bStep = el("button", { type: "button", class: "btn small", text: "step ▶" });
    var bCyc = el("button", { type: "button", class: "btn small", text: "next cycle ▶▶" });
    var bPlay = el("button", { type: "button", class: "btn small", text: "play" });
    var bRun = el("button", { type: "button", class: "btn small", text: "run to first mismatch" });
    var bReset = el("button", { type: "button", class: "btn small", text: "reset" });
    [bStep, bCyc, bPlay, bRun, bReset].forEach(function (b) { bar2.appendChild(b); });
    var svg = S("svg", { viewBox: "0 0 880 320", style: "width:100%;height:auto;display:block;background:var(--panel-2);border-radius:8px" });
    var info = el("div", { class: "readout" }), phase = el("p", { class: "simnote" });
    var log = el("pre", { class: "mini", style: "height:9em;overflow:auto" });
    root.appendChild(bar); root.appendChild(bar2); root.appendChild(svg); root.appendChild(info); root.appendChild(phase); root.appendChild(log);
    UI.keys(root, { n: function () { bStep.click(); } });

    // static drawing
    var defs = S("defs");
    var mk = S("marker", { id: "d10arr", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
    mk.appendChild(S("path", { d: "M0,0 L10,5 L0,10 z", fill: "#8b90a5" }));
    defs.appendChild(mk); svg.appendChild(defs);
    var arrows = {};
    PH.slice(0, 4).forEach(function (p) {
      var a = edgePt(p[0], p[1]), b = edgePt(p[1], p[0]);
      var ln = S("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: "#8b90a5", "stroke-width": 2, "marker-end": "url(#d10arr)" });
      svg.appendChild(ln); arrows[p[0]] = { a: a, b: b, ln: ln };
    });
    var lab = [["gen_q", 270, 60], ["pins", 560, 70], ["pins", 560, 250], ["mon_q", 270, 250]];
    lab.forEach(function (l) { svg.appendChild(S("text", { x: l[1], y: l[2], "text-anchor": "middle", "font-size": 12, fill: "#8b90a5" }, l[0])); });
    var boxes = {};
    var TITLE = { gen: "Generator", drv: "Driver", dut: "DUT: sync_fifo", mon: "Monitor", sb: "Scoreboard + model" };
    Object.keys(BX).forEach(function (k) {
      var b = BX[k], g = S("g");
      var r = S("rect", { x: b[0], y: b[1], width: b[2], height: b[3], rx: 10, fill: "#fff", stroke: k === "dut" ? "#5b5bd6" : "#c27a00", "stroke-width": 2 });
      g.appendChild(r);
      g.appendChild(S("text", { x: b[0] + 10, y: b[1] + 20, "font-size": 14, "font-weight": 700, fill: k === "dut" ? "#5b5bd6" : "#c27a00" }, TITLE[k]));
      var body = S("g"); g.appendChild(body);
      svg.appendChild(g); boxes[k] = { r: r, body: body, b: b };
    });
    var token = S("g", { style: "display:none" });
    var tokR = S("rect", { x: -62, y: -13, width: 124, height: 26, rx: 13, fill: "#5b5bd6" });
    var tokT = S("text", { x: 0, y: 4.5, "text-anchor": "middle", "font-size": 12, fill: "#fff", "font-family": "ui-monospace, Consolas, monospace" });
    token.appendChild(tokR); token.appendChild(tokT); svg.appendChild(token);

    function txt(k, lines, opt) {
      var bx = boxes[k], b = bx.b; bx.body.innerHTML = "";
      lines.forEach(function (l, i) {
        bx.body.appendChild(S("text", { x: b[0] + 10, y: b[1] + 42 + i * 17, "font-size": 12, fill: (opt && opt[i]) || "#1b1d2a", "font-family": "ui-monospace, Consolas, monospace" }, l));
      });
    }
    function slots(k, y, vals, label, bad) {
      var b = boxes[k].b, x0 = b[0] + 10, w = (b[2] - 20) / 8;
      boxes[k].body.appendChild(S("text", { x: x0, y: y - 5, "font-size": 11, fill: "#555a70" }, label));
      for (var i = 0; i < 8; i++) {
        var has = i < vals.length;
        boxes[k].body.appendChild(S("rect", { x: x0 + i * w, y: y, width: w - 3, height: 22, rx: 4, fill: has ? (bad ? "#f6d2d2" : "#e3e3fa") : "#f4f4fa", stroke: "#e6e7ef" }));
        if (has) boxes[k].body.appendChild(S("text", { x: x0 + i * w + (w - 3) / 2, y: y + 15, "text-anchor": "middle", "font-size": 11, "font-family": "ui-monospace, Consolas, monospace" }, hex2(vals[i])));
      }
      if (vals.length > 8) boxes[k].body.appendChild(S("text", { x: x0 + 8 * w - 2, y: y + 15, "font-size": 11, fill: "#d64545" }, "+"));
    }
    function opStr(op) { return (op[0] ? "push " + hex2(op[2]) : "") + (op[0] && op[1] ? " + " : "") + (op[1] ? "pop" : "") || "idle"; }

    function reset() {
      stop();
      var ops = D10.gen(st.test, 300, st.seed);
      data = D10.run(st.bug, ops, true);
      st.k = 1; st.ph = 0; log.textContent = ""; token.style.display = "none";
      draw();
    }

    function draw() {
      var t = data.trace[st.k], nxt = data.trace[st.k + 1] || t, ph = st.ph;
      // generator: upcoming transactions
      var up = [];
      for (var i = st.k + (ph >= 1 ? 1 : 0); i < data.trace.length - 3 && up.length < 4; i++) up.push(opStr(data.trace[i].op));
      txt("gen", ["test: " + st.test].concat(up.length ? up.map(function (u, i) { return (i ? "  " : "▶ ") + u; }) : ["(test finished)"]), ["#555a70"]);
      // driver
      var drv = ph >= 1 ? t.op : data.trace[st.k - 1].op;
      txt("drv", ["push  = " + drv[0], "pop   = " + drv[1], "wdata = " + (drv[0] ? hex2(drv[2]) : "--")]);
      // DUT: real storage, before or after the edge
      var showAfter = ph >= 3, d = showAfter ? nxt : t;
      boxes.dut.body.innerHTML = "";
      var o = d.out;
      txt("dut", ["empty=" + o.empty + " full=" + o.full + " count=" + o.count]);
      slots("dut", BX.dut[1] + 75, d.dut, "storage (oldest first)" + (showAfter ? ", after the edge" : ""), false);
      boxes.dut.body.appendChild(S("text", { x: BX.dut[0] + 10, y: BX.dut[1] + 125, "font-size": 11, fill: "#555a70" }, "rdata = " + (o.empty ? "xx" : hex2(o.rdata))));
      // monitor
      if (ph >= 2) txt("mon", ["push=" + t.op[0] + " pop=" + t.op[1], "full=" + t.out.full + " empty=" + t.out.empty, "count=" + t.out.count + (t.op[1] && !t.out.empty ? " rdata=" + hex2(t.out.rdata) : "")]);
      else txt("mon", ["(waiting for the edge)"], ["#8b90a5"]);
      // scoreboard + model
      var judged = ph >= 4, mq = judged ? nxt.model : t.model, bad = judged && t.bad.length;
      boxes.sb.body.innerHTML = "";
      txt("sb", judged ? [t.bad.length ? "✗ " + t.bad.map(function (b) { return b[0]; }).join(", ") : "✓ outputs match the model"] : ["model before this cycle:"], [judged ? (t.bad.length ? "#d64545" : "#1f9d6b") : "#555a70"]);
      slots("sb", BX.sb[1] + 70, mq, "model: the FIFO as a list", bad);
      boxes.sb.body.appendChild(S("text", { x: BX.sb[0] + 10, y: BX.sb[1] + 118, "font-size": 11, fill: "#555a70" }, "expects empty=" + (t.occ === 0 ? 1 : 0) + " full=" + (t.occ === 8 ? 1 : 0) + " count=" + t.occ));
      boxes.sb.r.setAttribute("stroke", bad ? "#d64545" : "#c27a00");
      boxes.dut.r.setAttribute("stroke", bad ? "#d64545" : "#5b5bd6");
      Object.keys(arrows).forEach(function (k) { arrows[k].ln.setAttribute("stroke", PH[ph][0] === k ? "#5b5bd6" : "#c9cbd8"); });
      info.innerHTML = "<span>cycle <b>" + t.cyc + "</b></span><span>this cycle: <b>" + opStr(t.op) + "</b></span><span>phase " + (ph + 1) + " / 5</span>" +
        "<span>errors so far: <b" + (errCount() ? " style='color:#d64545'" : "") + ">" + errCount() + "</b></span>";
      phase.textContent = PH[ph][2];
    }
    function errCount() {
      var n = 0; for (var i = 1; i < st.k; i++) n += data.trace[i].bad.length;
      if (st.ph >= 4) n += data.trace[st.k].bad.length;
      return n;
    }

    function animate(ph, done) {
      var p = PH[ph];
      if (p[0] === p[1]) { token.style.display = "none"; done(); return; }
      var a = arrows[p[0]], t = data.trace[st.k];
      var label = ph <= 1 ? opStr(t.op) : ph === 2 ? "pins @ edge" : "observation";
      tokT.textContent = label; tokR.setAttribute("fill", ph >= 2 ? "#c27a00" : "#5b5bd6");
      token.style.display = "";
      var t0 = null, dur = st.play ? 350 : 450;
      function f(ts) {
        if (t0 === null) t0 = ts;
        var u = Math.min(1, (ts - t0) / dur), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        token.setAttribute("transform", "translate(" + (a.a[0] + (a.b[0] - a.a[0]) * e) + "," + (a.a[1] + (a.b[1] - a.a[1]) * e) + ")");
        if (u < 1) requestAnimationFrame(f); else done();
      }
      requestAnimationFrame(f);
    }

    var busy = false;
    function step(cb) {
      if (busy) return;
      if (st.k >= data.trace.length - 2 && st.ph === 4) { stop(); return; }
      busy = true;
      var next = st.ph + 1;
      if (next > 4) {
        st.k++; st.ph = 0; draw();
        busy = false; if (cb) cb(); return;
      }
      animate(next, function () {
        st.ph = next;
        if (next === 4) {
          var t = data.trace[st.k];
          log.textContent += "cycle " + String(t.cyc).padStart(3) + "  " + opStr(t.op).padEnd(16) + (t.bad.length ? "✗ " + t.bad.map(function (b) { return b[0] + ": DUT " + b[1] + ", model " + b[2]; }).join("; ") : "✓") + "\n";
          log.scrollTop = log.scrollHeight;
        }
        draw(); busy = false; if (cb) cb();
      });
    }
    function stop() { st.play = false; bPlay.textContent = "play"; if (st.timer) clearTimeout(st.timer); st.timer = null; }
    function loop() { if (!st.play) return; step(function () { st.timer = setTimeout(loop, 120); }); }
    bStep.addEventListener("click", function () { stop(); step(); });
    bCyc.addEventListener("click", function () {
      stop(); var k0 = st.k;
      (function go() { if (st.k === k0 && !(st.k >= data.trace.length - 2 && st.ph === 4)) step(go); })();
    });
    bPlay.addEventListener("click", function () { if (st.play) stop(); else { st.play = true; bPlay.textContent = "pause"; loop(); } });
    bReset.addEventListener("click", reset);
    bRun.addEventListener("click", function () {
      stop();
      if (data.first < 0) { phase.textContent = "No mismatch in this test: the scoreboard agrees with the DUT on every cycle" + (st.bug ? ", although the DUT has a bug. The stimulus never reaches it." : "."); return; }
      log.textContent = "";
      var kf = data.first - 1;                     // trace index of the failing cycle
      for (var i = Math.max(1, kf - 12); i < kf; i++) {
        var t = data.trace[i];
        log.textContent += "cycle " + String(t.cyc).padStart(3) + "  " + opStr(t.op).padEnd(16) + "✓\n";
      }
      st.k = kf; st.ph = 3; draw();
      step();
    });
    reset();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="flow"]').forEach(init); });
})();
