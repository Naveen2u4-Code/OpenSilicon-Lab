/* D05 · Parallel-prefix network explorer. Serial (ripple), Sklansky, Brent-Kung and
   Kogge-Stone carry networks drawn level by level, with their depth, operator count,
   maximum fanout and longest wire. Click a bit to highlight the cells that compute its
   carry. Every network is checked: bit i must end up covering bits [i:0]. */
(function () {
  "use strict";
  var el = UI.el;

  /* a network = list of levels; each level = list of [i, j]: cell at bit i combines with node j */
  var NETS = {
    serial: { name: "Serial (ripple)", build: function (W) { var L = []; for (var i = 1; i < W; i++) L.push([[i, i - 1]]); return L; } },
    sklansky: { name: "Sklansky", build: function (W) {
      var L = [], lv = Math.log2(W);
      for (var l = 0; l < lv; l++) { var c = []; for (var i = 0; i < W; i++) if ((i >> l) & 1) c.push([i, ((i >> l) << l) - 1]); L.push(c); }
      return L;
    } },
    bk: { name: "Brent-Kung", build: function (W) {
      var L = [], lv = Math.log2(W), l, i, c;
      for (l = 0; l < lv; l++) { c = []; for (i = 0; i < W; i++) if ((i + 1) % (1 << (l + 1)) === 0) c.push([i, i - (1 << l)]); L.push(c); }
      for (l = lv - 2; l >= 0; l--) { c = []; for (i = 3 * (1 << l) - 1; i < W; i += 1 << (l + 1)) c.push([i, i - (1 << l)]); if (c.length) L.push(c); }
      return L;
    } },
    ks: { name: "Kogge-Stone", build: function (W) {
      var L = [], lv = Math.log2(W);
      for (var l = 0; l < lv; l++) { var c = []; for (var i = 1 << l; i < W; i++) c.push([i, i - (1 << l)]); L.push(c); }
      return L;
    } }
  };

  function analyse(W, L) {
    // lo[i] = lowest bit covered by node i so far; also track fanout and wire length
    var lo = [], ok = true, ops = 0, fan = 0, wire = 0;
    for (var i = 0; i < W; i++) lo.push(i);
    L.forEach(function (lev) {
      var f = {}, nlo = lo.slice();
      lev.forEach(function (c) {
        if (lo[c[0]] !== c[1] + 1) ok = false;            // must join contiguous ranges
        nlo[c[0]] = lo[c[1]];
        f[c[1]] = (f[c[1]] || 0) + 1;
        wire = Math.max(wire, c[0] - c[1]);
        ops++;
      });
      Object.keys(f).forEach(function (k) { fan = Math.max(fan, f[k] + 1); });   // +1: the node's own column
      lo = nlo;
    });
    lo.forEach(function (x) { if (x !== 0) ok = false; });
    return { ok: ok, ops: ops, depth: L.length, fan: fan, wire: wire };
  }

  function init(root) {
    var W = 16, nid = "ks", pick = 13;
    var box = el("div", { class: "pfxbox" });
    var stats = el("div", { class: "table-scroll" });
    var note = el("p", { class: "simnote" });

    function cone(L, bit) {
      // walk back from the output of `bit`: which cells feed it?
      var used = {}, need = {}; need[bit] = true;
      for (var l = L.length - 1; l >= 0; l--) {
        var nn = Object.assign({}, need);
        L[l].forEach(function (c) { if (need[c[0]]) { used[l + ":" + c[0]] = true; nn[c[1]] = true; } });
        need = nn;
      }
      return used;
    }

    function draw() {
      var L = NETS[nid].build(W), a = analyse(W, L), used = cone(L, pick);
      var cw = W <= 16 ? 34 : 19, rh = 34, left = 30, top = 34, H = top + (L.length + 1) * rh + 26, Wd = left + W * cw + 10;
      function x(i) { return left + (W - 1 - i) * cw + cw / 2; }     // MSB on the left
      var s = "<svg viewBox='0 0 " + Wd + " " + H + "' class='pfxsvg' style='max-width:" + Math.round(Wd * 1.6) + "px' role='img' aria-label='" + NETS[nid].name + " prefix network'>";
      for (var i = 0; i < W; i++) {
        s += "<text x='" + x(i) + "' y='18' text-anchor='middle' class='pfxlab" + (i === pick ? " on" : "") + "' data-bit='" + i + "'>" + i + "</text>";
        s += "<line x1='" + x(i) + "' y1='" + (top - 6) + "' x2='" + x(i) + "' y2='" + (H - 20) + "' class='pfxv" + (i === pick ? " on" : "") + "'/>";
      }
      L.forEach(function (lev, l) {
        var y = top + (l + 1) * rh;
        lev.forEach(function (c) {
          var on = used[l + ":" + c[0]];
          s += "<path d='M" + x(c[1]) + "," + (y - rh + 8) + " L" + x(c[0]) + "," + (y - 5) + "' class='pfxw" + (on ? " on" : "") + "'/>";
        });
        lev.forEach(function (c) {
          var on = used[l + ":" + c[0]];
          s += "<circle cx='" + x(c[0]) + "' cy='" + y + "' r='" + (W <= 16 ? 6.5 : 4.5) + "' class='pfxc" + (on ? " on" : "") + "'/>";
        });
        s += "<text x='4' y='" + (y + 4) + "' class='pfxlab'>" + (l + 1) + "</text>";
      });
      s += "<text x='" + x(pick) + "' y='" + (H - 6) + "' text-anchor='middle' class='pfxlab on'>c" + (pick + 1) + "</text>";
      box.innerHTML = s + "</svg>";
      box.querySelectorAll("[data-bit]").forEach(function (t) { t.style.cursor = "pointer"; t.addEventListener("click", function () { pick = +t.dataset.bit; draw(); }); });

      var rows = Object.keys(NETS).map(function (k) {
        var r = analyse(W, NETS[k].build(W));
        return "<tr" + (k === nid ? " class='cur'" : "") + "><td>" + NETS[k].name + "</td><td>" + r.depth + "</td><td>" + r.ops + "</td><td>" + r.fan + "</td><td>" + r.wire + "</td><td>" + (r.ok ? "✓" : "✗") + "</td></tr>";
      }).join("");
      stats.innerHTML = "<table class='tt pfxt'><tr><th>network</th><th>levels (delay)</th><th>prefix cells (area)</th><th>max fanout</th><th>longest wire (bits)</th><th>correct</th></tr>" + rows + "</table>";
      var nu = Object.keys(used).length;
      note.innerHTML = "<b>" + NETS[nid].name + ", " + W + " bits:</b> " + a.depth + " levels, " + a.ops + " cells. The carry into bit " + (pick + 1) + " (orange) uses " + nu + " cells. " + ({
        serial: "One cell per level: the minimum area, and the ripple adder's linear delay.",
        sklansky: "Minimum depth with few cells, but one node drives half the bits at the last level: the fanout grows with W, so in silicon that wire needs big buffers.",
        bk: "About 2W cells and fanout 2, at the cost of almost twice the levels: a good choice when area and wiring matter more than the last bit of speed.",
        ks: "Minimum depth and fanout 2, but the most cells and wires that span half the adder at the top level. The fastest choice for wide, timing-critical adders (the lab's ks.sv)."
      })[nid] + " Click a bit number to trace its carry.";
    }

    root.appendChild(el("div", { class: "simbar" }, [
      UI.seg(Object.keys(NETS).map(function (k) { return [k, NETS[k].name]; }), nid, function (v) { nid = v; draw(); }),
      UI.seg([[8, "8"], [16, "16"], [32, "32 bits"]], W, function (v) { W = v; pick = W - 3; draw(); })
    ]));
    root.appendChild(box);
    root.appendChild(note);
    root.appendChild(stats);
    draw();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="prefix"]').forEach(init);
  });
})();
