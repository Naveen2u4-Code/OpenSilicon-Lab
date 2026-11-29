/* D01 · Combinational blocks: ripple-carry adder with live carry propagation,
   4:1 multiplexer, 1:4 demultiplexer, 2:4 decoder, 4:2 priority encoder, 4-bit magnitude comparator. */
(function () {
  "use strict";
  var el = UI.el;

  function bitsRow(label, n, value, onchange) {
    var row = el("div", { class: "inrow" }, [el("span", { class: "inlab", text: label })]);
    var btns = [];
    for (var i = n - 1; i >= 0; i--) {
      (function (i) {
        var b = UI.bit({ label: label + i, value: (value >> i) & 1, onchange: function () {
          var v = 0; btns.forEach(function (x) { v |= x.get() << x.idx; }); onchange(v);
        } });
        b.idx = i; btns.push(b); row.appendChild(b);
      })(i);
    }
    row.setValue = function (v) { btns.forEach(function (x) { x.set((v >> x.idx) & 1, true); }); };
    return row;
  }

  /* ---------------- ripple-carry adder ---------------- */
  function adder(box) {
    var a = 0b1011, b = 0b0101, cin = 0, c = [0, 0, 0, 0, 0], timer = null, steps = 0, hist = [], delay = 450, changed = [];
    function maj(x, y, z) { return (x & y) | (z & (x ^ y)); }
    function bit(v, i) { return (v >> i) & 1; }
    function sumBits() { var s = 0; for (var i = 0; i < 4; i++) s |= (bit(a, i) ^ bit(b, i) ^ c[i]) << i; return s; }
    function settled() { for (var i = 0; i < 4; i++) if (maj(bit(a, i), bit(b, i), c[i]) !== c[i + 1]) return false; return c[0] === cin; }

    var stages = el("div", { class: "fastages" });
    var status = el("div", { class: "simnote" });
    var canvas = el("canvas", { class: "wavecanvas" });
    var result = el("div", { class: "bigexpr" });

    function record() { hist.push({ s: sumBits(), c4: c[4] }); }
    function start() {
      clearInterval(timer); steps = 0; hist = []; changed = [];
      c[0] = cin; record();
      if (settled()) { draw(); return; }
      timer = setInterval(function () {
        var nc = c.slice(); changed = [];
        for (var i = 0; i < 4; i++) { nc[i + 1] = maj(bit(a, i), bit(b, i), c[i]); if (nc[i + 1] !== c[i + 1]) changed.push(i); }
        c = nc; steps++; record(); draw();
        if (settled()) { clearInterval(timer); changed = []; draw(); }
      }, delay);
      draw();
    }

    function draw() {
      stages.innerHTML = "";
      for (var i = 3; i >= 0; i--) {
        var s = bit(a, i) ^ bit(b, i) ^ c[i];
        var act = changed.indexOf(i) !== -1;
        stages.appendChild(el("div", { class: "carrywire" + (c[i + 1] ? " on" : ""), html: "<span>C" + (i + 1) + "=" + c[i + 1] + "</span>" }));
        stages.appendChild(el("div", { class: "fa" + (act ? " active" : ""), html:
          "<b>FA" + i + "</b><span>A" + i + "=" + bit(a, i) + " B" + i + "=" + bit(b, i) + "</span>" +
          "<span class='fas" + (s ? " on" : "") + "'>S" + i + " = " + s + "</span>" }));
      }
      stages.appendChild(el("div", { class: "carrywire" + (c[0] ? " on" : ""), html: "<span>Cin=" + c[0] + "</span>" }));
      var done = settled() && !timer_running();
      var S = sumBits(), total = a + b + cin;
      result.innerHTML = a + " + " + b + (cin ? " + 1" : "") + " = " +
        "<span class='" + (done ? "" : "muted") + "'>" + (c[4] ? "1 " : "") + S.toString(2).padStart(4, "0") + "<sub>2</sub> = " + (c[4] * 16 + S) + "</span>" +
        (done ? "" : " <span class='warnline'>settling…</span>");
      status.innerHTML = done
        ? "Settled after <b>" + steps + "</b> carry delay" + (steps === 1 ? "" : "s") + " (t<sub>c</sub>). " +
          (steps === 4 ? "This is the worst case: the carry rippled through every stage. Delay grows linearly with width, which is why fast adders (carry-lookahead, D05) exist." :
           steps === 0 ? "No carry had to move." : "") +
          (c[4] !== 0 || total > 15 ? " Carry out C4 = 1: the result needs a 5th bit." : "")
        : "Carry rippling: t = " + steps + "·t<sub>c</sub>. Watch the sum bits flip to wrong intermediate values (glitches) before they settle.";
      var sig = [
        { name: "S", bus: true, values: hist.map(function (h) { return h.s; }) },
        { name: "C4", values: hist.map(function (h) { return h.c4; }) }
      ];
      for (var k = 0; k < 4; k++) (function (k) { sig.push({ name: "S" + k, values: hist.map(function (h) { return (h.s >> k) & 1; }) }); })(k);
      Wave.draw(canvas, sig, { capacity: 6, rowH: 28, labelW: 40, edges: [0, 1, 2, 3, 4, 5] });
    }
    function timer_running() { return !settled(); }

    var rowA = bitsRow("A", 4, a, function (v) { a = v; start(); });
    var rowB = bitsRow("B", 4, b, function (v) { b = v; start(); });
    var cinB = UI.bit({ label: "Cin", value: cin, onchange: function (v) { cin = v; start(); } });
    var spd = UI.slider("Carry delay t_c", 150, 1200, 50, delay, function (v) { return v + " ms"; }, function (v) { delay = v; });
    box.appendChild(el("div", { class: "simbar" }, [rowA, rowB, el("div", { class: "inrow" }, [cinB])]));
    box.appendChild(el("div", { class: "btnrow" }, [
      el("button", { type: "button", class: "btn small", text: "Worst case: 1111 + 0001", onclick: function () { a = 15; b = 1; cin = 0; rowA.setValue(a); rowB.setValue(b); cinB.set(0, true); c = [0, 0, 0, 0, 0]; start(); } }),
      el("button", { type: "button", class: "btn small", text: "0111 + 1001", onclick: function () { a = 7; b = 9; cin = 0; rowA.setValue(a); rowB.setValue(b); cinB.set(0, true); start(); } }),
      el("button", { type: "button", class: "btn small", text: "Replay", onclick: function () { c = [0, 0, 0, 0, 0]; start(); } }),
      el("div", { class: "controls", style: "margin:0;min-width:220px" }, [spd])
    ]));
    box.appendChild(result);
    box.appendChild(el("div", { class: "fascroll" }, [stages]));
    box.appendChild(status);
    box.appendChild(el("div", { class: "eyebrow", style: "margin-top:.8rem", text: "Outputs over time (one column = one carry delay)" }));
    box.appendChild(canvas);
    c = [0, 0, 0, 0, 0];
    start();
  }

  /* ---------------- 4:1 multiplexer ---------------- */
  function mux(box) {
    var I = [0, 1, 1, 0], s1 = 1, s0 = 0;
    var pic = el("div"), eq = el("div", { class: "simnote" });
    var ins = el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Data" })]);
    [0, 1, 2, 3].forEach(function (i) { ins.appendChild(UI.bit({ label: "I" + i, value: I[i], onchange: function (v) { I[i] = v; draw(); } })); });
    var sels = el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Select" }),
      UI.bit({ label: "S1", value: s1, onchange: function (v) { s1 = v; draw(); } }),
      UI.bit({ label: "S0", value: s0, onchange: function (v) { s0 = v; draw(); } })]);
    function draw() {
      var k = s1 * 2 + s0, y = I[k];
      var hi = "var(--ok)", lo = "var(--ink-3)", svg = '<svg viewBox="0 0 300 170" width="300" height="170">';
      for (var i = 0; i < 4; i++) {
        var yy = 25 + i * 30;
        svg += '<line x1="40" y1="' + yy + '" x2="110" y2="' + yy + '" stroke="' + (I[i] ? hi : lo) + '" stroke-width="' + (i === k ? 4 : 2) + '"/>';
        svg += '<text x="8" y="' + (yy + 4) + '" fill="var(--ink-2)" font-size="12" font-family="monospace">I' + i + "=" + I[i] + "</text>";
      }
      svg += '<path d="M110,8 L170,30 L170,120 L110,142 Z" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/>';
      svg += '<line x1="112" y1="' + (25 + k * 30) + '" x2="168" y2="75" stroke="' + (y ? hi : lo) + '" stroke-width="3" stroke-dasharray="4 3"/>';
      svg += '<line x1="170" y1="75" x2="240" y2="75" stroke="' + (y ? hi : lo) + '" stroke-width="4"/>';
      svg += '<text x="246" y="80" fill="var(--ink)" font-size="14" font-family="monospace" font-weight="bold">Y=' + y + "</text>";
      svg += '<line x1="130" y1="135" x2="130" y2="162" stroke="' + (s1 ? hi : lo) + '" stroke-width="2"/><text x="112" y="168" font-size="11" fill="var(--ink-2)" font-family="monospace">S1</text>';
      svg += '<line x1="152" y1="128" x2="152" y2="162" stroke="' + (s0 ? hi : lo) + '" stroke-width="2"/><text x="156" y="168" font-size="11" fill="var(--ink-2)" font-family="monospace">S0</text>';
      pic.innerHTML = svg + "</svg>";
      var terms = ["S1'S0'·I0", "S1'S0·I1", "S1S0'·I2", "S1S0·I3"].map(function (t, i) { return i === k ? "<b class='hl'>" + t + "</b>" : t; });
      eq.innerHTML = "Y = " + terms.join(" + ") + "<br>Select = " + s1 + s0 + "<sub>2</sub> = " + k + ", so Y follows I" + k + ". Verilog: <code>assign y = sel[1] ? (sel[0] ? i3 : i2) : (sel[0] ? i1 : i0);</code> or <code>assign y = i[sel];</code>";
    }
    box.appendChild(el("div", { class: "simbar" }, [ins, sels]));
    box.appendChild(pic); box.appendChild(eq);
    draw();
  }

  /* ---------------- 1:4 demultiplexer ---------------- */
  function demux(box) {
    var d = 1, s1 = 1, s0 = 0;
    var leds = [0, 1, 2, 3].map(function (i) { return UI.led("Y" + i); });
    var tt = el("div");
    function draw() {
      var k = s1 * 2 + s0;
      leds.forEach(function (l, i) { l.set(i === k ? d : 0); });
      var rows = "<tr><th>S1</th><th>S0</th><th>Y3</th><th>Y2</th><th>Y1</th><th>Y0</th></tr>";
      for (var r = 0; r < 4; r++) {
        rows += "<tr class='" + (r === k ? "cur" : "") + "'><td>" + (r >> 1) + "</td><td>" + (r & 1) + "</td>" +
          [3, 2, 1, 0].map(function (i) { return "<td>" + (i === r ? "D" : "0") + "</td>"; }).join("") + "</tr>";
      }
      tt.innerHTML = "<table class='tt'>" + rows + "</table><p class='simnote'>The demux is the mirror image of the mux: one data input D is steered to output Y" + k + ", and the other outputs stay 0. " +
        "Y<sub>k</sub> = D·(select = k). It is a 2:4 decoder whose enable input is the data, so in Verilog: <code>assign y = d &lt;&lt; sel;</code> for a 4-bit y.</p>";
    }
    box.appendChild(el("div", { class: "simbar" }, [el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Inputs" }),
      UI.bit({ label: "D", value: d, onchange: function (v) { d = v; draw(); } }),
      UI.bit({ label: "S1", value: s1, onchange: function (v) { s1 = v; draw(); } }),
      UI.bit({ label: "S0", value: s0, onchange: function (v) { s0 = v; draw(); } })]),
      el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Outputs" })].concat(leds.slice().reverse()))]));
    box.appendChild(tt);
    draw();
  }

  /* ---------------- 2:4 decoder ---------------- */
  function decoder(box) {
    var en = 1, a1 = 1, a0 = 0;
    var leds = [0, 1, 2, 3].map(function (i) { return UI.led("Y" + i); });
    var tt = el("div");
    function draw() {
      var k = a1 * 2 + a0;
      leds.forEach(function (l, i) { l.set(en && i === k ? 1 : 0); });
      var rows = "<tr><th>EN</th><th>A1</th><th>A0</th><th>Y3</th><th>Y2</th><th>Y1</th><th>Y0</th></tr>";
      rows += "<tr class='" + (!en ? "cur" : "") + "'><td>0</td><td>X</td><td>X</td><td>0</td><td>0</td><td>0</td><td>0</td></tr>";
      for (var r = 0; r < 4; r++) {
        rows += "<tr class='" + (en && r === k ? "cur" : "") + "'><td>1</td><td>" + (r >> 1) + "</td><td>" + (r & 1) + "</td>" +
          [3, 2, 1, 0].map(function (i) { return "<td>" + (i === r ? 1 : 0) + "</td>"; }).join("") + "</tr>";
      }
      tt.innerHTML = "<table class='tt'>" + rows + "</table><p class='simnote'>Each output is one minterm: Y0 = EN·A1'A0', Y1 = EN·A1'A0, Y2 = EN·A1A0', Y3 = EN·A1A0. Decoders select memory rows and drive chip-select lines.</p>";
    }
    box.appendChild(el("div", { class: "simbar" }, [el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Inputs" }),
      UI.bit({ label: "EN", value: en, onchange: function (v) { en = v; draw(); } }),
      UI.bit({ label: "A1", value: a1, onchange: function (v) { a1 = v; draw(); } }),
      UI.bit({ label: "A0", value: a0, onchange: function (v) { a0 = v; draw(); } })]),
      el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Outputs" })].concat(leds.slice().reverse()))]));
    box.appendChild(tt);
    draw();
  }

  /* ---------------- 4:2 priority encoder ---------------- */
  function encoder(box) {
    var d = 0b0110;
    var out = el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Outputs" })]);
    var y1 = UI.led("Y1"), y0 = UI.led("Y0"), v = UI.led("V");
    out.appendChild(y1); out.appendChild(y0); out.appendChild(v);
    var note = el("div");
    function draw() {
      var top = -1;
      for (var i = 3; i >= 0; i--) if ((d >> i) & 1) { top = i; break; }
      y1.set(top >= 0 ? (top >> 1) & 1 : 0); y0.set(top >= 0 ? top & 1 : 0); v.set(top >= 0 ? 1 : 0);
      var rows = "<tr><th>D3</th><th>D2</th><th>D1</th><th>D0</th><th>Y1</th><th>Y0</th><th>V</th></tr>";
      [["0", "0", "0", "0", "X", "X", "0", -1], ["0", "0", "0", "1", "0", "0", "1", 0], ["0", "0", "1", "X", "0", "1", "1", 1], ["0", "1", "X", "X", "1", "0", "1", 2], ["1", "X", "X", "X", "1", "1", "1", 3]].forEach(function (r) {
        rows += "<tr class='" + (r[7] === top ? "cur" : "") + "'><td>" + r.slice(0, 7).join("</td><td>") + "</td></tr>";
      });
      note.innerHTML = "<table class='tt'>" + rows + "</table><p class='simnote'>The highest-numbered active input wins" + (top >= 0 ? " (now D" + top + ")" : "") + ". V = 0 means no input is active. Used in interrupt controllers.</p>";
    }
    var ins = bitsRow("D", 4, d, function (x) { d = x; draw(); });
    box.appendChild(el("div", { class: "simbar" }, [ins, out]));
    box.appendChild(note);
    draw();
  }

  /* ---------------- 4-bit magnitude comparator ---------------- */
  function comparator(box) {
    var a = 9, b = 12;
    var gt = UI.led("A>B"), eq = UI.led("A=B"), lt = UI.led("A<B");
    var detail = el("div");
    function draw() {
      gt.set(a > b ? 1 : 0); eq.set(a === b ? 1 : 0); lt.set(a < b ? 1 : 0);
      var rows = "<tr><th>bit</th><th>A</th><th>B</th><th>x = A XNOR B</th><th></th></tr>", decided = -1;
      for (var i = 3; i >= 0; i--) {
        var ai = (a >> i) & 1, bi = (b >> i) & 1, x = ai === bi ? 1 : 0;
        var mark = "";
        if (decided < 0 && !x) { decided = i; mark = ai ? "A>B decided here" : "A<B decided here"; }
        rows += "<tr class='" + (i === decided ? "cur" : "") + "'><td>" + i + "</td><td>" + ai + "</td><td>" + bi + "</td><td>" + x + "</td><td class='muted'>" + mark + "</td></tr>";
      }
      detail.innerHTML = "<table class='tt'>" + rows + "</table><p class='simnote'>A = " + a + ", B = " + b + ". Scan from the MSB: the first bit where A and B differ decides. " +
        "A=B = x3·x2·x1·x0; A>B = A3B3' + x3·A2B2' + x3x2·A1B1' + x3x2x1·A0B0'.</p>";
    }
    box.appendChild(el("div", { class: "simbar" }, [
      bitsRow("A", 4, a, function (v) { a = v; draw(); }),
      bitsRow("B", 4, b, function (v) { b = v; draw(); }),
      el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Out" }), gt, eq, lt])]));
    box.appendChild(detail);
    draw();
  }

  function init(root) {
    var tabs = [["adder", "Ripple-carry adder", adder], ["mux", "4:1 MUX", mux], ["demux", "1:4 DEMUX", demux], ["dec", "2:4 Decoder", decoder], ["enc", "Priority encoder", encoder], ["cmp", "Comparator", comparator]];
    var bodies = {};
    var bar = UI.seg(tabs.map(function (t) { return [t[0], t[1]]; }), "adder", function (v) {
      Object.keys(bodies).forEach(function (k) { bodies[k].hidden = k !== v; });
      window.dispatchEvent(new Event("resize"));
    });
    root.appendChild(el("div", { class: "simbar" }, [bar]));
    tabs.forEach(function (t) {
      var b = el("div", { class: "subsim" });
      bodies[t[0]] = b; b.hidden = t[0] !== "adder";
      root.appendChild(b);
      t[2](b);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="combo"]').forEach(init);
  });
})();
