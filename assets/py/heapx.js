/* Heap explorer for P08: a binary min-heap drawn as a tree and as the list Python keeps it in.
   Mount: <div class="py-heap"></div>. Plain JavaScript, no Python needed.
   push, pop and heapify follow CPython's heapq exactly (_siftdown / _siftup), so the list shown is the list
   Python would print; the moves are animated as swaps, one per tick, with the comparisons counted. */
(function () {
  "use strict";
  var MAX = 31, START = [7, 3, 9, 1, 8, 4];
  function esc(t) { return String(t).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

  // ---- CPython's heapq, recording every step: {a: list after the step, hi: [indices], note, cmp}
  function siftdown(h, start, pos, rec) {
    while (pos > start) {
      var par = (pos - 1) >> 1;
      rec.cmp++;
      if (h[pos] < h[par]) {
        var t = h[pos]; h[pos] = h[par]; h[par] = t;
        rec.step([par, pos], h[par] + " < " + h[pos] + ", its parent: swap them, " + h[par] + " moves up");
        pos = par; continue;
      }
      rec.step([par, pos], h[pos] + " is not smaller than its parent " + h[par] + ": it stays");
      break;
    }
  }
  function siftup(h, pos, rec) {
    var end = h.length, start = pos, child = 2 * pos + 1;
    while (child < end) {
      var right = child + 1;
      if (right < end) { rec.cmp++; if (!(h[child] < h[right])) child = right; }
      var t = h[pos]; h[pos] = h[child]; h[child] = t;
      rec.step([pos, child], "the smaller child, " + h[pos] + ", moves up; " + h[child] + " goes down a level");
      pos = child; child = 2 * pos + 1;
    }
    siftdown(h, start, pos, rec);
  }
  function recorder(h) {
    var r = { steps: [], cmp: 0 };
    r.step = function (hi, note) { r.steps.push({ a: h.slice(), hi: hi, note: note, cmp: r.cmp }); };
    return r;
  }

  function mount(root) {
    var heap = START.slice(), out = [], timer = null, cmpTotal = 0;
    root.innerHTML =
      '<div class="hp-ctl"><label>value <input class="hp-v" type="number" value="2" min="0" max="99"></label>' +
      '<button type="button" class="btn primary small" data-a="push">heappush</button>' +
      '<button type="button" class="btn small" data-a="pop">heappop</button>' +
      '<button type="button" class="btn small" data-a="random">a random list → heapify</button>' +
      '<button type="button" class="btn small" data-a="drain">pop them all</button>' +
      '<button type="button" class="btn small" data-a="reset">Reset</button></div>' +
      '<div class="hp-note"></div><svg class="hp-tree" viewBox="0 0 640 230" role="img" aria-label="The heap drawn as a binary tree"></svg>' +
      '<div class="hp-arr"></div><div class="hp-foot"><span class="hp-out"></span><span class="hp-cmp"></span></div>';
    var $ = function (s) { return root.querySelector(s); };

    function draw(a, hi, note) {
      hi = hi || [];
      var s = "", n = a.length, lv = function (i) { return Math.floor(Math.log2(i + 1)); };
      function xy(i) { var l = lv(i), k = i - (Math.pow(2, l) - 1), w = 640 / Math.pow(2, l); return [w * k + w / 2, 28 + l * 48]; }
      for (var i = 1; i < n; i++) { var p = xy(i), q = xy((i - 1) >> 1); s += '<line x1="' + q[0] + '" y1="' + q[1] + '" x2="' + p[0] + '" y2="' + p[1] + '"/>'; }
      for (var j = 0; j < n; j++) {
        var c = xy(j), on = hi.indexOf(j) >= 0;
        s += '<g class="' + (on ? "on" : j === 0 ? "top" : "") + '"><circle cx="' + c[0] + '" cy="' + c[1] + '" r="16"/><text x="' + c[0] + '" y="' + (c[1] + 5) + '">' + esc(a[j]) + "</text>" +
          '<text class="ix" x="' + (c[0] + 19) + '" y="' + (c[1] - 12) + '">' + j + "</text></g>";
      }
      $(".hp-tree").innerHTML = n ? s : '<text x="320" y="110" class="empty">empty heap: []</text>';
      $(".hp-arr").innerHTML = '<span class="hp-lab">heap =</span>' + (n ? a.map(function (v, k) {
        return '<span class="hp-c' + (hi.indexOf(k) >= 0 ? " on" : k === 0 ? " top" : "") + '"><small>' + k + "</small>" + esc(v) + "</span>";
      }).join("") : "<code>[]</code>");
      if (note != null) $(".hp-note").innerHTML = note;
      $(".hp-out").innerHTML = out.length ? "popped so far: <code>" + out.join(", ") + "</code>" : "";
      $(".hp-cmp").textContent = "comparisons so far: " + cmpTotal;
    }
    function play(steps, finalNote, done) {
      clearInterval(timer);
      var k = 0;
      busy(true);
      if (!steps.length) { draw(heap, [], finalNote); busy(false); if (done) done(); return; }
      timer = setInterval(function () {
        var st = steps[k++];
        draw(st.a, st.hi, st.note);
        if (k >= steps.length) {
          clearInterval(timer);
          setTimeout(function () { draw(heap, [], finalNote); busy(false); if (done) done(); }, 500);
        }
      }, 650);
    }
    function busy(on) { [].forEach.call(root.querySelectorAll(".hp-ctl .btn"), function (b) { b.disabled = on && b.dataset.a !== "reset"; }); }

    function push(v) {
      if (heap.length >= MAX) { draw(heap, [], "The explorer stops at " + MAX + " items, five levels of the tree."); return; }
      heap.push(v);
      var r = recorder(heap);
      r.step([heap.length - 1], "heappush(heap, " + v + "): " + v + " goes at the end of the list, position " + (heap.length - 1));
      siftdown(heap, 0, heap.length - 1, r);
      cmpTotal += r.cmp;
      play(r.steps, "Pushed " + v + " with " + r.cmp + " comparison" + (r.cmp === 1 ? "" : "s") + ". The smallest item is at position 0: <b>" + heap[0] + "</b>.");
    }
    function pop(done) {
      if (!heap.length) { draw(heap, [], "heappop() on an empty heap is an IndexError."); return; }
      var r = recorder(heap), last = heap.pop(), top;
      if (heap.length) {
        top = heap[0]; heap[0] = last;
        out.push(top);
        r.step([0], "heappop(heap) returns " + top + ". The last item, " + last + ", takes its place at the top");
        siftup(heap, 0, r);
      } else { top = last; out.push(top); }
      cmpTotal += r.cmp;
      play(r.steps, "Popped <b>" + top + "</b> with " + r.cmp + " comparison" + (r.cmp === 1 ? "" : "s") + "." + (heap.length ? " The new smallest is " + heap[0] + "." : " The heap is empty."), done);
    }
    function heapify() {
      out = []; cmpTotal = 0;
      var n = 8 + Math.floor(Math.random() * 6);
      heap = []; for (var i = 0; i < n; i++) heap.push(Math.floor(Math.random() * 90) + 1);
      var r = recorder(heap);
      r.step([], "A random list of " + n + " numbers, not yet a heap. heapify() fixes it from the last parent (position " + (Math.floor(n / 2) - 1) + ") back to the top");
      for (var j = Math.floor(n / 2) - 1; j >= 0; j--) siftup(heap, j, r);
      cmpTotal += r.cmp;
      play(r.steps, "heapify() made a heap with " + r.cmp + " comparisons. Every parent is now no bigger than its children, so the smallest is at the top. The rest is <i>not</i> sorted.");
    }
    function drain() { if (heap.length) pop(function () { setTimeout(drain, 250); }); }

    root.addEventListener("click", function (e) {
      var a = e.target.dataset && e.target.dataset.a;
      if (!a) return;
      if (a === "push") { var v = parseInt($(".hp-v").value, 10); if (!isNaN(v)) push(v); }
      if (a === "pop") pop();
      if (a === "random") heapify();
      if (a === "drain") drain();
      if (a === "reset") { clearInterval(timer); busy(false); heap = START.slice(); out = []; cmpTotal = 0; build(); }
    });
    $(".hp-v").addEventListener("keydown", function (e) { if (e.key === "Enter") root.querySelector('[data-a="push"]').click(); });
    function build() {   // the starting heap: heapify([7, 3, 9, 1, 8, 4]) without animation
      var r = recorder(heap);
      for (var j = Math.floor(heap.length / 2) - 1; j >= 0; j--) siftup(heap, j, r);
      draw(heap, [], "This is <code>heapify([7, 3, 9, 1, 8, 4])</code>. Each item's children are at positions 2i + 1 and 2i + 2 of the list. Push a value, or pop the smallest.");
    }
    build();
  }
  function init() { document.querySelectorAll(".py-heap").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
