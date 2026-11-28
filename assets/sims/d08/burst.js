/* D08 · AXI burst addresses. Start address, AxSIZE (bytes per beat), AxLEN+1 (beats) and
   AxBURST (FIXED, INCR, WRAP) give the address of every beat, following the AXI rules:
   FIXED repeats the address, INCR adds the size, WRAP adds the size inside an aligned window
   of size x beats. WRAP needs 2, 4, 8 or 16 beats and an aligned start; a burst must not
   cross a 4 KB boundary. */
(function () {
  "use strict";
  var el = UI.el;
  function hex(v) { return "0x" + (v >>> 0).toString(16).toUpperCase().padStart(4, "0"); }

  function beats(o) {
    var out = [], a = o.addr, sz = o.size, n = o.len;
    var aligned = Math.floor(a / sz) * sz;
    var wsize = sz * n, lower = Math.floor(a / wsize) * wsize;
    for (var i = 0; i < n; i++) {
      var addr;
      if (o.type === "FIXED") addr = a;
      else if (o.type === "INCR") addr = i === 0 ? a : aligned + i * sz;
      else { addr = a + i * sz; if (addr >= lower + wsize) addr -= wsize; }
      out.push(addr);
    }
    return { list: out, lower: lower, wsize: wsize, aligned: aligned };
  }

  function init(root) {
    var s = { addr: 0x1038, size: 4, len: 4, type: "WRAP" };
    var inp = el("input", { type: "text", value: "0x1038", size: 8, "aria-label": "start address" });
    inp.addEventListener("input", function () { var v = parseInt(inp.value, 16); if (!isNaN(v)) { s.addr = v & 0xFFFF; render(); } });
    var bar = el("div", { class: "simbar" }, [
      UI.seg([["FIXED", "FIXED"], ["INCR", "INCR"], ["WRAP", "WRAP"]], s.type, function (v) { s.type = v; render(); }),
      el("label", { class: "incheck" }, ["start address ", inp])
    ]);
    var ctl = el("div", { class: "controls" });
    ctl.appendChild(UI.slider("AxSIZE: bytes per beat", 0, 3, 1, 2, function (v) { return (1 << v) + " B (AxSIZE=" + v + ")"; }, function (v) { s.size = 1 << v; render(); }));
    ctl.appendChild(UI.slider("beats (AxLEN + 1)", 1, 16, 1, 4, function (v) { return v + " (AxLEN=" + (v - 1) + ")"; }, function (v) { s.len = v; render(); }));
    var strip = el("div", { class: "burststrip" });
    var tbl = el("div", { class: "table-scroll" });
    var info = el("div", { class: "readout" });
    var note = el("p", { class: "simnote" });
    [bar, ctl, strip, info, tbl, note].forEach(function (n) { root.appendChild(n); });

    function render() {
      var b = beats(s), msgs = [];
      if (s.type === "WRAP") {
        if ([2, 4, 8, 16].indexOf(s.len) < 0) msgs.push("WRAP bursts must have 2, 4, 8 or 16 beats");
        if (s.addr % s.size) msgs.push("WRAP bursts must start at an address aligned to the beat size");
      }
      var first = b.list[0], last = Math.max.apply(null, b.list) + s.size - 1;
      if (s.type === "INCR" && Math.floor(first / 4096) !== Math.floor(last / 4096)) msgs.push("this INCR burst crosses a 4 KB boundary at " + hex(Math.floor(last / 4096) * 4096) + ": not allowed, split it into two bursts");
      var rows = "<table class='tt'><tr><th>beat</th><th>address</th><th>bytes</th></tr>";
      b.list.forEach(function (a, i) {
        var lo = s.type === "INCR" && i === 0 ? a : Math.floor(a / s.size) * s.size;
        var note2 = s.type === "INCR" && i === 0 && a % s.size ? " (unaligned first beat: only part of it is used)" : "";
        rows += "<tr" + (s.type === "WRAP" && i > 0 && a < b.list[i - 1] ? " class='cur'" : "") + "><td>" + i + "</td><td>" + hex(a) + "</td><td>" + hex(lo) + "–" + hex(Math.floor(a / s.size) * s.size + s.size - 1) + note2 + "</td></tr>";
      });
      tbl.innerHTML = rows + "</table>";
      // strip: the window from the lowest to the highest byte touched
      var lo = Math.min(Math.min.apply(null, b.list), s.type === "WRAP" ? b.lower : Infinity), hi = last;
      if (s.type === "WRAP") hi = Math.max(hi, b.lower + b.wsize - 1);
      lo = Math.floor(lo / s.size) * s.size; var cells = Math.min(64, Math.ceil((hi - lo + 1) / s.size));
      var h = "";
      for (var c = 0; c < cells; c++) {
        var base = lo + c * s.size, idx = [];
        b.list.forEach(function (a, i) { if (Math.floor(a / s.size) * s.size === base) idx.push(i); });
        h += "<div class='bcell" + (idx.length ? " on" : "") + "' title='" + hex(base) + "'><small>" + hex(base).slice(-3) + "</small><b>" + (idx.length ? idx.join(",") : "") + "</b></div>";
      }
      strip.innerHTML = h;
      info.innerHTML = "<span>" + s.len + " beats × " + s.size + " B = <b>" + s.len * s.size + " B</b></span>" +
        (s.type === "WRAP" ? "<span>wrap window: <b>" + hex(b.lower) + "–" + hex(b.lower + b.wsize - 1) + "</b></span>" : "") +
        (msgs.length ? "<span><b style='color:#d64545'>" + msgs.join("; ") + "</b></span>" : "<span>legal burst</span>");
      note.innerHTML = {
        FIXED: "FIXED: every beat uses the same address. Used for a FIFO or a data register behind one address.",
        INCR: "INCR: each beat adds the beat size, the normal burst for memory. The first beat may be unaligned; later beats are aligned. AXI4 allows up to 256 beats for INCR, and no burst may cross a 4 KB boundary, so a slave never has to deal with two pages.",
        WRAP: "WRAP: addresses increase and wrap back to the start of an aligned window of size × beats. A cache fills a line this way: it fetches the word the CPU is waiting for first (the 'critical word'), then the rest of the line. The highlighted row is where it wraps."
      }[s.type];
    }
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="burst"]').forEach(init);
  });
})();
