/* D01 · Karnaugh map: click cells (0 -> 1 -> X), see the minimal groups drawn live. */
(function () {
  "use strict";
  var el = UI.el;
  var GRAY = { 1: [0, 1], 2: [0, 1, 3, 2] };
  var COLORS = ["#e5484d", "#0f9d58", "#2f6fe4", "#d98a00", "#8e4ec6", "#0094a8", "#d6409f", "#6b7d00"];
  var CELL = 58;

  function init(root) {
    var n = 4, vars = ["A", "B", "C", "D"], cells = new Array(16).fill(0), mode = "sop";
    // default example: F = Σm(0,2,5,7,8,10,13,15) = B'D' + BD
    [0, 2, 5, 7, 8, 10, 13, 15].forEach(function (m) { cells[m] = 1; });

    var mapBox = el("div", { class: "kmapbox" });
    var result = el("div", { class: "kmapresult" });
    var nSeg = UI.seg([[2, "2 variables"], [3, "3 variables"], [4, "4 variables"]], 4, function (v) { setN(v); });
    var modeSeg = UI.seg([["sop", "Group 1s (SOP)"], ["pos", "Group 0s (POS)"]], "sop", function (v) { mode = v; render(); });

    function setN(v, keep) {
      n = v; vars = ["A", "B", "C", "D"].slice(0, n);
      if (!keep) cells = new Array(1 << n).fill(0);
      render();
    }

    function geom() {
      var rb = n === 4 ? 2 : 1, cb = n - rb;
      return { rb: rb, cb: cb, rows: GRAY[rb], cols: GRAY[cb] };
    }
    function code(v, bits) { var s = v.toString(2); while (s.length < bits) s = "0" + s; return s; }

    function render() {
      var g = geom();
      var ones = [], zeros = [], dcs = [];
      cells.forEach(function (v, i) { (v === 1 ? ones : v === 2 ? dcs : zeros).push(i); });
      var imps = mode === "sop" ? Logic.minimize(n, ones, dcs) : Logic.minimize(n, zeros, dcs);
      var expr = mode === "sop" ? Logic.sop(imps, vars) : Logic.pos(imps, vars);

      mapBox.innerHTML = "";
      var W = (g.cols.length + 1) * CELL, H = (g.rows.length + 1) * CELL;
      var grid = el("div", { class: "kmap", style: "width:" + W + "px;height:" + H + "px" });
      var rowVars = vars.slice(0, g.rb).join(""), colVars = vars.slice(g.rb).join("");
      grid.appendChild(el("div", { class: "kcorner", style: "left:0;top:0;width:" + CELL + "px;height:" + CELL + "px", html: "<span class='kc-col'>" + colVars + "</span><span class='kc-row'>" + rowVars + "</span>" }));
      g.cols.forEach(function (c, ci) {
        grid.appendChild(el("div", { class: "khead", style: pos(ci + 1, 0), text: code(c, g.cb) }));
      });
      g.rows.forEach(function (r, ri) {
        grid.appendChild(el("div", { class: "khead", style: pos(0, ri + 1), text: code(r, g.rb) }));
        g.cols.forEach(function (c, ci) {
          var m = (r << g.cb) | c, v = cells[m];
          var cell = el("button", {
            type: "button", class: "kcell v" + v, style: pos(ci + 1, ri + 1),
            "aria-label": "minterm " + m + " value " + (v === 2 ? "don't care" : v),
            html: "<span class='km'>" + m + "</span><span class='kv'>" + (v === 2 ? "X" : v) + "</span>"
          });
          cell.addEventListener("click", function () { cells[m] = (cells[m] + 1) % 3; render(); });
          grid.appendChild(cell);
        });
      });

      // loops
      var all = (1 << n) - 1;
      imps.forEach(function (imp, gi) {
        if (imp.m === all) { // whole map
          grid.appendChild(loop(1, 1, g.cols.length, g.rows.length, gi));
          return;
        }
        var rset = [], cset = [];
        g.rows.forEach(function (r, ri) { g.cols.forEach(function (c, ci) {
          if (Logic.covers(imp, (r << g.cb) | c)) { if (rset.indexOf(ri) === -1) rset.push(ri); if (cset.indexOf(ci) === -1) cset.push(ci); }
        }); });
        runs(rset).forEach(function (rr) { runs(cset).forEach(function (cc) {
          grid.appendChild(loop(cc[0] + 1, rr[0] + 1, cc[1] - cc[0] + 1, rr[1] - rr[0] + 1, gi));
        }); });
      });
      mapBox.appendChild(grid);

      var list = imps.map(function (imp, gi) {
        var t = mode === "sop" ? Logic.sop([imp], vars) : Logic.pos([imp], vars);
        var size = 1 << (n - Logic.literals(imp, n));
        return '<li><span class="sw" style="background:' + COLORS[gi % COLORS.length] + '"></span><code>' + t + "</code> <span class='muted'>group of " + size + "</span></li>";
      }).join("");
      var spec = "F = Σm(" + ones.join(", ") + ")" + (dcs.length ? " + d(" + dcs.join(", ") + ")" : "");
      result.innerHTML =
        "<div class='muted'>" + spec + "</div>" +
        "<div class='bigexpr'>F = " + expr + "</div>" +
        (imps.length ? "<ul class='groups'>" + list + "</ul>" : "") +
        "<p class='simnote'>Rules: groups are rectangles of 1, 2, 4, 8 or 16 cells; they may wrap around the edges; make each group as large as possible and use as few groups as possible. Don't-cares (X) are used only when they make a group bigger.</p>";
    }

    function pos(c, r) { return "left:" + c * CELL + "px;top:" + r * CELL + "px;width:" + CELL + "px;height:" + CELL + "px"; }
    function loop(c, r, w, h, gi) {
      var inset = 4 + (gi % 4) * 3;
      return el("div", {
        class: "kloop",
        style: "left:" + (c * CELL + inset) + "px;top:" + (r * CELL + inset) + "px;width:" + (w * CELL - 2 * inset) + "px;height:" + (h * CELL - 2 * inset) + "px;border-color:" + COLORS[gi % COLORS.length]
      });
    }
    function runs(idx) { // split sorted indices into consecutive runs
      idx.sort(function (a, b) { return a - b; });
      var out = [], s = idx[0], p = idx[0];
      for (var i = 1; i < idx.length; i++) {
        if (idx[i] === p + 1) { p = idx[i]; continue; }
        out.push([s, p]); s = p = idx[i];
      }
      out.push([s, p]);
      return out;
    }

    var tools = el("div", { class: "btnrow" }, [
      el("button", { type: "button", class: "btn small", text: "Clear", onclick: function () { cells.fill(0); render(); } }),
      el("button", { type: "button", class: "btn small", text: "Random", onclick: function () {
        for (var i = 0; i < cells.length; i++) { var r = Math.random(); cells[i] = r < 0.45 ? 1 : r < 0.55 ? 2 : 0; }
        render();
      } }),
      el("button", { type: "button", class: "btn small", text: "Example: BCD > 4 detector", onclick: function () {
        nSeg.querySelectorAll("button")[2].click();
        cells = new Array(16).fill(0);
        [5, 6, 7, 8, 9].forEach(function (m) { cells[m] = 1; });
        [10, 11, 12, 13, 14, 15].forEach(function (m) { cells[m] = 2; });
        render();
      } })
    ]);

    document.addEventListener("kmap:load", function (e) {
      var d = e.detail;
      nSeg.querySelectorAll("button")[d.vars.length - 2].click();
      vars = d.vars.slice();
      cells = new Array(1 << n).fill(0);
      d.ones.forEach(function (m) { cells[m] = 1; });
      render();
    });

    root.appendChild(el("div", { class: "simbar" }, [nSeg, modeSeg]));
    root.appendChild(tools);
    root.appendChild(el("div", { class: "kmaplayout" }, [mapBox, result]));
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="kmap"]').forEach(init);
  });
})();
