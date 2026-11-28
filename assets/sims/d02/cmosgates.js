/* D02 · Static CMOS gates at transistor level.
   Networks are trees: "A" (one transistor), {s:[...]} series, {p:[...]} parallel.
   NMOS conducts when its input is 1, PMOS when it is 0. */
(function () {
  "use strict";
  var el = UI.el;
  var GATES = {
    inv:   { name: "Inverter", f: "Y = A'", pdn: "A", pun: "A", ins: ["A"] },
    nand2: { name: "NAND2", f: "Y = (A·B)'", pdn: { s: ["A", "B"] }, pun: { p: ["A", "B"] }, ins: ["A", "B"] },
    nor2:  { name: "NOR2", f: "Y = (A + B)'", pdn: { p: ["A", "B"] }, pun: { s: ["A", "B"] }, ins: ["A", "B"] },
    nand3: { name: "NAND3", f: "Y = (A·B·C)'", pdn: { s: ["A", "B", "C"] }, pun: { p: ["A", "B", "C"] }, ins: ["A", "B", "C"] },
    aoi21: { name: "AOI21", f: "Y = (A·B + C)'", pdn: { p: [{ s: ["A", "B"] }, "C"] }, pun: { s: [{ p: ["A", "B"] }, "C"] }, ins: ["A", "B", "C"] },
    bad1:  { name: "Broken: missing PMOS", f: "NAND2 with one pull-up removed", pdn: { s: ["A", "B"] }, pun: "A", ins: ["A", "B"], bad: true },
    bad2:  { name: "Broken: networks not dual", f: "PDN of a NOR, PUN of a NAND", pdn: { p: ["A", "B"] }, pun: { p: ["A", "B"] }, ins: ["A", "B"], bad: true }
  };
  var TW = 64, TH = 52, GAP = 18;

  function conducts(n, v, pmos) {
    if (typeof n === "string") return pmos ? !v[n] : !!v[n];
    if (n.s) return n.s.every(function (c) { return conducts(c, v, pmos); });
    return n.p.some(function (c) { return conducts(c, v, pmos); });
  }
  function count(n) { return typeof n === "string" ? 1 : (n.s || n.p).reduce(function (a, c) { return a + count(c); }, 0); }
  function size(n) {
    if (typeof n === "string") return { w: TW, h: TH };
    var ks = (n.s || n.p).map(size);
    if (n.s) return { w: Math.max.apply(null, ks.map(function (k) { return k.w; })), h: ks.reduce(function (a, k) { return a + k.h; }, 0) };
    return { w: ks.reduce(function (a, k) { return a + k.w; }, 0) + GAP * (ks.length - 1), h: Math.max.apply(null, ks.map(function (k) { return k.h; })) + 16 };
  }
  // draw network n whose top terminal is at (cx, y); returns svg
  function draw(n, cx, y, v, pmos, wireCol) {
    var out = "", sz = size(n);
    if (typeof n === "string") {
      var on = pmos ? !v[n] : !!v[n], col = on ? "var(--ok)" : "var(--ink-3)";
      var x = cx;
      out += line(x, y, x, y + 12, "var(--ink)", 2) + line(x - 12, y + 12, x, y + 12, "var(--ink)", 2) +
        line(x - 12, y + 40, x, y + 40, "var(--ink)", 2) + line(x, y + 40, x, y + TH, "var(--ink)", 2) +
        line(x - 12, y + 7, x - 12, y + 45, col, on ? 5 : 3) + line(x - 20, y + 9, x - 20, y + 43, "var(--ink)", 2) +
        (pmos ? '<circle cx="' + (x - 26) + '" cy="' + (y + 26) + '" r="4.5" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/>' : "") +
        '<text x="' + (x - (pmos ? 34 : 26)) + '" y="' + (y + 30) + '" text-anchor="end" font-size="13" font-weight="bold" fill="var(--ink)" font-family="monospace">' + n + "</text>" +
        '<text x="' + (x + 5) + '" y="' + (y + 30) + '" font-size="10" fill="' + col + '" font-family="monospace">' + (on ? "on" : "off") + "</text>";
      return out;
    }
    if (n.s) {
      var yy = y;
      n.s.forEach(function (c) { out += draw(c, cx, yy, v, pmos, wireCol); yy += size(c).h; });
      return out;
    }
    // parallel
    var ks = n.p.map(size), x0 = cx - sz.w / 2, xs = [], acc = x0;
    ks.forEach(function (k) { xs.push(acc + k.w / 2 + (k.w === TW ? 6 : 0)); acc += k.w + GAP; });
    var top = y + 8, bot = y + sz.h - 8;
    out += line(cx, y, cx, top, wireCol, 2) + line(xs[0], top, xs[xs.length - 1], top, wireCol, 2);
    out += line(cx, bot, cx, y + sz.h, wireCol, 2) + line(xs[0], bot, xs[xs.length - 1], bot, wireCol, 2);
    n.p.forEach(function (c, i) {
      out += draw(c, xs[i], top, v, pmos, wireCol);
      var ch = ks[i].h;
      if (top + ch < bot) out += line(xs[i], top + ch, xs[i], bot, wireCol, 2);
    });
    return out;
  }
  function line(x1, y1, x2, y2, col, w) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + col + '" stroke-width="' + w + '"/>'; }

  function init(root) {
    var gate = "nand2", v = { A: 1, B: 0, C: 1 };
    var inBox = el("div", { class: "inrow" });
    var pic = el("div", { class: "gatepic" });
    var info = el("div", { class: "gatedetail" });

    function out(g) {
      var pu = conducts(g.pun, v, true), pd = conducts(g.pdn, v, false);
      return { pu: pu, pd: pd, y: pu && !pd ? 1 : pd && !pu ? 0 : pu && pd ? "X" : "Z" };
    }
    function buildInputs() {
      inBox.innerHTML = ""; inBox.appendChild(el("span", { class: "inlab", text: "Inputs" }));
      GATES[gate].ins.forEach(function (n) { inBox.appendChild(UI.bit({ label: n, value: v[n], key: n.toLowerCase(), onchange: function (x) { v[n] = x; render(); } })); });
    }
    function render() {
      var g = GATES[gate], o = out(g);
      var su = size(g.pun), sd = size(g.pdn), W = Math.max(su.w, sd.w) + 200, cx = W / 2 - 20;
      var yPU = 40, yY = yPU + su.h + 14, yPD = yY + 14, H = yPD + sd.h + 40;
      var upCol = o.pu ? "var(--ok)" : "var(--ink-3)", dnCol = o.pd ? "var(--ok)" : "var(--ink-3)";
      var yCol = o.y === 1 ? "var(--ok)" : o.y === 0 ? "var(--ink-3)" : "#d64545";
      var svg = '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '">' +
        '<text x="' + cx + '" y="14" text-anchor="middle" font-size="12" fill="var(--ink-2)" font-family="monospace">VDD</text>' +
        line(cx - 70, 22, cx + 70, 22, "var(--ink)", 3) + line(cx, 22, cx, yPU, upCol, 2) +
        '<text x="' + (cx + su.w / 2 + 16) + '" y="' + (yPU + su.h / 2) + '" font-size="11" fill="' + upCol + '" font-family="monospace">pull-up (PMOS)</text>' +
        draw(g.pun, cx, yPU, v, true, upCol) +
        line(cx, yPU + su.h, cx, yPD, yCol, 3) + line(cx, yY, W - 30, yY, yCol, 3) +
        '<circle cx="' + cx + '" cy="' + yY + '" r="4" fill="' + yCol + '"/>' +
        '<text x="' + (W - 30) + '" y="' + (yY - 8) + '" text-anchor="end" font-size="14" font-weight="bold" fill="' + yCol + '" font-family="monospace">Y = ' + o.y + "</text>" +
        draw(g.pdn, cx, yPD, v, false, dnCol) +
        '<text x="' + (cx + sd.w / 2 + 16) + '" y="' + (yPD + sd.h / 2) + '" font-size="11" fill="' + dnCol + '" font-family="monospace">pull-down (NMOS)</text>' +
        line(cx, yPD + sd.h, cx, H - 22, dnCol, 2) + line(cx - 70, H - 22, cx + 70, H - 22, "var(--ink)", 3) +
        '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle" font-size="12" fill="var(--ink-2)" font-family="monospace">GND</text></svg>';
      pic.innerHTML = svg;

      var rows = "", ins = g.ins, n = ins.length, save = Object.assign({}, v);
      for (var r = 0; r < (1 << n); r++) {
        ins.forEach(function (k, i) { v[k] = (r >> (n - 1 - i)) & 1; });
        var oo = out(g), cur = ins.every(function (k) { return v[k] === save[k]; });
        rows += "<tr class='" + (cur ? "cur" : "") + "'>" + ins.map(function (k) { return "<td>" + v[k] + "</td>"; }).join("") +
          "<td>" + (oo.pu ? "on" : "off") + "</td><td>" + (oo.pd ? "on" : "off") + "</td><td><b" + (oo.y === "X" || oo.y === "Z" ? " class='warnline'" : "") + ">" + oo.y + "</b></td></tr>";
      }
      Object.assign(v, save);
      var msg = o.y === "Z" ? "<p class='warnline'>Z: neither network conducts, so the output floats. It keeps whatever charge it had and drifts with leakage and noise.</p>" :
        o.y === "X" ? "<p class='warnline'>X: both networks conduct, a direct VDD-to-GND path (contention). The output sits at an undefined level and the gate burns static current.</p>" : "";
      info.innerHTML = "<h4>" + g.name + "</h4><p><code>" + g.f + "</code><br>Transistors: " + (count(g.pun) + count(g.pdn)) + "</p>" + msg +
        "<table class='tt'><tr>" + ins.map(function (k) { return "<th>" + k + "</th>"; }).join("") + "<th>PUN</th><th>PDN</th><th>Y</th></tr>" + rows + "</table>" +
        (g.bad ? "" : "<p class='simnote'>The pull-up is the <b>dual</b> of the pull-down: series ↔ parallel. Exactly one network conducts for every input, so the output is always driven and no static current flows.</p>");
    }

    var sel = el("select", { class: "search", style: "flex:0;min-width:220px" });
    Object.keys(GATES).forEach(function (k) { sel.appendChild(el("option", { value: k, text: GATES[k].name, selected: k === gate })); });
    sel.addEventListener("change", function () { gate = sel.value; buildInputs(); render(); });
    UI.keys(root, {
      a: function () { var b = inBox.querySelectorAll(".bitbtn")[0]; if (b) b.click(); },
      b: function () { var b = inBox.querySelectorAll(".bitbtn")[1]; if (b) b.click(); },
      c: function () { var b = inBox.querySelectorAll(".bitbtn")[2]; if (b) b.click(); }
    });
    root.appendChild(el("div", { class: "simbar" }, [sel, inBox]));
    root.appendChild(el("div", { class: "gatelayout" }, [pic, info]));
    buildInputs(); render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="cmosgates"]').forEach(init);
  });
})();
