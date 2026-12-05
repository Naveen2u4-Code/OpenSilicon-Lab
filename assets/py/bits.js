/* Bit explorer for P02: click the bits of a and b and see every bitwise operator at once.
   Mount: <div class="py-bits"></div> */
(function () {
  "use strict";
  var N = 8, MASK = 255;
  function cells(v, cls, click) {
    var h = "";
    for (var i = N - 1; i >= 0; i--) {
      var b = (v >> i) & 1;
      h += '<span class="pb-bit' + (b ? " one" : "") + (cls ? " " + cls : "") + '"' + (click ? ' data-i="' + i + '" role="button" tabindex="0" title="bit ' + i + ': click to flip"' : "") + ">" + b + "</span>";
    }
    return h;
  }
  function fmt(v) { return '<span class="pb-dec">' + v + '</span><span class="pb-hex">0x' + v.toString(16).toUpperCase().padStart(2, "0") + "</span>"; }

  function mount(root) {
    var s = { a: 0b11001010, b: 0b10100110, n: 2 };
    function draw() {
      var a = s.a, b = s.b, n = s.n;
      var rows = [
        ["a & b", a & b, "1 only where both are 1: keeps the bits that b selects (a mask)"],
        ["a | b", a | b, "1 where either is 1: sets bits"],
        ["a ^ b", a ^ b, "1 where they differ: flips the bits that b selects"],
        ["~a & 0xFF", ~a & MASK, "every bit of a flipped, then masked back to 8 bits"],
        ["(a << " + n + ") & 0xFF", (a << n) & MASK, "shifted left by " + n + ": multiplies by " + Math.pow(2, n) + ", bits past bit 7 are lost"],
        ["a >> " + n, a >> n, "shifted right by " + n + ": divides by " + Math.pow(2, n) + " and drops the remainder"]
      ];
      var lost = (a << n) > MASK ? "a << " + n + " is really " + (a << n) + ": Python keeps every bit, a real 8-bit register would not. That is why the mask is there." : "";
      root.innerHTML =
        '<div class="pb-grid">' +
        '<div class="pb-row pb-head"><code></code><span class="pb-bits">' + [7, 6, 5, 4, 3, 2, 1, 0].map(function (i) { return '<span class="pb-n">' + i + "</span>"; }).join("") + '</span><span class="pb-val">dec · hex</span></div>' +
        '<div class="pb-row in" data-v="a"><code>a</code><span class="pb-bits">' + cells(a, "in", true) + '</span><span class="pb-val">' + fmt(a) + "</span></div>" +
        '<div class="pb-row in" data-v="b"><code>b</code><span class="pb-bits">' + cells(b, "in", true) + '</span><span class="pb-val">' + fmt(b) + "</span></div>" +
        rows.map(function (r) {
          return '<div class="pb-row"><code>' + r[0] + '</code><span class="pb-bits">' + cells(r[1]) + '</span><span class="pb-val">' + fmt(r[1]) + '</span><span class="pb-why">' + r[2] + "</span></div>";
        }).join("") + "</div>" +
        '<div class="pb-ctl"><label>shift by <select>' + [1, 2, 3, 4].map(function (k) { return "<option" + (k === n ? " selected" : "") + ">" + k + "</option>"; }).join("") + "</select></label>" +
        '<button type="button" class="btn small" data-act="clear">a = 0</button><button type="button" class="btn small" data-act="ff">a = 0xFF</button>' +
        '<button type="button" class="btn small" data-act="swap">swap a and b</button></div>' +
        '<p class="pb-note">' + lost + "</p>" +
        '<p class="pb-code">In Python: <code>a = 0b' + a.toString(2).padStart(8, "0") + "</code>  <code>b = 0b" + b.toString(2).padStart(8, "0") + "</code></p>";
    }
    root.addEventListener("click", function (e) {
      var bit = e.target.closest(".pb-bit[data-i]");
      if (bit) { var v = bit.closest(".pb-row").dataset.v; s[v] ^= 1 << +bit.dataset.i; return draw(); }
      var act = e.target.dataset && e.target.dataset.act;
      if (act === "clear") s.a = 0; else if (act === "ff") s.a = MASK; else if (act === "swap") { var t = s.a; s.a = s.b; s.b = t; } else return;
      draw();
    });
    root.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.matches(".pb-bit[data-i]")) { e.preventDefault(); e.target.click(); } });
    root.addEventListener("change", function (e) { if (e.target.tagName === "SELECT") { s.n = +e.target.value; draw(); } });
    draw();
  }
  function init() { document.querySelectorAll(".py-bits").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
