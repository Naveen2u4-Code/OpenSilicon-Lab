/* Inheritance explorer for P12. Mount: <div class="py-mro"></div>. Plain JavaScript, no Python needed.
   Pick a family of classes, switch describe() on or off in each class, pick the class of x, and see which
   version x.describe() finds. The search order is Python's C3 linearisation, as in cls.__mro__. */
(function () {
  "use strict";
  // each class: [name, [its bases]]
  var FAM = {
    "single": { cls: [["Cell", []], ["Gate", ["Cell"]]], x: "Gate", on: ["Cell"] },
    "multilevel": { cls: [["Cell", []], ["Gate", ["Cell"]], ["Nand", ["Gate"]]], x: "Nand", on: ["Cell", "Gate"] },
    "hierarchical": { cls: [["Cell", []], ["Gate", ["Cell"]], ["FlipFlop", ["Cell"]], ["Macro", ["Cell"]]], x: "FlipFlop", on: ["Cell", "Macro"] },
    "multiple": { cls: [["Logged", []], ["Cell", []], ["LoggedCell", ["Logged", "Cell"]]], x: "LoggedCell", on: ["Logged", "Cell"] },
    "diamond": { cls: [["Cell", []], ["Scan", ["Cell"]], ["LowPower", ["Cell"]], ["ScanLP", ["Scan", "LowPower"]]], x: "ScanLP", on: ["Cell", "LowPower"] }
  };

  function mount(root) {
    var fam, x, on, sup = false;
    root.innerHTML =
      '<div class="hp-ctl mr-fam">' + Object.keys(FAM).map(function (k) { return '<button type="button" class="btn small" data-f="' + k + '">' + k + "</button>"; }).join("") + "</div>" +
      '<div class="mr-cols"><svg class="mr-svg" role="img" aria-label="The family tree of the classes"></svg><pre class="mr-code"></pre></div>' +
      '<div class="hp-ctl"><label>x = <select class="mr-x"></select>()</label><label><input type="checkbox" class="mr-sup"> each describe() also calls <code>super().describe()</code></label></div>' +
      '<p class="hp-note mr-note" aria-live="polite"></p>';
    var $ = function (s) { return root.querySelector(s); };
    function bases(n) { return fam.cls.filter(function (c) { return c[0] === n; })[0][1]; }
    // C3: the class, then its bases' orders merged, keeping each order
    function mro(n) {
      var seqs = bases(n).map(mro).concat([bases(n).slice()]), out = [n];
      while ((seqs = seqs.filter(function (s) { return s.length; })).length) {
        var head = null;
        for (var i = 0; i < seqs.length && !head; i++) if (!seqs.some(function (s) { return s.indexOf(seqs[i][0]) > 0; })) head = seqs[i][0];
        if (!head) break;
        out.push(head);
        seqs.forEach(function (s) { if (s[0] === head) s.shift(); });
      }
      return out;
    }
    function depth(n) { var b = bases(n); return b.length ? 1 + Math.max.apply(null, b.map(depth)) : 0; }

    function draw() {
      var order = mro(x), run = order.filter(function (n) { return on.indexOf(n) >= 0; }), rows = [], at = {}, s = "";
      if (!sup) run = run.slice(0, 1);
      var last = run.length ? (sup ? order.length : order.indexOf(run[0]) + 1) : order.length;
      fam.cls.forEach(function (c) { var d = depth(c[0]); (rows[d] = rows[d] || []).push(c[0]); });
      var W = 420, H = rows.length * 92 - 8;
      rows.forEach(function (r, d) { r.forEach(function (n, i) { at[n] = [W * (i + 0.5) / r.length, d * 92 + 44]; }); });
      fam.cls.forEach(function (c) { c[1].forEach(function (b) { s += '<line x1="' + at[c[0]][0] + '" y1="' + (at[c[0]][1] - 27) + '" x2="' + at[b][0] + '" y2="' + (at[b][1] + 31) + '" marker-end="url(#mr-a)"/>'; }); });
      fam.cls.forEach(function (c) {
        var n = c[0], p = at[n], k = order.indexOf(n), has = on.indexOf(n) >= 0;
        s += '<g class="mr-c' + (run.indexOf(n) >= 0 ? " run" : k >= 0 && k < last ? " seen" : "") + '" data-c="' + n + '" tabindex="0" role="button" aria-label="' + n + (has ? ": has" : ": does not have") + ' describe(). Press to change."><rect x="' + (p[0] - 62) + '" y="' + (p[1] - 26) + '" width="124" height="54" rx="8"/>' +
          '<text class="n" x="' + p[0] + '" y="' + (p[1] - 4) + '">' + n + '</text><text class="m' + (has ? "" : " off") + '" x="' + p[0] + '" y="' + (p[1] + 17) + '">' + (has ? "describe()" : "inherits") + "</text>" +
          (k >= 0 ? '<circle cx="' + (p[0] - 62) + '" cy="' + (p[1] - 26) + '" r="11"/><text class="k" x="' + (p[0] - 62) + '" y="' + (p[1] - 22) + '">' + (k + 1) + "</text>" : "") + "</g>";
      });
      var svg = $(".mr-svg");
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.innerHTML = '<defs><marker id="mr-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M0 0 L10 5 L0 10 Z"/></marker></defs>' + s;
      $(".mr-code").textContent = fam.cls.map(function (c) {
        var h = "class " + c[0] + (c[1].length ? "(" + c[1].join(", ") + ")" : "") + ":";
        return on.indexOf(c[0]) < 0 ? h + "\n    pass" : h + "\n    def describe(self):\n        print(\"" + c[0] + "\")" + (sup && order.indexOf(c[0]) >= 0 && run.indexOf(c[0]) < run.length - 1 ? "\n        super().describe()" : "");
      }).join("\n") + "\n\nx = " + x + "()\nx.describe()";
      $(".mr-x").innerHTML = fam.cls.map(function (c) { return "<option" + (c[0] === x ? " selected" : "") + ">" + c[0] + "</option>"; }).join("");
      $(".mr-sup").checked = sup;
      $(".mr-note").innerHTML = "Search order: <b>" + order.join(" → ") + " → object</b>. " + (run.length ? "It prints <b>" + run.join(", then ") + "</b>." : "No class has it: <b>AttributeError: '" + x + "' object has no attribute 'describe'</b>.");
      [].forEach.call(root.querySelectorAll("[data-f]"), function (b) { b.classList.toggle("on", FAM[b.dataset.f] === fam); });
    }
    function pick(k) { fam = FAM[k]; x = fam.x; on = fam.on.slice(); draw(); }
    function toggle(n) { var i = on.indexOf(n); if (i >= 0) on.splice(i, 1); else on.push(n); draw(); }
    root.addEventListener("click", function (e) {
      var f = e.target.closest("[data-f]"), c = e.target.closest("[data-c]");
      if (f) pick(f.dataset.f);
      if (c) toggle(c.dataset.c);
    });
    root.addEventListener("keydown", function (e) {
      var c = e.target.closest("[data-c]");
      if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); var n = c.dataset.c; toggle(n); root.querySelector('[data-c="' + n + '"]').focus(); }
    });
    $(".mr-x").onchange = function () { x = this.value; draw(); };
    $(".mr-sup").onchange = function () { sup = this.checked; draw(); };
    pick("multilevel");
  }
  function init() { [].forEach.call(document.querySelectorAll(".py-mro"), mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
