/* Sort race for P09: bubble, selection, insertion and merge sort on the same data, side by side.
   Mount: <div class="py-sort"></div>. Plain JavaScript, no Python needed.
   Each algorithm is a generator that yields one event per basic operation: a comparison ("cmp") or a write
   into the array ("set"). On each tick every lane still running does one operation, so the lanes finish in
   the order of their operation counts: a fair race. The algorithms are the ones in the P09 lab. */
(function () {
  "use strict";

  function* bubble(a) {
    for (var end = a.length - 1; end > 0; end--) {
      var swapped = false;
      for (var i = 0; i < end; i++) {
        yield { t: "cmp", i: i, j: i + 1 };
        if (a[i + 1] < a[i]) {
          var x = a[i]; a[i] = a[i + 1]; yield { t: "set", i: i };
          a[i + 1] = x; yield { t: "set", i: i + 1 }; swapped = true;
        }
      }
      yield { t: "done", from: end };
      if (!swapped) return;
    }
  }
  function* selection(a) {
    for (var i = 0; i < a.length; i++) {
      var m = i;
      for (var j = i + 1; j < a.length; j++) { yield { t: "cmp", i: j, j: m }; if (a[j] < a[m]) m = j; }
      if (m !== i) { var x = a[i]; a[i] = a[m]; yield { t: "set", i: i }; a[m] = x; yield { t: "set", i: m }; }
      yield { t: "done", to: i };
    }
  }
  function* insertion(a) {
    for (var i = 1; i < a.length; i++) {
      var item = a[i], j = i - 1;
      while (j >= 0) {
        yield { t: "cmp", i: j, j: j + 1 };
        if (!(item < a[j])) break;
        a[j + 1] = a[j]; yield { t: "set", i: j + 1 }; j--;
      }
      if (a[j + 1] !== item) { a[j + 1] = item; yield { t: "set", i: j + 1 }; }
    }
  }
  function* merge(a) {
    function* sort(lo, hi) {             // sorts a[lo:hi]
      if (hi - lo <= 1) return;
      var mid = (lo + hi) >> 1;
      yield* sort(lo, mid); yield* sort(mid, hi);
      var left = a.slice(lo, mid), right = a.slice(mid, hi), i = 0, j = 0, k = lo;
      while (i < left.length && j < right.length) {
        yield { t: "cmp", i: lo + i, j: mid + j, range: [lo, hi] };
        a[k] = right[j] < left[i] ? right[j++] : left[i++]; yield { t: "set", i: k++, range: [lo, hi] };
      }
      while (i < left.length) { a[k] = left[i++]; yield { t: "set", i: k++, range: [lo, hi] }; }
      while (j < right.length) { a[k] = right[j++]; yield { t: "set", i: k++, range: [lo, hi] }; }
    }
    yield* sort(0, a.length);
  }
  var ALGOS = [["bubble", bubble, "O(n²)"], ["selection", selection, "O(n²)"], ["insertion", insertion, "O(n²), O(n) if nearly sorted"], ["merge", merge, "O(n log n)"]];

  function makeData(n, shape) {
    var a = [], i;
    for (i = 0; i < n; i++) a.push(i + 1);
    if (shape === "reversed") return a.reverse();
    if (shape === "few") return a.map(function () { return 1 + Math.floor(Math.random() * 4) * Math.ceil(n / 4); });
    if (shape === "nearly") { for (i = 0; i < Math.max(1, n / 12); i++) { var p = Math.floor(Math.random() * (n - 1)); var t = a[p]; a[p] = a[p + 1]; a[p + 1] = t; } return a; }
    for (i = n - 1; i > 0; i--) { var r = Math.floor(Math.random() * (i + 1)); var u = a[i]; a[i] = a[r]; a[r] = u; }
    return a;
  }

  function mount(root) {
    var state = { n: 24, shape: "random" }, lanes = [], timer = null, data = [], finished = 0;
    root.innerHTML =
      '<div class="sr-ctl"><label>n = <b class="sr-nv">24</b> <input class="sr-n" type="range" min="8" max="64" step="4" value="24"></label>' +
      '<label>data <select class="sr-shape"><option value="random">random</option><option value="nearly">nearly sorted</option><option value="reversed">reversed</option><option value="few">only 4 different values</option></select></label>' +
      '<label>speed <input class="sr-speed" type="range" min="1" max="40" value="8"></label>' +
      '<button type="button" class="btn primary small sr-go">▶ Race</button><button type="button" class="btn small sr-step">Step</button><button type="button" class="btn small sr-new">New data</button></div>' +
      '<div class="sr-lanes"></div><p class="sr-note">Each tick, every lane does one operation: a comparison or a write. Orange bars are being compared, blue ones were just written, green ones are in their final place.</p>';
    var $ = function (s) { return root.querySelector(s); };

    function build(same) {
      clearInterval(timer); timer = null; $(".sr-go").textContent = "▶ Race";
      data = same || makeData(state.n, state.shape); finished = 0;
      var max = Math.max.apply(null, data);
      $(".sr-lanes").innerHTML = ALGOS.map(function (al) {
        return '<div class="sr-lane"><div class="sr-head"><b>' + al[0] + '</b><span class="sr-o">' + al[2] + '</span><span class="sr-place"></span></div>' +
          '<div class="sr-bars">' + data.map(function () { return "<i></i>"; }).join("") + '</div><div class="sr-count">0 comparisons · 0 writes</div></div>';
      }).join("");
      lanes = ALGOS.map(function (al, k) {
        var a = data.slice(), el = $(".sr-lanes").children[k];
        return { name: al[0], a: a, gen: al[1](a), cmp: 0, set: 0, done: false, el: el, bars: el.querySelectorAll(".sr-bars i"), final: {}, max: max };
      });
      lanes.forEach(function (L) { paint(L, null); });
    }
    function paint(L, ev) {
      for (var i = 0; i < L.a.length; i++) {
        var b = L.bars[i], c = "";
        if (L.done || L.final[i]) c = "fin";
        if (ev && ev.t === "cmp" && (i === ev.i || i === ev.j)) c = "cmp";
        if (ev && ev.t === "set" && i === ev.i) c = "set";
        b.style.height = (100 * L.a[i] / L.max) + "%";
        b.className = c;
      }
      L.el.querySelector(".sr-count").textContent = L.cmp + " comparisons · " + L.set + " writes" + (L.done ? " · " + (L.cmp + L.set) + " steps" : "");
    }
    function tick() {
      var any = false;
      lanes.forEach(function (L) {
        if (L.done) return;
        any = true;
        var r = L.gen.next();
        while (!r.done && r.value.t === "done") {            // bookkeeping events, not operations
          if (r.value.from != null) for (var i = r.value.from; i < L.a.length; i++) L.final[i] = 1;
          if (r.value.to != null) L.final[r.value.to] = 1;
          r = L.gen.next();
        }
        if (r.done) {
          L.done = true; finished++;
          var medal = ["🥇 1st", "🥈 2nd", "🥉 3rd", "4th"][finished - 1];
          L.el.querySelector(".sr-place").textContent = medal;
          paint(L, null); return;
        }
        if (r.value.t === "cmp") L.cmp++; else L.set++;
        paint(L, r.value);
      });
      if (!any) { clearInterval(timer); timer = null; $(".sr-go").textContent = "▶ Race again"; }
      return any;
    }
    function speed() { return 1000 / +$(".sr-speed").value; }
    $(".sr-go").onclick = function () {
      if (timer) { clearInterval(timer); timer = null; $(".sr-go").textContent = "▶ Race"; return; }
      if (lanes.every(function (L) { return L.done; })) build(data);
      $(".sr-go").textContent = "❚❚ Pause";
      timer = setInterval(tick, speed());
    };
    $(".sr-step").onclick = function () { if (timer) { clearInterval(timer); timer = null; $(".sr-go").textContent = "▶ Race"; } tick(); };
    $(".sr-new").onclick = function () { build(); };
    $(".sr-n").oninput = function () { state.n = +this.value; $(".sr-nv").textContent = state.n; build(); };
    $(".sr-shape").onchange = function () { state.shape = this.value; build(); };
    $(".sr-speed").oninput = function () { if (timer) { clearInterval(timer); timer = setInterval(tick, speed()); } };
    build();
  }
  function init() { document.querySelectorAll(".py-sort").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
