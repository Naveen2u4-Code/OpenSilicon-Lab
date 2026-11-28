/* D06 · Gray code explorer. A 4-bit counter in binary and in Gray code. Step it and
   see which bits change; then sample it "mid-change" in another clock domain, where
   every changing bit may be caught old or new, and compare what each code can be
   misread as. */
(function () {
  "use strict";
  var el = UI.el;
  var N = 4, M = 1 << N;

  function gray(b) { return b ^ (b >> 1); }
  function ungray(g) { var b = 0; for (var i = N - 1; i >= 0; i--) b |= ((((b >> (i + 1)) & 1) ^ ((g >> i) & 1)) << i); return b; }
  function bits(v) { var s = ""; for (var i = N - 1; i >= 0; i--) s += (v >> i) & 1; return s; }
  function pop(v) { var c = 0; while (v) { c += v & 1; v >>= 1; } return c; }
  // every value a sampler can see while 'from' changes to 'to' (each changing bit old or new)
  function mixes(from, to) {
    var ch = from ^ to, out = {};
    for (var m = 0; m < M; m++) if ((m & ~ch) === 0) out[to ^ m] = 1;   // m picks which changing bits stay old
    return Object.keys(out).map(Number);
  }

  // one sample taken mid-change: every changing bit is caught old or new at random
  function catchMid(from, to) {
    var ch = from ^ to, m = 0;
    for (var k = 0; k < N; k++) if ((ch >> k) & 1 && Math.random() < 0.5) m |= 1 << k;
    return to ^ m;
  }

  function init(root) {
    var v = 7, runs = null;
    var table = el("div", { class: "table-scroll" });
    var sample = el("div");
    var stats = el("div");

    function cell(val, prev, code) {
      var s = bits(code(val)), p = bits(code(prev)), h = "";
      for (var i = 0; i < N; i++) h += s[i] !== p[i] ? "<span class='gchg'>" + s[i] + "</span>" : s[i];
      return h;
    }
    function render() {
      var prev = (v - 1 + M) % M, t = "<table class='tt'><tr><th>step</th><th>value</th><th>binary</th><th>bits changed</th><th>Gray</th><th>bits changed</th></tr>";
      for (var k = -2; k <= 2; k++) {
        var x = (v + k + M) % M, px = (x - 1 + M) % M;
        t += "<tr" + (k === 0 ? " class='cur'" : "") + "><td>" + (k === 0 ? "now" : (k > 0 ? "+" : "") + k) + "</td><td>" + px + " → " + x + "</td><td>" +
          cell(x, px, function (a) { return a; }) + "</td><td>" + pop(x ^ px) + "</td><td>" + cell(x, px, gray) + "</td><td>" + pop(gray(x) ^ gray(px)) + "</td></tr>";
      }
      table.innerHTML = t + "</table>";
      var bm = mixes(prev, v), gm = mixes(gray(prev), gray(v)).map(ungray);
      function list(arr) {
        return arr.sort(function (a, b) { return a - b; }).map(function (x) {
          var ok = x === prev || x === v;
          return "<span class='gval" + (ok ? " ok" : " bad") + "'>" + x + "</span>";
        }).join(" ");
      }
      sample.innerHTML = "<p>The counter goes <b>" + prev + " → " + v + "</b> just as the other clock samples it. Each bit that is changing may be caught old or new. The values the receiver can see:</p>" +
        "<div class='readout'><span>binary (" + bits(prev) + " → " + bits(v) + "): " + list(bm) + "</span></div>" +
        "<div class='readout'><span>Gray (" + bits(gray(prev)) + " → " + bits(gray(v)) + "), decoded: " + list(gm) + "</span></div>" +
        (bm.length > 2 ? "<div class='verdict bad'><b>Binary: " + bm.length + " possible values</b>, " + (bm.length - 2) + " of them never existed. A FIFO pointer read as " + Math.max.apply(null, bm) + " would claim data that has not been written.</div>"
                       : "<div class='verdict ok'>This binary step changes only one bit, so it happens to be safe. Try 7 → 8 or 15 → 0.</div>") +
        "<div class='verdict ok'><b>Gray: always 2 possible values</b>, the old one or the new one. Either is a real pointer value, just one count apart.</div>";
      if (runs) stats.innerHTML = runs;
    }
    function burst() {
      var n = 10000, bad = { b: 0, g: 0 }, far = { b: 0, g: 0 };
      for (var i = 0; i < n; i++) {
        var a = Math.floor(Math.random() * M), b = (a + 1) % M;
        var sB = catchMid(a, b), sG = ungray(catchMid(gray(a), gray(b)));
        if (sB !== a && sB !== b) { bad.b++; if (Math.min((sB - a + M) % M, (a - sB + M) % M) > 1) far.b++; }
        if (sG !== a && sG !== b) { bad.g++; }
      }
      runs = "<div class='readout'><span>10,000 increments sampled mid-change</span><span>binary: <b>" + bad.b + "</b> impossible values (" + far.b + " off by more than 1)</span><span>Gray: <b>" + bad.g + "</b></span></div>";
      render();
    }

    var bar = el("div", { class: "btnrow" }, [
      el("button", { type: "button", class: "btn small", text: "← Step back", onclick: function () { v = (v - 1 + M) % M; render(); } }),
      el("button", { type: "button", class: "btn small primary", text: "Step →", onclick: function () { v = (v + 1) % M; render(); } }),
      el("button", { type: "button", class: "btn small", text: "Sample 10,000 increments", onclick: burst })
    ]);
    var chips = el("div", { class: "chips" });
    [[7, "7 → 8"], [15, "15 → 0 (wrap)"], [3, "3 → 4"], [5, "5 → 6"]].forEach(function (c) {
      var to = (c[0] + 1) % M;
      chips.appendChild(el("button", { type: "button", class: "chip", text: c[1], onclick: function () { v = to; render(); } }));
    });
    root.appendChild(el("div", { class: "simbar" }, [bar]));
    root.appendChild(chips);
    root.appendChild(table);
    root.appendChild(sample);
    root.appendChild(stats);
    root.appendChild(el("pre", { class: "mini", text: "gray = bin ^ (bin >> 1)                  // encode: one XOR per bit\nbin[i] = ^gray[N-1:i]                    // decode: XOR of all higher Gray bits" }));
    UI.keys(root, { arrowright: function () { v = (v + 1) % M; render(); }, arrowleft: function () { v = (v - 1 + M) % M; render(); } });
    v = 8;
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="gray"]').forEach(init);
  });
})();
