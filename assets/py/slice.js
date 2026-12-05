/* Slice explorer for P03: shows s[start:stop:step] on a string, with positive and negative indices.
   Mount: <div class="py-slice"></div>. Mirrors Python's slice rules (including negative steps). */
(function () {
  "use strict";
  function esc(c) { return c === " " ? "␣" : c.replace(/[&<>]/g, function (x) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[x]; }); }

  // the indices Python's slice(start, stop, step).indices(n) would visit
  function pick(n, start, stop, step) {
    var out = [];
    if (step === 0) return null;
    function norm(v, def, lo, hi) {
      if (v === null) return def;
      if (v < 0) v += n;
      return Math.min(Math.max(v, lo), hi);
    }
    if (step > 0) {
      var a = norm(start, 0, 0, n), b = norm(stop, n, 0, n);
      for (var i = a; i < b; i += step) out.push(i);
    } else {
      var a2 = norm(start, n - 1, -1, n - 1), b2 = norm(stop, -1, -1, n - 1);
      if (stop !== null && stop < 0 && stop + n < 0) b2 = -1;
      for (var j = a2; j > b2; j += step) out.push(j);
    }
    return out;
  }

  function mount(root) {
    var s = { text: "u_ctrl/state_reg[2]", start: "7", stop: "", step: "" };
    root.innerHTML =
      '<div class="ps-ctl">' +
      '<label>s = <input class="ps-text" type="text" spellcheck="false"></label>' +
      '<label>start <input class="ps-n" data-k="start" type="text" placeholder="(empty)"></label>' +
      '<label>stop <input class="ps-n" data-k="stop" type="text" placeholder="(empty)"></label>' +
      '<label>step <input class="ps-n" data-k="step" type="text" placeholder="(empty)"></label></div>' +
      '<div class="ps-presets">Try: ' + [["", "3", ""], ["-3", "", ""], ["7", "", ""], ["", "", "2"], ["", "", "-1"], ["2", "100", ""], ["-1", "-6", "-1"]].map(function (p) {
        return '<button type="button" class="btn small" data-p="' + p.join(",") + '">s[' + p[0] + ":" + p[1] + (p[2] ? ":" + p[2] : "") + "]</button>";
      }).join("") + "</div>" +
      '<div class="ps-view"></div><div class="ps-out"></div>';
    var view = root.querySelector(".ps-view"), out = root.querySelector(".ps-out");
    root.querySelector(".ps-text").value = s.text;
    [].forEach.call(root.querySelectorAll(".ps-n"), function (inp) { inp.value = s[inp.dataset.k]; });

    function val(t) { t = t.trim(); if (t === "") return null; return /^-?\d+$/.test(t) ? parseInt(t, 10) : NaN; }
    function draw() {
      var text = s.text, n = text.length, a = val(s.start), b = val(s.stop), c = val(s.step);
      var expr = "s[" + s.start.trim() + ":" + s.stop.trim() + (s.step.trim() !== "" ? ":" + s.step.trim() : "") + "]";
      if ([a, b, c].some(function (x) { return x !== null && isNaN(x); })) { out.innerHTML = '<span class="ps-err">start, stop and step must be whole numbers (or empty)</span>'; view.innerHTML = ""; return; }
      var idx = pick(n, a, b, c === null ? 1 : c);
      if (idx === null) { out.innerHTML = "<code>" + esc(expr) + '</code> → <span class="ps-err">ValueError: slice step cannot be zero</span>'; view.innerHTML = ""; return; }
      var order = {};
      idx.forEach(function (i, k) { order[i] = k + 1; });
      var h = '<div class="ps-row ps-ix">' + text.split("").map(function (_, i) { return "<span>" + i + "</span>"; }).join("") + '</div>' +
        '<div class="ps-row ps-ch">' + text.split("").map(function (ch, i) { return '<span class="' + (order[i] ? "on" : "") + '">' + esc(ch) + (order[i] && (c !== null && c !== 1) ? "<sup>" + order[i] + "</sup>" : "") + "</span>"; }).join("") + "</div>" +
        '<div class="ps-row ps-ix neg">' + text.split("").map(function (_, i) { return "<span>" + (i - n) + "</span>"; }).join("") + "</div>";
      view.innerHTML = h;
      var res = idx.map(function (i) { return text[i]; }).join("");
      out.innerHTML = "<code>" + esc(expr) + "</code> → <code class=\"ps-res\">'" + res.replace(/[&<>]/g, function (x) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[x]; }) + "'</code>" +
        '<span class="ps-len">' + res.length + " character" + (res.length === 1 ? "" : "s") + (res.length === 0 ? ": an empty string, not an error" : "") + "</span>";
    }
    root.addEventListener("input", function (e) {
      if (e.target.classList.contains("ps-text")) s.text = e.target.value;
      else if (e.target.dataset.k) s[e.target.dataset.k] = e.target.value;
      draw();
    });
    root.addEventListener("click", function (e) {
      var p = e.target.dataset && e.target.dataset.p;
      if (p == null) return;
      var v = p.split(",");
      s.start = v[0]; s.stop = v[1]; s.step = v[2];
      [].forEach.call(root.querySelectorAll(".ps-n"), function (inp) { inp.value = s[inp.dataset.k]; });
      draw();
    });
    draw();
  }
  function init() { document.querySelectorAll(".py-slice").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
