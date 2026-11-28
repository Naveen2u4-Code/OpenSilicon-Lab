/* D05 · Multiplier explorer.
   Booth tab: radix-4 recoding of b, the partial products it selects (0, ±a, ±2a) and
   their sum, exactly as labs/d05/rtl/booth_wallace.sv builds them.
   Tree tab: the partial-product dot diagram reduced stage by stage with full adders
   (3:2) and half adders (2:2), Wallace or Dadda, for an AND array or Booth rows. */
(function () {
  "use strict";
  var el = UI.el;

  function bits(v, w) { var s = ""; for (var i = w - 1; i >= 0; i--) s += (v >> i) & 1; return s; }
  var DIG = { 0: 0, 1: 1, 2: 1, 3: 2, 4: -2, 5: -1, 6: -1, 7: 0 };

  /* ---------------- Booth tab ---------------- */
  function boothTab(root) {
    var W = 8, a = 93, b = -45;
    var ain = el("input", { type: "number", class: "search mono", value: a, style: "width:7rem", "aria-label": "a" });
    var bin = el("input", { type: "number", class: "search mono", value: b, style: "width:7rem", "aria-label": "b" });
    var out = el("div");
    function upd() {
      var lim = 1 << (W - 1);
      a = Math.max(-lim, Math.min(lim - 1, Math.round(+ain.value || 0)));
      b = Math.max(-lim, Math.min(lim - 1, Math.round(+bin.value || 0)));
      ain.value = a; bin.value = b;
      var PW = 2 * W, NPP = W / 2, bx = ((b & ((1 << W) - 1)) << 1), sum = 0, rows = "", ext = "";
      for (var j = 0; j < NPP; j++) {
        var t = (bx >> (2 * j)) & 7, d = DIG[t], val = d * a * Math.pow(4, j);
        sum += val;
        var mag = (Math.abs(d) === 2 ? 2 * a : Math.abs(d) === 1 ? a : 0);
        var rb = bits(((d < 0 ? (~mag) : mag) & ((1 << PW) - 1)) << (2 * j) & ((1 << PW) - 1), PW);
        rows += "<tr><td>" + j + "</td><td><code>" + bits(t, 3) + "</code></td><td><b>" + (d > 0 ? "+" : "") + d + "</b></td><td>" + (d === 0 ? "0" : (d < 0 ? "−" : "+") + (Math.abs(d) === 2 ? "2a" : "a")) + " × 4<sup>" + j + "</sup></td><td>" + val + "</td><td><code class='rowbits'>" + rb + "</code>" + (d < 0 ? " <span class='warnline'>+1 at bit " + (2 * j) + "</span>" : "") + "</td></tr>";
      }
      var p = a * b;
      out.innerHTML = "<div class='readout'><span>b = <b>" + W + "'b" + bits(b, W) + "</b></span><span>with b[−1] = 0: <b>" + bits(b, W) + "<u>0</u></b></span></div>" +
        "<div class='table-scroll'><table class='tt booth'><tr><th>j</th><th>b[2j+1:2j−1]</th><th>digit d<sub>j</sub></th><th>partial product</th><th>value</th><th>row as built in hardware (" + PW + " bits, ~mag for negative)</th></tr>" + rows + "</table></div>" +
        "<div class='verdict " + (sum === p ? "ok" : "bad") + "'>Σ d<sub>j</sub>·a·4<sup>j</sup> = <b>" + sum + "</b> = a × b = " + a + " × " + b + " = <b>" + p + "</b>. " + NPP + " partial products instead of " + W + ": every one is a shift (×2) and maybe an inversion, chosen by a 3-bit window of b. " +
        "Negative digits are built as the bitwise inverse; the missing +1 of each goes into one extra row, so no partial product needs its own adder.</div>";
    }
    ain.addEventListener("input", upd); bin.addEventListener("input", upd);
    var chips = el("div", { class: "chips" });
    [[93, -45], [127, 127], [-128, -128], [77, 0x55 - 128], [1, -1]].forEach(function (p) {
      chips.appendChild(el("button", { type: "button", class: "chip", text: p[0] + " × " + p[1], onclick: function () { ain.value = p[0]; bin.value = p[1]; upd(); } }));
    });
    root.appendChild(el("div", { class: "simbar" }, [el("span", { class: "inlab", text: "a =" }), ain, el("span", { class: "inlab", text: "b =" }), bin, el("span", { class: "muted", text: "signed 8-bit (−128 … 127)" })]));
    root.appendChild(chips);
    root.appendChild(out);
    upd();
  }

  /* ---------------- Tree tab ---------------- */
  function heights(W, src) {
    var h = new Array(2 * W + 1).fill(0), j, k;
    if (src === "and") { for (j = 0; j < W; j++) for (k = 0; k < W; k++) h[j + k]++; }
    else {
      var NPP = W / 2;
      for (j = 0; j < NPP; j++) {
        for (k = 0; k <= W; k++) h[2 * j + k]++;          // W+1 bits: up to 2a
        h[2 * j + W + 1]++;                               // sign-extension-prevention bit
        h[2 * j]++;                                       // the +1 of a negative digit
      }
    }
    while (h.length && h[h.length - 1] === 0) h.pop();
    return h;
  }
  function stage(h, method) {
    var n = h.length, out = new Array(n + 1).fill(0), fa = [], ha = [], FA = 0, HA = 0, k;
    var mx = Math.max.apply(null, h);
    if (method === "wallace") {
      for (k = 0; k < n; k++) {
        var f = Math.floor(h[k] / 3), r = h[k] % 3, hh = r === 2 ? 1 : 0;
        fa[k] = f; ha[k] = hh; FA += f; HA += hh;
        out[k] += f + hh + (r === 1 ? 1 : 0);
        out[k + 1] += f + hh;
      }
    } else {
      var d = 2, seq = [2]; while (seq[seq.length - 1] < mx) seq.push(Math.floor(seq[seq.length - 1] * 1.5));
      for (var i = seq.length - 1; i >= 0; i--) if (seq[i] < mx) { d = seq[i]; break; }
      var carry = 0;
      for (k = 0; k < n || carry; k++) {
        var hk = (h[k] || 0) + carry, c = 0; fa[k] = 0; ha[k] = 0;
        while (hk > d) { if (hk - d >= 2) { fa[k]++; hk -= 2; } else { ha[k]++; hk -= 1; } c++; }
        FA += fa[k]; HA += ha[k];
        out[k] = hk; carry = c;
      }
    }
    while (out.length && out[out.length - 1] === 0) out.pop();
    return { out: out, fa: fa, ha: ha, FA: FA, HA: HA };
  }
  function treeTab(root) {
    var W = 8, src = "and", method = "wallace", st = 0;
    var svgBox = el("div", { class: "dotbox" });
    var info = el("div");
    var stages = [];
    function compute() {
      stages = [{ h: heights(W, src) }];
      var guard = 0;
      while (Math.max.apply(null, stages[stages.length - 1].h) > 2 && guard++ < 20) {
        var s = stage(stages[stages.length - 1].h, method);
        stages[stages.length - 1].red = s;
        stages.push({ h: s.out });
      }
      if (st >= stages.length) st = stages.length - 1;
    }
    function draw() {
      var cur = stages[st], h = cur.h, red = cur.red, n = Math.max(h.length, 2 * W), r = W <= 8 ? 6 : 4, cw = W <= 8 ? 22 : 13;
      var maxh = Math.max.apply(null, stages[0].h), H = 30 + maxh * (2 * r + 4) + 10, Wd = n * cw + 20;
      var s = "<svg viewBox='0 0 " + Wd + " " + H + "' class='dotsvg' style='max-width:" + Math.round(Wd * 1.7) + "px' role='img' aria-label='Dot diagram'>";
      for (var k = 0; k < n; k++) {
        var x = Wd - 10 - k * cw - cw / 2, hk = h[k] || 0;
        if (k % 4 === 0) s += "<text x='" + x + "' y='14' text-anchor='middle' class='pfxlab'>" + k + "</text>";
        var nf = red ? red.fa[k] || 0 : 0, nh = red ? red.ha[k] || 0 : 0;
        for (var i = 0; i < hk; i++) {
          var cls = i < 3 * nf ? "dfa g" + (Math.floor(i / 3) % 2) : i < 3 * nf + 2 * nh ? "dha" : "dpass";
          s += "<circle cx='" + x + "' cy='" + (H - 10 - r - i * (2 * r + 4)) + "' r='" + r + "' class='" + cls + "'/>";
        }
      }
      svgBox.innerHTML = s + "</svg>";
      var FA = 0, HA = 0; stages.forEach(function (x) { if (x.red) { FA += x.red.FA; HA += x.red.HA; } });
      var last = stages[stages.length - 1].h;
      info.innerHTML = "<div class='readout'><span>stage <b>" + st + "</b> of " + (stages.length - 1) + "</span><span>rows (max column height) <b>" + Math.max.apply(null, h) + "</b></span>" +
        (red ? "<span>this stage: <b>" + red.FA + "</b> full adders, <b>" + red.HA + "</b> half adders</span>" : "<span><b>two rows left:</b> one carry-propagate adder of " + last.length + " bits finishes the job</span>") + "</div>" +
        "<div class='readout'><span>total: <b>" + (stages.length - 1) + "</b> stages (≈ " + (stages.length - 1) + " full-adder delays), <b>" + FA + "</b> FA, <b>" + HA + "</b> HA</span><span>start height " + Math.max.apply(null, stages[0].h) + "</span></div>" +
        "<p class='simnote'>Blue groups of three are full adders (3 dots in, 1 sum in the same column + 1 carry into the next): orange pairs are half adders; grey dots pass through. " +
        (method === "wallace" ? "Wallace reduces as much as possible in every stage." : "Dadda reduces only as much as needed to reach the next height in the sequence 2, 3, 4, 6, 9, 13…: same number of stages, fewer adders, a wider final adder.") + "</p>";
      prevB.disabled = st === 0; nextB.disabled = st === stages.length - 1;
    }
    var prevB = el("button", { type: "button", class: "btn small", text: "◀ Stage", onclick: function () { if (st > 0) { st--; draw(); } } });
    var nextB = el("button", { type: "button", class: "btn small primary", text: "Stage ▶", onclick: function () { if (st < stages.length - 1) { st++; draw(); } } });
    function reset() { st = 0; compute(); draw(); }
    root.appendChild(el("div", { class: "simbar" }, [
      UI.seg([[8, "8 × 8"], [16, "16 × 16"]], W, function (v) { W = v; reset(); }),
      UI.seg([["and", "AND array (W rows)"], ["booth", "Booth radix-4 (W/2 rows)"]], src, function (v) { src = v; reset(); }),
      UI.seg([["wallace", "Wallace"], ["dadda", "Dadda"]], method, function (v) { method = v; reset(); }),
      prevB, nextB
    ]));
    root.appendChild(svgBox);
    root.appendChild(info);
    reset();
  }

  function init(root) {
    var b1 = el("div"), b2 = el("div");
    boothTab(b1); treeTab(b2);
    b2.hidden = true;
    root.appendChild(el("div", { class: "simbar" }, [UI.seg([["booth", "Booth recoding"], ["tree", "Partial-product tree"]], "booth", function (v) { b1.hidden = v !== "booth"; b2.hidden = v !== "tree"; })]));
    root.appendChild(b1); root.appendChild(b2);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="mult"]').forEach(init);
  });
})();
