/* D03 · 8-bit ALU with Z, N, C, V flags. Same function as labs/d03/rtl/alu8.v: toggle the
   operand bits, pick an operation, and see the result, the flags and why each flag is set. */
(function () {
  "use strict";
  var el = UI.el;
  var OPS = [
    ["ADD", "3'b000", "y = sum[7:0];  c = sum[8];  v = (a[7] == b[7]) &amp;&amp; (y[7] != a[7]);"],
    ["SUB", "3'b001", "y = diff[7:0]; c = diff[8]; v = (a[7] != b[7]) &amp;&amp; (y[7] != a[7]);"],
    ["AND", "3'b010", "y = a &amp; b;"],
    ["OR", "3'b011", "y = a | b;"],
    ["XOR", "3'b100", "y = a ^ b;"],
    ["SHL", "3'b101", "y = a &lt;&lt; 1;  c = a[7];"],
    ["SHR", "3'b110", "y = a &gt;&gt; 1;  c = a[0];"],
    ["SAR", "3'b111", "y = $unsigned($signed(a) &gt;&gt;&gt; 1);  c = a[0];"]
  ];
  var TRY = [
    ["127 + 1", 127, 1, 0, "signed overflow: two positives give a negative"],
    ["200 + 100", 200, 100, 0, "unsigned carry out, no signed overflow"],
    ["−128 + −1", 128, 255, 0, "both carry and overflow"],
    ["5 − 7", 5, 7, 1, "borrow, result negative"],
    ["−128 − 1", 128, 1, 1, "signed overflow on subtract"],
    ["42 − 42", 42, 42, 1, "zero flag"],
    ["−6 SAR", 250, 0, 7, "arithmetic shift keeps the sign: −6 / 2 = −3"],
    ["−6 SHR", 250, 0, 6, "logical shift fills with 0: 250 / 2 = 125"]
  ];
  function s8(v) { return v > 127 ? v - 256 : v; }
  function bin(v) { return v.toString(2).padStart(8, "0"); }
  function hex(v) { return v.toString(16).toUpperCase().padStart(2, "0"); }

  function alu(a, b, op) {
    var y = 0, c = 0, v = 0, why = {};
    switch (op) {
      case 0: y = (a + b) & 255; c = a + b > 255 ? 1 : 0; var sr = s8(a) + s8(b); v = sr > 127 || sr < -128 ? 1 : 0;
        why.c = c ? a + " + " + b + " = " + (a + b) + " does not fit in 8 bits: the 9th bit is the carry" : "a + b = " + (a + b) + " fits in 8 bits";
        why.v = v ? s8(a) + " + " + s8(b) + " = " + sr + " is outside −128…127" : "signed result " + sr + " fits in −128…127"; break;
      case 1: y = (a - b) & 255; c = a < b ? 1 : 0; var sd = s8(a) - s8(b); v = sd > 127 || sd < -128 ? 1 : 0;
        why.c = c ? a + " < " + b + " (unsigned): the subtraction borrows" : a + " ≥ " + b + " (unsigned): no borrow";
        why.v = v ? s8(a) + " − " + s8(b) + " = " + sd + " is outside −128…127" : "signed result " + sd + " fits in −128…127"; break;
      case 2: y = a & b; break;
      case 3: y = a | b; break;
      case 4: y = a ^ b; break;
      case 5: y = (a << 1) & 255; c = a >> 7; why.c = "the bit shifted out of a[7]"; break;
      case 6: y = a >> 1; c = a & 1; why.c = "the bit shifted out of a[0]"; break;
      case 7: y = ((s8(a) >> 1) & 255); c = a & 1; why.c = "the bit shifted out of a[0]"; break;
    }
    if (!why.c) why.c = "C is 0 for logic operations";
    if (!why.v) why.v = "V is only meaningful for ADD and SUB";
    return { y: y, z: y === 0 ? 1 : 0, n: y >> 7, c: c, v: v, why: why };
  }

  function init(root) {
    var a = 127, b = 1, op = 0;
    var abits = [], bbits = [];
    function row(arr, get, set) {
      var r = el("div", { class: "bitrow" });
      for (var i = 7; i >= 0; i--) (function (i) {
        var bt = UI.bit({ label: "b" + i, value: (get() >> i) & 1, onchange: function (v) { set(v ? get() | (1 << i) : get() & ~(1 << i)); upd(); } });
        if (i === 3) bt.classList.add("nibble-gap");
        arr[i] = bt; r.appendChild(bt);
      })(i);
      return r;
    }
    var aRow = row(abits, function () { return a; }, function (v) { a = v; });
    var bRow = row(bbits, function () { return b; }, function (v) { b = v; });
    var aRead = el("div", { class: "readout" }), bRead = el("div", { class: "readout" });
    var opSeg = el("div", { class: "seg", role: "group" });
    var opBtns = OPS.map(function (o, i) {
      var bt = el("button", { type: "button", text: o[0], onclick: function () { op = i; upd(); } });
      opSeg.appendChild(bt); return bt;
    });
    var yRow = el("div", { class: "lbits" });
    var yRead = el("div", { class: "readout" });
    var flags = el("div", { class: "flaggrid" });
    var code = el("pre", { class: "mini vcodepre" });
    var chips = el("div", { class: "chips" });
    var tip = el("p", { class: "simnote" });
    TRY.forEach(function (t) {
      chips.appendChild(el("button", { type: "button", class: "chip", text: t[0], title: t[4], onclick: function () { a = t[1]; b = t[2]; op = t[3]; tip.textContent = t[0] + ": " + t[4] + "."; sync(); upd(); } }));
    });
    function sync() { for (var i = 0; i < 8; i++) { abits[i].set((a >> i) & 1, true); bbits[i].set((b >> i) & 1, true); } }
    function rd(v) { return "<span>hex <b>8'h" + hex(v) + "</b></span><span>unsigned <b>" + v + "</b></span><span>signed <b>" + s8(v) + "</b></span>"; }

    function upd() {
      var r = alu(a, b, op);
      aRead.innerHTML = rd(a); bRead.innerHTML = rd(b);
      opBtns.forEach(function (bt, i) { bt.setAttribute("aria-pressed", String(i === op)); });
      var unary = op >= 5;
      bRow.style.opacity = unary ? 0.4 : 1;
      yRow.innerHTML = bin(r.y).split("").map(function (ch, i) { return "<span class='lb b" + ch + "'><i>" + (7 - i) + "</i>" + ch + "</span>"; }).join("");
      yRead.innerHTML = rd(r.y);
      flags.innerHTML = [["Z", r.z, "zero", r.z ? "y is 0" : "y is not 0"], ["N", r.n, "negative", "y[7] = " + r.n + (r.n ? ": negative if read as signed" : "")], ["C", r.c, "carry / borrow", r.why.c], ["V", r.v, "signed overflow", r.why.v]]
        .map(function (f) { return "<div class='flag" + (f[1] ? " on" : "") + "'><b>" + f[0] + " = " + f[1] + "</b><small>" + f[2] + "</small><span>" + f[3] + "</span></div>"; }).join("");
      code.innerHTML = "always @* begin\n  y = 8'h00; c = 1'b0; v = 1'b0;     <span class='c'>// defaults: no latches</span>\n  case (op)\n" +
        OPS.map(function (o, i) { var l = "    " + o[1] + ": " + o[2] + "   <span class='c'>// " + o[0] + "</span>"; return i === op ? "<span class='hlline'>" + l + "</span>" : l; }).join("\n") +
        "\n  endcase\nend\nassign z = (y == 8'h00);\nassign n = y[7];";
    }

    root.appendChild(chips);
    root.appendChild(tip);
    root.appendChild(el("div", { class: "alugrid" }, [
      el("span", { class: "inlab", text: "a" }), el("div", { class: "bitscroll" }, [aRow, aRead]),
      el("span", { class: "inlab", text: "b" }), el("div", { class: "bitscroll" }, [bRow, bRead]),
      el("span", { class: "inlab", text: "op" }), el("div", {}, [opSeg]),
      el("span", { class: "inlab", text: "y" }), el("div", { class: "bitscroll" }, [yRow, yRead])
    ]));
    root.appendChild(flags);
    root.appendChild(code);
    upd();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="alu"]').forEach(init);
  });
})();
