/* Search race for P07: the same nets in a list and in a set, and how many comparisons "x in ..." needs in each.
   Mount: <div class="py-hash"></div>. Plain JavaScript, no Python needed.
   The set is drawn as 16 buckets chosen by a hash of the name (FNV-1a with a final mix here; CPython's own string hash is different,
   is randomised each time Python starts, and uses open addressing rather than buckets, but the idea is the same). */
(function () {
  "use strict";
  var START = ["clk", "rst_n", "a", "b", "cin", "p", "g", "t", "s0", "cout", "sel", "q"];
  var NB = 16;
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // FNV-1a, 32 bits, then MurmurHash3's final mix so that the low bits (the bucket number) are well spread
  function hash(s) {
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0; h ^= h >>> 16;
    return h >>> 0;
  }
  function fmt(n) {
    var big = [[1e12, " trillion"], [1e9, " billion"], [1e6, " million"]];
    for (var i = 0; i < big.length; i++) if (n >= big[i][0]) return (n / big[i][0]).toLocaleString("en", { maximumFractionDigits: n >= 10 * big[i][0] ? 0 : 1 }) + big[i][1];
    return Math.round(n).toLocaleString("en");
  }

  function mount(root) {
    var nets = START.slice(), timer = null;
    root.innerHTML =
      '<div class="hx-ctl"><label>look for <input class="hx-q" type="text" value="cout" spellcheck="false" maxlength="14"></label>' +
      '<button type="button" class="btn primary small hx-find">Find it</button>' +
      '<span class="hx-try">Try: ' + ["clk", "q", "seln", "data_out"].map(function (n) { return '<button type="button" class="btn small" data-q="' + n + '">' + n + "</button>"; }).join("") + "</span>" +
      '<span class="hx-sep"></span><label>add a net <input class="hx-new" type="text" spellcheck="false" maxlength="14" placeholder="e.g. en"></label>' +
      '<button type="button" class="btn small hx-add">Add</button><button type="button" class="btn small hx-reset">Reset</button></div>' +
      '<div class="hx-cols"><div class="hx-col"><div class="hx-h">nets <span>a list: <code>x in nets</code> looks at the items one by one, from the start</span></div><div class="hx-list"></div></div>' +
      '<div class="hx-col"><div class="hx-h">net_set <span>a set: the hash of x says which bucket to look in</span></div><div class="hx-hashline"></div><div class="hx-buckets"></div></div></div>' +
      '<div class="hx-score"></div>' +
      '<div class="hx-scale"><div class="hx-h">Now scale it up <span>a real netlist has millions of nets</span></div>' +
      '<label class="hx-n">n = <b></b> nets <input type="range" min="1" max="7" step="0.25" value="3"></label><div class="hx-bars"></div></div>';
    var $ = function (s) { return root.querySelector(s); };

    function draw(state) {
      state = state || {};
      $(".hx-list").innerHTML = nets.map(function (n, i) {
        var c = state.list && i < state.list.k ? (state.list.hit === i ? " hit" : " seen") : "";
        return '<span class="hx-chip' + c + '"><small>' + i + "</small>" + esc(n) + "</span>";
      }).join("");
      var buckets = [];
      for (var b = 0; b < NB; b++) buckets.push([]);
      nets.forEach(function (n) { buckets[hash(n) % NB].push(n); });
      $(".hx-buckets").innerHTML = buckets.map(function (items, b) {
        var on = state.set && state.set.b === b;
        return '<div class="hx-bk' + (on ? " on" : "") + '"><span class="hx-bn">' + b + "</span>" + items.map(function (n, j) {
          var c = on && j < state.set.k ? (state.set.hit === j ? " hit" : " seen") : "";
          return '<span class="hx-chip' + c + '">' + esc(n) + "</span>";
        }).join("") + (items.length ? "" : '<span class="hx-none">empty</span>') + "</div>";
      }).join("");
      return buckets;
    }

    function find(q) {
      clearInterval(timer);
      q = q.trim(); if (!q) return;
      $(".hx-q").value = q;
      var buckets = draw(), b = hash(q) % NB, bucket = buckets[b];
      var li = nets.indexOf(q), bj = bucket.indexOf(q);
      var listSteps = li >= 0 ? li + 1 : nets.length, setSteps = bj >= 0 ? bj + 1 : bucket.length;
      $(".hx-hashline").innerHTML = "hash(<code>'" + esc(q) + "'</code>) = " + hash(q).toLocaleString("en") + ", and " + hash(q).toLocaleString("en") + " % " + NB + " = <b>" + b + "</b>: look in bucket " + b + " only";
      var k = 0, total = Math.max(listSteps, setSteps);
      $(".hx-score").innerHTML = "";
      timer = setInterval(function () {
        k++;
        draw({ list: { k: Math.min(k, listSteps), hit: li }, set: { b: b, k: Math.min(k, setSteps), hit: bj } });
        if (k >= total) {
          clearInterval(timer);
          var found = li >= 0;
          $(".hx-score").innerHTML =
            '<span class="hx-res">' + (found ? "<code>'" + esc(q) + "'</code> is there" : "<code>'" + esc(q) + "'</code> is not there: " + (bucket.length ? "" : "its bucket is empty, so ") + "the answer is <code>False</code>") + "</span>" +
            '<span class="hx-cmp list">list: <b>' + listSteps + "</b> comparison" + (listSteps === 1 ? "" : "s") + (found ? "" : ", every item") + "</span>" +
            '<span class="hx-cmp set">set: <b>' + setSteps + "</b> comparison" + (setSteps === 1 ? "" : "s") + (setSteps === 0 ? ", only the hash" : "") + "</span>";
        }
      }, 260);
    }

    function scale() {
      var n = Math.round(Math.pow(10, +$(".hx-n input").value));
      $(".hx-n b").textContent = fmt(n);
      // comparisons: list hit (n + 1) / 2 on average, list miss n; set about 1 either way.
      // Times use a rough 10 ns per comparison for a list and 50 ns for a whole set lookup (hash + compare).
      var rows = [["list, the item is there", (n + 1) / 2, "list"], ["list, the item is missing", n, "list"], ["set, either way", 1, "set"]];
      var max = Math.log10(1e7);
      $(".hx-bars").innerHTML = rows.map(function (r) {
        var w = Math.max(2, 100 * Math.log10(Math.max(r[1], 1) * 10) / (max + 1));
        var t = r[2] === "set" ? 50e-9 : r[1] * 10e-9;
        var ts = t < 1e-6 ? Math.round(t * 1e9) + " ns" : t < 1e-3 ? (t * 1e6).toFixed(t < 1e-5 ? 1 : 0) + " µs" : (t * 1e3).toFixed(t < 1e-2 ? 1 : 0) + " ms";
        return '<div class="hx-bar ' + r[2] + '"><span class="hx-bl">' + r[0] + '</span><span class="hx-bt"><i style="width:' + w + '%"></i></span><span class="hx-bv">' + (r[2] === "set" ? "about 1" : fmt(r[1])) + " comparison" + (r[1] === 1 ? "" : "s") + " · about " + ts + "</span></div>";
      }).join("") + '<p class="hx-note">The bars are drawn on a log scale: each step is ten times more. Looking up all n nets once costs about n × n / 2 comparisons with a list (' + fmt(n * (n + 1) / 2) + ") and about n with a set (" + fmt(n) + ").</p>";
    }

    root.addEventListener("click", function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.q) return find(t.dataset.q);
      if (t.classList.contains("hx-find")) return find($(".hx-q").value);
      if (t.classList.contains("hx-add")) {
        var n = $(".hx-new").value.trim();
        if (n && nets.indexOf(n) < 0 && nets.length < 24) { nets.push(n); $(".hx-new").value = ""; find(n); }
        return;
      }
      if (t.classList.contains("hx-reset")) { clearInterval(timer); nets = START.slice(); $(".hx-hashline").innerHTML = ""; $(".hx-score").innerHTML = ""; draw(); }
    });
    root.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      if (e.target.classList.contains("hx-q")) find(e.target.value);
      if (e.target.classList.contains("hx-new")) root.querySelector(".hx-add").click();
    });
    $(".hx-n input").addEventListener("input", scale);
    draw(); scale();
    $(".hx-hashline").innerHTML = "Press <b>Find it</b>: both searches start together, one comparison per tick.";
  }
  function init() { document.querySelectorAll(".py-hash").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
