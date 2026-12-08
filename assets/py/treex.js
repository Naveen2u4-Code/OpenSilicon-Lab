/* Binary search tree explorer for P10. Mount: <div class="py-bst"></div>. Plain JavaScript, no Python needed.
   Insert, search and delete one step at a time; the path from the root is highlighted. The delete is the one in
   the P10 text: a node with two children takes the smallest key of its right subtree. */
(function () {
  "use strict";
  function mount(root) {
    var tree = null, timer = null;
    root.innerHTML =
      '<div class="hp-ctl"><label>key <input type="number" class="bt-x" value="45" min="0" max="999"></label>' +
      '<button type="button" class="btn primary small" data-a="insert">insert</button>' +
      '<button type="button" class="btn small" data-a="search">search</button>' +
      '<button type="button" class="btn small" data-a="delete">delete</button>' +
      '<span class="bt-sep">new tree from:</span>' +
      '<button type="button" class="btn small" data-a="mixed">mixed keys</button>' +
      '<button type="button" class="btn small" data-a="sorted">sorted keys</button>' +
      '<button type="button" class="btn small" data-a="random">random keys</button>' +
      '<button type="button" class="btn small" data-a="clear">empty</button></div>' +
      '<p class="hp-note" aria-live="polite"></p><svg class="hp-tree bt-tree" role="img" aria-label="The binary search tree"></svg>' +
      '<div class="hp-foot"><span class="bt-in"></span><span class="bt-size"></span></div>';
    var $ = function (s) { return root.querySelector(s); };
    function count(n) { return n ? 1 + count(n.left) + count(n.right) : 0; }
    function height(n) { return n ? 1 + Math.max(height(n.left), height(n.right)) : 0; }
    function inorder(n, out) { if (n) { inorder(n.left, out); out.push(n.key); inorder(n.right, out); } return out; }
    function add(n, k) {
      if (!n) return { key: k, left: null, right: null };
      if (k < n.key) n.left = add(n.left, k); else if (k > n.key) n.right = add(n.right, k);
      return n;
    }
    function remove(n, k) {
      if (!n) return null;
      if (k < n.key) n.left = remove(n.left, k);
      else if (k > n.key) n.right = remove(n.right, k);
      else if (!n.left) return n.right;
      else if (!n.right) return n.left;
      else { var m = n.right; while (m.left) m = m.left; n.key = m.key; n.right = remove(n.right, m.key); }
      return n;
    }
    function pathTo(k) {           // the keys met on the way to k, and whether it is there
      var p = [], n = tree;
      while (n) { p.push(n.key); if (n.key === k) return { p: p, found: true, node: n }; n = k < n.key ? n.left : n.right; }
      return { p: p, found: false };
    }
    function draw(on, hit) {
      var keys = inorder(tree, []), h = height(tree), W = Math.max(320, keys.length * 42 + 20), H = Math.max(1, h) * 52 + 14, svg = $(".bt-tree");
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.style.maxHeight = Math.min(420, H) + "px";
      var at = {}, lines = "", nodes = "", gap = W / (keys.length + 1);
      keys.forEach(function (k, i) { at[k] = (i + 1) * gap; });
      (function walk(n, d) {
        if (!n) return;
        var x = at[n.key], y = 26 + d * 52;
        [n.left, n.right].forEach(function (c) {
          if (c) lines += '<line x1="' + x + '" y1="' + y + '" x2="' + at[c.key] + '" y2="' + (y + 52) + '"/>';
        });
        nodes += '<g class="' + (n.key === hit ? "top" : on.indexOf(n.key) >= 0 ? "on" : "") + '"><circle cx="' + x + '" cy="' + y + '" r="17"/><text x="' + x + '" y="' + (y + 5) + '">' + n.key + "</text></g>";
        walk(n.left, d + 1); walk(n.right, d + 1);
      })(tree, 0);
      svg.innerHTML = keys.length ? lines + nodes : '<text class="empty" x="160" y="34">the tree is empty</text>';
      var best = keys.length ? Math.floor(Math.log2(keys.length)) + 1 : 0;
      $(".bt-in").innerHTML = "in order: <code>" + (keys.join(" ") || "(nothing)") + "</code>";
      $(".bt-size").textContent = keys.length + " keys · " + h + " level" + (h === 1 ? "" : "s") + (keys.length > 2 ? " (the best possible is " + best + ")" : "");
    }
    function note(t) { $(".hp-note").innerHTML = t; }
    // light up the path one node at a time, then do the rest
    function stroll(p, then) {
      clearInterval(timer); var i = 0;
      if (!p.length) { then(); return; }
      draw([p[0]], null);
      timer = setInterval(function () {
        i++;
        if (i >= p.length) { clearInterval(timer); timer = null; then(); return; }
        draw(p.slice(0, i + 1), null);
      }, 350);
    }
    function steps(p, k) {
      return p.map(function (x) { return k === x ? k + " = " + x : k + (k < x ? " &lt; " + x + ", go left" : " &gt; " + x + ", go right"); }).join("; ");
    }
    function fill(keys, text) { clearInterval(timer); tree = null; keys.forEach(function (k) { tree = add(tree, k); }); draw([], null); note(text); }
    function act(a) {
      if (a === "mixed") return fill([50, 30, 70, 20, 40, 60, 80, 35], "Inserted 50, 30, 70, 20, 40, 60, 80, 35 in that order.");
      if (a === "sorted") return fill([10, 20, 30, 40, 50, 60, 70, 80], "Inserted 10, 20, ... 80 in order. Every key went to the right of the one before: the tree is a linked list.");
      if (a === "clear") return fill([], "Insert a few keys of your own.");
      if (a === "random") {
        var ks = []; while (ks.length < 15) { var r = 1 + Math.floor(Math.random() * 99); if (ks.indexOf(r) < 0) ks.push(r); }
        return fill(ks, "Inserted 15 random keys: " + ks.join(", ") + ".");
      }
      var k = parseInt($(".bt-x").value, 10);
      if (isNaN(k) || k < 0 || k > 999) { note("Type a whole number from 0 to 999."); return; }
      if (a === "insert" && count(tree) >= 24) { note("24 keys are enough for this picture. Delete one, or start an empty tree."); return; }
      var w = pathTo(k), looks = w.p.length + " node" + (w.p.length === 1 ? "" : "s");
      note("…");
      stroll(w.p, function () {
        if (a === "search") {
          draw(w.p, w.found ? k : null);
          note((w.p.length ? steps(w.p, k) + ". " : "") + (w.found ? "<b>Found</b>" : "<b>Not there</b>") + " after looking at " + looks + " of " + count(tree) + ".");
        } else if (a === "insert") {
          if (w.found) { draw(w.p, k); note(k + " is already in the tree."); return; }
          tree = add(tree, k); draw(w.p, k);
          note((w.p.length ? steps(w.p, k) + ". The place is empty, so " : "The tree was empty, so ") + "<b>" + k + " goes here</b>.");
        } else {
          if (!w.found) { draw(w.p, null); note(k + " is not in the tree."); return; }
          var two = w.node.left && w.node.right, one = w.node.left || w.node.right, m = null;
          if (two) { m = w.node.right; while (m.left) m = m.left; m = m.key; }
          tree = remove(tree, k); draw([], two ? m : null);
          note(two ? k + " had two children. The smallest key of its right subtree, <b>" + m + "</b>, takes its place." :
            one ? k + " had one child, <b>" + one.key + "</b>, which moves up into its place." : k + " had no children: it is simply removed.");
        }
      });
    }
    root.addEventListener("click", function (e) { var a = e.target.dataset && e.target.dataset.a; if (a) act(a); });
    $(".bt-x").addEventListener("keydown", function (e) { if (e.key === "Enter") act("insert"); });
    act("mixed");
  }
  function init() { document.querySelectorAll(".py-bst").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
