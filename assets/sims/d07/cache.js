/* D07 · Cache simulator. Choose the cache (size, block size, associativity, LRU) and an
   access pattern; the address is split into tag | index | offset, every access is
   classified as a hit or a miss, and the slider replays the cache state access by
   access. AMAT = hit time + miss rate × miss penalty. */
(function () {
  "use strict";
  var el = UI.el;

  // address streams (byte addresses of 4-byte words)
  var PATTERNS = {
    seq:  { name: "Array sum: a[0..255]", gen: function () { var a = []; for (var i = 0; i < 256; i++) a.push(0x1000 + 4 * i); return a; } },
    row:  { name: "16×16 matrix, row by row", gen: function () { var a = []; for (var r = 0; r < 16; r++) for (var c = 0; c < 16; c++) a.push(0x2000 + 4 * (16 * r + c)); return a; } },
    col:  { name: "16×16 matrix, column by column", gen: function () { var a = []; for (var c = 0; c < 16; c++) for (var r = 0; r < 16; r++) a.push(0x2000 + 4 * (16 * r + c)); return a; } },
    conf: { name: "c[i] = a[i] + b[i], arrays 1 KiB apart", gen: function () { var a = []; for (var i = 0; i < 64; i++) { a.push(0x4000 + 4 * i, 0x4400 + 4 * i, 0x4800 + 4 * i); } return a; } },
    loop: { name: "Re-read a 64-word table 4 times", gen: function () { var a = []; for (var k = 0; k < 4; k++) for (var i = 0; i < 64; i++) a.push(0x3000 + 4 * i); return a; } }
  };

  function log2(x) { return Math.round(Math.log(x) / Math.LN2); }

  function simulate(addrs, size, block, ways) {
    var sets = size / block / ways, ob = log2(block), ib = log2(sets);
    var cache = [], t = 0, hist = [];
    for (var s = 0; s < sets; s++) { cache.push([]); for (var w = 0; w < ways; w++) cache[s].push({ v: false, tag: 0, lru: 0 }); }
    var hits = 0;
    addrs.forEach(function (a) {
      var idx = (a >>> ob) & (sets - 1), tag = a >>> (ob + ib), set = cache[idx], hit = false, way = -1;
      t++;
      for (var w = 0; w < ways; w++) if (set[w].v && set[w].tag === tag) { hit = true; way = w; }
      if (!hit) { way = 0; for (var w2 = 1; w2 < ways; w2++) if (!set[w2].v || (set[way].v && set[w2].lru < set[way].lru)) way = w2; set[way].v = true; set[way].tag = tag; }
      set[way].lru = t;
      if (hit) hits++;
      hist.push({ a: a, idx: idx, tag: tag, hit: hit, way: way, snap: cache.map(function (st) { return st.map(function (l) { return l.v ? l.tag : null; }); }) });
    });
    return { hist: hist, hits: hits, sets: sets, ob: ob, ib: ib };
  }

  function init(root) {
    var s = { pat: "conf", size: 512, block: 16, ways: 1, pos: 0, hitT: 1, pen: 50 };
    var out = el("div"), grid = el("div", { class: "table-scroll" });
    var pos = UI.slider("after access", 0, 100, 1, 0, function (v) { return v === 0 ? "all" : v; }, function (v) { s.pos = v; render(); });
    function render() {
      var addrs = PATTERNS[s.pat].gen(), r = simulate(addrs, s.size, s.block, s.ways), n = addrs.length;
      pos.input.max = n;
      var k = s.pos ? s.pos : n, cur = r.hist[k - 1], tb = 32 - r.ob - r.ib;
      var bin = ("0".repeat(32) + (cur.a >>> 0).toString(2)).slice(-32);
      var split = "<div class='rvfields'><div class='rvf imm' style='flex:" + tb + "'><span class='rvbits'>" + bin.slice(0, tb) + "</span><span class='rvname'>tag (" + tb + " bits)</span><span class='rvval'>0x" + cur.tag.toString(16) + "</span></div>" +
        (r.ib ? "<div class='rvf rs1' style='flex:" + Math.max(r.ib, 3) + "'><span class='rvbits'>" + bin.slice(tb, tb + r.ib) + "</span><span class='rvname'>index (" + r.ib + ")</span><span class='rvval'>" + cur.idx + "</span></div>" : "") +
        "<div class='rvf op' style='flex:" + Math.max(r.ob, 3) + "'><span class='rvbits'>" + bin.slice(32 - r.ob) + "</span><span class='rvname'>offset (" + r.ob + ")</span><span class='rvval'></span></div></div>";
      var hitsK = r.hist.slice(0, k).filter(function (h) { return h.hit; }).length, mr = 1 - hitsK / k;
      var g = "<table class='ctab'><tr><th>set</th>" + (function () { var x = ""; for (var w = 0; w < s.ways; w++) x += "<th>way " + w + "</th>"; return x; })() + "</tr>";
      var shown = Math.min(r.sets, 32);
      for (var st = 0; st < shown; st++) {
        g += "<tr" + (st === cur.idx ? " class='cur'" : "") + "><td>" + st + "</td>";
        for (var w = 0; w < s.ways; w++) {
          var v = cur.snap[st][w], here = st === cur.idx && w === cur.way;
          g += "<td class='" + (here ? (cur.hit ? "chit" : "cmiss") : "") + "'>" + (v === null ? "–" : "tag 0x" + v.toString(16)) + "</td>";
        }
        g += "</tr>";
      }
      grid.innerHTML = g + "</table>" + (r.sets > shown ? "<p class='simnote'>(first " + shown + " of " + r.sets + " sets shown)</p>" : "");
      out.innerHTML = "<div class='readout'><span>access " + k + ": address <b>0x" + cur.a.toString(16) + "</b></span><span><b style='color:" + (cur.hit ? "var(--ok)" : "#c03535") + "'>" + (cur.hit ? "HIT" : "MISS") + "</b> in set " + cur.idx + "</span></div>" + split +
        "<div class='readout'><span>" + r.sets + " sets × " + s.ways + " way" + (s.ways > 1 ? "s" : "") + " × " + s.block + " B</span><span>hits <b>" + hitsK + " / " + k + "</b></span><span>miss rate <b>" + (100 * mr).toFixed(1) + " %</b></span><span>AMAT = " + s.hitT + " + " + mr.toFixed(3) + " × " + s.pen + " = <b>" + (s.hitT + mr * s.pen).toFixed(2) + " cycles</b></span></div>";
    }
    var ctl = el("div", { class: "controls" }, [
      UI.slider("cache size", 6, 12, 1, log2(s.size), function (v) { return (1 << v) + " B"; }, function (v) { s.size = 1 << v; fix(); render(); }),
      UI.slider("block size", 2, 6, 1, log2(s.block), function (v) { return (1 << v) + " B"; }, function (v) { s.block = 1 << v; fix(); render(); }),
      UI.slider("miss penalty", 10, 200, 10, s.pen, function (v) { return v + " cycles"; }, function (v) { s.pen = v; render(); }),
      pos
    ]);
    function fix() { while (s.size / s.block / s.ways < 1) s.ways = Math.max(1, s.ways / 2); }
    var segW = UI.seg([[1, "Direct mapped"], [2, "2-way"], [4, "4-way"]], s.ways, function (v) { s.ways = v; fix(); render(); });
    var segP = UI.seg(Object.keys(PATTERNS).map(function (k) { return [k, PATTERNS[k].name]; }), s.pat, function (v) { s.pat = v; s.pos = 0; pos.input.value = 0; pos.refresh(); render(); });
    root.appendChild(el("div", { class: "simbar" }, [segP]));
    root.appendChild(el("div", { class: "simbar" }, [segW]));
    root.appendChild(ctl);
    root.appendChild(out);
    root.appendChild(grid);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="cache"]').forEach(init);
  });
})();
