/* D01 · Logic gates: all seven basic gates driven by the same live inputs. */
(function () {
  "use strict";
  var el = UI.el;
  var GATES = [
    { id: "NOT", f: function (a) { return a ? 0 : 1; }, expr: "Y = A'", v: "assign y = ~a;", one: true, desc: "Inverter: output is the opposite of the input." },
    { id: "AND", f: function (a, b) { return a & b; }, expr: "Y = A·B", v: "assign y = a & b;", desc: "1 only when all inputs are 1." },
    { id: "OR", f: function (a, b) { return a | b; }, expr: "Y = A + B", v: "assign y = a | b;", desc: "1 when any input is 1." },
    { id: "NAND", f: function (a, b) { return (a & b) ^ 1; }, expr: "Y = (A·B)'", v: "assign y = ~(a & b);", desc: "Universal gate: AND followed by NOT. The cheapest gate in CMOS (4 transistors)." },
    { id: "NOR", f: function (a, b) { return (a | b) ^ 1; }, expr: "Y = (A + B)'", v: "assign y = ~(a | b);", desc: "Universal gate: OR followed by NOT." },
    { id: "XOR", f: function (a, b) { return a ^ b; }, expr: "Y = A ⊕ B = A'B + AB'", v: "assign y = a ^ b;", desc: "1 when the inputs differ. The sum bit of a half adder; also a parity generator." },
    { id: "XNOR", f: function (a, b) { return (a ^ b) ^ 1; }, expr: "Y = (A ⊕ B)' = A'B' + AB", v: "assign y = ~(a ^ b);", desc: "1 when the inputs are equal: a 1-bit equality comparator." }
  ];
  var CMOS = { NOT: 2, AND: 6, OR: 6, NAND: 4, NOR: 4, XOR: "8–12", XNOR: "8–12" };

  function svg(g, a, b, y) {
    var hi = "var(--ok)", lo = "var(--ink-3)";
    function wire(x1, y1, x2, y2, on) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + (on ? hi : lo) + '" stroke-width="' + (on ? 3 : 2) + '"/>'; }
    var body = "", outX = 120, endX;
    var fill = 'fill="var(--panel)" stroke="var(--ink)" stroke-width="2"';
    var base = g.id.replace(/^N(?=AND|OR)/, "").replace(/^XN/, "X");
    if (g.id === "NOT") { body = '<path d="M32,12 L70,30 L32,48 Z" ' + fill + '/>'; endX = 70; }
    else if (base === "AND") { body = '<path d="M30,10 H55 A20,20 0 0 1 55,50 H30 Z" ' + fill + '/>'; endX = 75; }
    else {
      body = '<path d="M28,10 Q42,30 28,50 Q62,50 82,30 Q62,10 28,10 Z" ' + fill + '/>';
      if (base === "XOR") body += '<path d="M21,10 Q35,30 21,50" fill="none" stroke="var(--ink)" stroke-width="2"/>';
      endX = 82;
    }
    var bubble = g.id === "NOT" || g.id === "NAND" || g.id === "NOR" || g.id === "XNOR";
    if (bubble) { body += '<circle cx="' + (endX + 4) + '" cy="30" r="4" ' + fill + '/>'; endX += 8; }
    var wires = g.one ? wire(0, 30, 34, 30, a) : wire(0, 20, 36, 20, a) + wire(0, 40, 36, 40, b);
    wires += wire(endX, 30, outX, 30, y);
    return '<svg viewBox="0 0 120 60" width="120" height="60" aria-hidden="true">' + wires + body + "</svg>";
  }

  function init(root) {
    var A = 0, B = 1, sel = "XOR";
    var grid = el("div", { class: "gategrid" });
    var detail = el("div", { class: "gatedetail" });
    var inA = UI.bit({ label: "A", value: A, key: "a", onchange: function (v) { A = v; render(); } });
    var inB = UI.bit({ label: "B", value: B, key: "b", onchange: function (v) { B = v; render(); } });
    UI.keys(root, { a: function () { inA.set(!inA.get()); }, b: function () { inB.set(!inB.get()); } });

    function render() {
      grid.innerHTML = "";
      GATES.forEach(function (g) {
        var y = g.f(A, B);
        var card = el("button", { type: "button", class: "gatecard" + (g.id === sel ? " sel" : ""), "aria-label": g.id + " gate, output " + y });
        card.innerHTML = '<span class="gname">' + g.id + "</span>" + svg(g, A, B, y) + '<span class="gout ' + (y ? "on" : "") + '">Y = ' + y + "</span>";
        card.addEventListener("click", function () { sel = g.id; render(); });
        grid.appendChild(card);
      });
      var g = GATES.filter(function (x) { return x.id === sel; })[0];
      var rows = g.one ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]];
      var th = g.one ? "<th>A</th><th>Y</th>" : "<th>A</th><th>B</th><th>Y</th>";
      var body = rows.map(function (r) {
        var cur = g.one ? r[0] === A : r[0] === A && r[1] === B;
        return '<tr class="' + (cur ? "cur" : "") + '"><td>' + r.join("</td><td>") + "</td><td><b>" + g.f(r[0], r[1]) + "</b></td></tr>";
      }).join("");
      detail.innerHTML =
        "<h4>" + g.id + "</h4><p>" + g.desc + "</p>" +
        '<table class="tt"><tr>' + th + "</tr>" + body + "</table>" +
        "<p><b>Boolean:</b> <code>" + g.expr + "</code><br><b>Verilog:</b> <code>" + g.v + "</code><br><b>CMOS transistors:</b> " + CMOS[g.id] + "</p>";
    }

    root.appendChild(el("div", { class: "simbar" }, [el("span", { class: "muted", text: "Inputs (click, or press A / B)" }), inA, inB]));
    root.appendChild(el("div", { class: "gatelayout" }, [grid, detail]));
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="gates"]').forEach(init);
  });
})();
