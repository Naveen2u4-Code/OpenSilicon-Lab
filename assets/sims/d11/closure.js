/* D11 · Coverage closure: the lab's four covergroups, filled by the lab's two stimulus classes
   (alu_tx: uniform; alu_corner_tx: corner classes, a == b, idle gaps) or by weights you choose.
   Coverage per covergroup = bins hit / bins, as Verilator's get_inst_coverage() counts it;
   total = mean of the four, as alu_coverage::total(). Random numbers: xorshift32 per seed. */
(function () {
  "use strict";
  var el = UI.el;
  var OPS = ["ADD", "SUB", "AND", "OR", "XOR", "SHL", "SHR", "SAR"];
  var CLS = ["0x00", "0x7F", "0x80", "0xFF", "pos", "neg"];
  var CORN = ["SUB a==b", "ADD ovf", "SUB ovf", "0x80+0x80", "zero", "gap"];

  function Rng(seed) { this.s = ((seed | 0) ^ 0x9E3779B9) >>> 0; for (var i = 0; i < 4; i++) this.u(); }
  Rng.prototype.u = function () { var s = this.s; s = (s ^ (s << 13)) >>> 0; s = (s ^ (s >>> 17)) >>> 0; s = (s ^ (s << 5)) >>> 0; this.s = s; return s; };
  Rng.prototype.f = function () { return this.u() / 4294967296; };
  Rng.prototype.int = function (n) { return Math.floor(this.f() * n); };
  Rng.prototype.pick = function (w) { var t = 0, i; for (i = 0; i < w.length; i++) t += w[i]; var r = this.f() * t; for (i = 0; i < w.length; i++) { if ((r -= w[i]) < 0) return i; } return w.length - 1; };

  function cls(x) { return x === 0 ? 0 : x === 0x7f ? 1 : x === 0x80 ? 2 : x === 0xff ? 3 : x < 0x80 ? 4 : 5; }
  function valueOf(k, r) { return [0, 0x7f, 0x80, 0xff][k] !== undefined ? [0, 0x7f, 0x80, 0xff][k] : (k === 4 ? 1 + r.int(126) : 0x81 + r.int(126)); }
  function alu(op, a, b) {
    var y = 0, v = 0, sa = a > 127 ? a - 256 : a, sb = b > 127 ? b - 256 : b, s;
    if (op === 0) { y = (a + b) & 255; s = sa + sb; v = s > 127 || s < -128 ? 1 : 0; }
    else if (op === 1) { y = (a - b) & 255; s = sa - sb; v = s > 127 || s < -128 ? 1 : 0; }
    else if (op === 2) y = a & b; else if (op === 3) y = a | b; else if (op === 4) y = a ^ b;
    else if (op === 5) y = (a << 1) & 255; else if (op === 6) y = a >> 1; else y = (a >> 1) | (a & 128);
    return { y: y, v: v };
  }

  /* o: { mode: rand|corner|custom, w: [6 class weights], same: 0..1, gap: 0..1, opw: [8] } */
  function gen(o, r) {
    var op, a, b, gap = 0;
    if (o.mode === "rand") { op = r.int(8); a = r.int(256); b = r.int(256); }
    else {
      var w = o.mode === "corner" ? [1, 1, 1, 1, 2, 2] : o.w, same = o.mode === "corner" ? 0.2 : o.same, pg = o.mode === "corner" ? 0.5 : o.gap;
      op = o.mode === "custom" ? r.pick(o.opw) : r.int(8);
      a = valueOf(r.pick(w), r);
      b = r.f() < same ? a : valueOf(r.pick(w), r);
      gap = r.f() < pg ? 1 : 0;
    }
    return { op: op, a: a, b: b, gap: gap };
  }

  function State() {
    this.op = [0, 0, 0, 0, 0, 0, 0, 0]; this.ca = [0, 0, 0, 0, 0, 0]; this.cb = [0, 0, 0, 0, 0, 0];
    this.x = []; for (var i = 0; i < 48; i++) this.x.push(0);
    this.corn = [0, 0, 0, 0, 0, 0];
  }
  State.prototype.sample = function (t) {
    var r = alu(t.op, t.a, t.b), ka = cls(t.a);
    this.op[t.op]++; this.ca[ka]++; this.cb[cls(t.b)]++; this.x[t.op * 6 + ka]++;
    if (t.op === 1 && t.a === t.b) this.corn[0]++;
    if (t.op === 0 && r.v) this.corn[1]++;
    if (t.op === 1 && r.v) this.corn[2]++;
    if (t.op === 0 && t.a === 0x80 && t.b === 0x80) this.corn[3]++;
    if (r.y === 0) this.corn[4]++;
    if (t.gap) this.corn[5]++;
  };
  function hits(a) { var n = 0; for (var i = 0; i < a.length; i++) if (a[i]) n++; return n; }
  State.prototype.cov = function () {
    var g1 = hits(this.op) / 8, g2 = (hits(this.ca) + hits(this.cb)) / 12, g3 = (hits(this.op) + hits(this.ca) + hits(this.x)) / 62, g4 = hits(this.corn) / 6;
    return { g: [g1, g2, g3, g4].map(function (v) { return v * 100; }), total: (g1 + g2 + g3 + g4) * 25 };
  };

  function run(o, seed, n) {
    var r = new Rng(seed), s = new State(), curve = [], closed = -1;
    for (var i = 1; i <= n; i++) {
      s.sample(gen(o, r));
      var c = s.cov().total; curve.push(c);
      if (closed < 0 && c >= 99.9999) closed = i;
    }
    return { s: s, curve: curve, closed: closed };
  }

  function drawCurve(cv, runs, n) {
    var dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = 190;
    cv.style.height = H + "px"; cv.width = W * dpr; cv.height = H * dpr;
    var c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    var L = 40, R = 10, T = 10, B = 26, css = Wave.css;
    c.font = "11px " + css("--mono"); c.fillStyle = css("--ink-2"); c.textAlign = "right"; c.textBaseline = "middle";
    [0, 25, 50, 75, 100].forEach(function (v) {
      var y = H - B - (H - T - B) * v / 100; c.fillText(v + "%", L - 5, y);
      c.strokeStyle = css("--line"); c.beginPath(); c.moveTo(L, y); c.lineTo(W - R, y); c.stroke();
    });
    c.textAlign = "center"; c.textBaseline = "top"; c.fillText("transactions → " + n, L + (W - L - R) / 2, H - B + 8);
    runs.forEach(function (rr) {
      c.strokeStyle = rr.col; c.lineWidth = rr.main ? 2.2 : 1.2; c.globalAlpha = rr.main ? 1 : 0.6; c.beginPath();
      rr.curve.forEach(function (v, i) { var x = L + (W - L - R) * (i + 1) / n, y = H - B - (H - T - B) * v / 100; if (i) c.lineTo(x, y); else c.moveTo(x, y); });
      c.stroke(); c.globalAlpha = 1;
      if (rr.closed > 0) {
        var x = L + (W - L - R) * rr.closed / n;
        c.fillStyle = rr.col; c.beginPath(); c.arc(x, T + 6, 4, 0, 7); c.fill();
      }
    });
  }

  function init(root) {
    var o = { mode: "rand", w: [1, 1, 1, 1, 2, 2], same: 0.2, gap: 0.5, opw: [1, 1, 1, 1, 1, 1, 1, 1] }, seed = 1, n = 500;
    var bar = el("div", { class: "simbar" }), bar2 = el("div", { class: "simbar" }), custom = el("div", { class: "simbar" });
    bar.appendChild(UI.seg([["rand", "alu_tx (uniform)"], ["corner", "alu_corner_tx"], ["custom", "your weights"]], o.mode, function (v) { o.mode = v; render(); }));
    bar2.appendChild(UI.slider("seed", 1, 50, 1, seed, String, function (v) { seed = v; render(); }));
    bar2.appendChild(UI.slider("transactions", 50, 2000, 50, n, String, function (v) { n = v; render(); }));
    var avgBtn = el("button", { type: "button", class: "btn small", text: "closure over 50 seeds" });
    bar2.appendChild(avgBtn);
    CLS.forEach(function (name, k) {
      custom.appendChild(UI.slider("w(" + name + ")", 0, 8, 1, o.w[k], String, function (v) { o.w[k] = v; render(); }));
    });
    custom.appendChild(UI.slider("P(a == b)", 0, 0.6, 0.05, o.same, function (v) { return v.toFixed(2); }, function (v) { o.same = v; render(); }));
    custom.appendChild(UI.slider("P(gap)", 0, 0.8, 0.05, o.gap, function (v) { return v.toFixed(2); }, function (v) { o.gap = v; render(); }));
    custom.appendChild(UI.slider("w(ADD)", 1, 8, 1, 1, String, function (v) { o.opw[0] = v; render(); }));
    var cv = el("canvas", { class: "wavecanvas" }), info = el("div", { class: "readout" }), avg = el("div", { class: "readout" });
    var grids = el("div", { style: "display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:.8rem;align-items:start" });
    var gx = el("div", { class: "ttwrap", style: "max-height:none" }), gc = el("div", { class: "ttwrap", style: "max-height:none" });
    grids.appendChild(gx); grids.appendChild(gc);
    var note = el("p", { class: "simnote" });
    root.appendChild(bar); root.appendChild(bar2); root.appendChild(custom); root.appendChild(cv); root.appendChild(info);
    root.appendChild(grids); root.appendChild(avg); root.appendChild(note);

    avgBtn.addEventListener("click", function () {
      var xs = [], miss = 0;
      for (var sd = 1; sd <= 50; sd++) { var r = run(o, sd, 5000); if (r.closed > 0) xs.push(r.closed); else miss++; }
      xs.sort(function (a, b) { return a - b; });
      avg.innerHTML = xs.length ? "<span>50 seeds, up to 5000 transactions: closed <b>" + xs.length + "</b></span><span>fastest <b>" + xs[0] + "</b>, median <b>" + xs[Math.floor(xs.length / 2)] + "</b>, slowest <b>" + xs[xs.length - 1] + "</b></span>" + (miss ? "<span><b style='color:#d64545'>" + miss + " never closed</b></span>" : "")
        : "<span><b style='color:#d64545'>no seed reaches 100 % in 5000 transactions</b>: some bin is unreachable with these weights</span>";
    });

    function heat(k) { return k ? "background:color-mix(in srgb, var(--digital) " + Math.min(85, 18 + k * 6) + "%, transparent)" : "background:rgba(214,69,69,.18)"; }
    function render() {
      custom.style.display = o.mode === "custom" ? "" : "none";
      avg.innerHTML = "";
      var main = run(o, seed, n), other = run({ mode: o.mode === "rand" ? "corner" : "rand", w: o.w, same: o.same, gap: o.gap, opw: o.opw }, seed, n);
      drawCurve(cv, [{ curve: other.curve, closed: other.closed, col: "#8b90a5" }, { curve: main.curve, closed: main.closed, col: "#5b5bd6", main: true }], n);
      var c = main.s.cov();
      info.innerHTML = "<span>total <b>" + c.total.toFixed(2) + " %</b></span><span>cg_op " + c.g[0].toFixed(1) + "</span><span>cg_operands " + c.g[1].toFixed(1) + "</span><span>cg_cross " + c.g[2].toFixed(1) + "</span><span>cg_corners " + c.g[3].toFixed(1) + "</span>" +
        "<span>" + (main.closed > 0 ? "100 % after <b>" + main.closed + "</b> transactions" : "<b style='color:#d64545'>not closed</b> in " + n) + "</span><span style='color:var(--ink-3)'>grey line: " + (o.mode === "rand" ? "alu_corner_tx" : "alu_tx") + ", same seed</span>";
      var h = "<table class='tt'><tr><th>cross op × a</th>" + CLS.map(function (x) { return "<th>" + x + "</th>"; }).join("") + "</tr>";
      OPS.forEach(function (name, i) {
        h += "<tr><td>" + name + "</td>";
        for (var k = 0; k < 6; k++) { var v = main.s.x[i * 6 + k]; h += "<td style='" + heat(v) + "'>" + v + "</td>"; }
        h += "</tr>";
      });
      gx.innerHTML = h + "</table>";
      var g = "<table class='tt'><tr><th>cg_corners</th><th>hits</th></tr>";
      CORN.forEach(function (name, k) { var v = main.s.corn[k]; g += "<tr><td style='text-align:left'>" + name + "</td><td style='" + heat(v) + "'>" + v + "</td></tr>"; });
      g += "<tr><th>cg_operands</th><th>a / b</th></tr>";
      CLS.forEach(function (name, k) { g += "<tr><td style='text-align:left'>" + name + "</td><td style='" + heat(Math.min(main.s.ca[k], main.s.cb[k])) + "'>" + main.s.ca[k] + " / " + main.s.cb[k] + "</td></tr>"; });
      gc.innerHTML = g + "</table>";
      var msg;
      if (o.mode === "rand") msg = "Uniform operands hit a value like 0x80 with probability 1/256, so the corner columns of the cross and the corner bins stay red for hundreds of transactions; idle gaps never happen at all, so 'gap' can never close. More transactions do not fix a bin that the distribution cannot reach.";
      else if (o.mode === "corner") msg = "alu_corner_tx puts half the weight on the four corner values and forces a == b one time in five: every bin is reachable, and the last one to fill is usually 0x80 + 0x80 (probability about 0.5 % per transaction). This is why the lab's closure test needs a different number of transactions for each seed.";
      else msg = "Tune the weights to close faster: raise w(0x80) and w(ADD) for the 0x80 + 0x80 corner, but watch the other bins. Set a weight to 0 and its column can never fill: coverage then tells you that a constraint is too tight.";
      note.textContent = msg;
    }
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="closure"]').forEach(init); });
})();
