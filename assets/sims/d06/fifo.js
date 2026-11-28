/* D06 · Synchronous FIFO explorer. An 8-entry circular buffer with the same pointer
   logic as labs/d06/rtl/sync_fifo.sv: 4-bit pointers, the low 3 bits index the memory
   and the MSB counts laps. Push, pop, or both; switch to 3-bit pointers to see why
   full and empty cannot be told apart without the extra bit. */
(function () {
  "use strict";
  var el = UI.el;
  var DEPTH = 8;

  function bin(v, n) { var s = ""; for (var i = n - 1; i >= 0; i--) s += (v >> i) & 1; return s; }

  function init(root) {
    var extra = true, mem = [], wptr = 0, rptr = 0, next = 0x41, log = [];
    var svg = el("div", { class: "fifoviz" });
    var info = el("div", { class: "readout" });
    var eq = el("pre", { class: "mini" });
    var verdict = el("div");
    var hist = el("div", { class: "simnote" });

    function PW() { return extra ? 4 : 3; }
    function MASK() { return (1 << PW()) - 1; }
    function state() {
      var w = wptr & MASK(), r = rptr & MASK();
      var empty = w === r;
      var full = extra ? (w ^ r) === 8 : false;            // 3-bit: full is undetectable
      var count = (w - r) & MASK();
      return { w: w, r: r, empty: empty, full: full, count: count, trueCount: wptr - rptr };
    }
    function act(push, pop) {
      var s = state(), did = [];
      var dpush = push && !s.full, dpop = pop && !s.empty;
      if (!extra && push && wptr - rptr >= DEPTH) dpush = true;  // the 3-bit FIFO cannot see it is full
      if (dpop) { did.push("pop " + (mem[rptr % DEPTH] == null ? "?" : String.fromCharCode(mem[rptr % DEPTH]))); rptr++; }
      if (dpush) {
        if (wptr - rptr >= DEPTH) did.push("push " + String.fromCharCode(next) + " OVERWROTE " + String.fromCharCode(mem[wptr % DEPTH]));
        else did.push("push " + String.fromCharCode(next));
        mem[wptr % DEPTH] = next; wptr++; next = next === 0x5A ? 0x41 : next + 1;
        if (wptr - rptr > DEPTH) rptr = wptr - DEPTH;        // data lost: the reader skips a lap
      }
      if (push && !dpush) did.push("push refused (full)");
      if (pop && !dpop) did.push("pop refused (empty)");
      log.unshift(did.join(", "));
      log = log.slice(0, 5);
      render();
    }

    function render() {
      var s = state(), cx = 150, cy = 150, R = 105, h = "";
      h += "<svg viewBox='0 0 300 300' class='ring' role='img' aria-label='FIFO ring buffer'>";
      for (var i = 0; i < DEPTH; i++) {
        var a0 = (i / DEPTH) * 2 * Math.PI - Math.PI / 2 - Math.PI / DEPTH, a1 = a0 + 2 * Math.PI / DEPTH;
        var r0 = 62, r1 = 128;
        var p = function (a, r) { return (cx + r * Math.cos(a)).toFixed(1) + "," + (cy + r * Math.sin(a)).toFixed(1); };
        var used = (i - (rptr % DEPTH) + DEPTH) % DEPTH < (wptr - rptr) || (wptr - rptr >= DEPTH);
        h += "<path d='M" + p(a0, r0) + " L" + p(a0, r1) + " A" + r1 + "," + r1 + " 0 0 1 " + p(a1, r1) + " L" + p(a1, r0) + " A" + r0 + "," + r0 + " 0 0 0 " + p(a0, r0) + "Z' class='slot" + (used ? " used" : "") + "'/>";
        var am = (a0 + a1) / 2;
        h += "<text x='" + (cx + 96 * Math.cos(am)).toFixed(1) + "' y='" + (cy + 96 * Math.sin(am) + 5).toFixed(1) + "' class='sv'>" + (used && mem[i] != null ? String.fromCharCode(mem[i]) : "") + "</text>";
        h += "<text x='" + (cx + 142 * Math.cos(am)).toFixed(1) + "' y='" + (cy + 142 * Math.sin(am) + 4).toFixed(1) + "' class='si'>" + i + "</text>";
      }
      function arrow(idx, cls, label, off) {
        var am = ((idx % DEPTH) + 0.5) / DEPTH * 2 * Math.PI - Math.PI / 2 - Math.PI / DEPTH + off;
        var x1 = cx + 18 * Math.cos(am), y1 = cy + 18 * Math.sin(am), x2 = cx + 58 * Math.cos(am), y2 = cy + 58 * Math.sin(am);
        return "<line x1='" + x1 + "' y1='" + y1 + "' x2='" + x2 + "' y2='" + y2 + "' class='ptr " + cls + "' marker-end='url(#ah-" + cls + ")'/>" +
          "<text x='" + (cx + 36 * Math.cos(am) + (off > 0 ? 8 : -8)) + "' y='" + (cy + 36 * Math.sin(am)) + "' class='pl " + cls + "'>" + label + "</text>";
      }
      h += "<defs><marker id='ah-w' viewBox='0 0 10 10' refX='8' refY='5' markerWidth='6' markerHeight='6' orient='auto'><path d='M0,0 L10,5 L0,10z' class='ah w'/></marker>" +
        "<marker id='ah-r' viewBox='0 0 10 10' refX='8' refY='5' markerWidth='6' markerHeight='6' orient='auto'><path d='M0,0 L10,5 L0,10z' class='ah r'/></marker></defs>";
      h += arrow(wptr, "w", "w", 0.12) + arrow(rptr, "r", "r", -0.12);
      h += "</svg>";
      svg.innerHTML = h;

      var n = PW();
      info.innerHTML =
        "<span>wptr <b>" + (extra ? "<u>" + bin(s.w >> 3, 1) + "</u>" + bin(s.w & 7, 3) : bin(s.w, 3)) + "</b> (index " + (s.w & 7) + ")</span>" +
        "<span>rptr <b>" + (extra ? "<u>" + bin(s.r >> 3, 1) + "</u>" + bin(s.r & 7, 3) : bin(s.r, 3)) + "</b> (index " + (s.r & 7) + ")</span>" +
        "<span>count <b>" + s.count + "</b></span>" +
        "<span>empty <b>" + (s.empty ? 1 : 0) + "</b></span><span>full <b>" + (s.full ? 1 : 0) + "</b></span>" +
        "<span>really stored <b>" + Math.min(DEPTH, s.trueCount) + "</b></span>";
      eq.textContent = extra
        ? "empty = (wptr == rptr)                     = (" + bin(s.w, 4) + " == " + bin(s.r, 4) + ") = " + (s.empty ? 1 : 0) +
          "\nfull  = (wptr ^ rptr) == 4'b1000           = (" + bin(s.w ^ s.r, 4) + " == 1000) = " + (s.full ? 1 : 0) +
          "\ncount = wptr - rptr (mod 16)               = " + s.count
        : "empty = (wptr == rptr)                     = (" + bin(s.w, 3) + " == " + bin(s.r, 3) + ") = " + (s.empty ? 1 : 0) +
          "\nfull  = ?   8 entries stored also gives wptr == rptr" +
          "\ncount = wptr - rptr (mod 8)                = " + s.count + (s.trueCount >= DEPTH ? "   (really 8)" : "");
      var v;
      if (!extra && s.trueCount >= DEPTH) v = "<div class='verdict bad'><b>Full looks empty.</b> With 3-bit pointers, 8 entries stored gives wptr == rptr, exactly like 0 entries. The FIFO reports empty, refuses to pop, and the next push overwrites the oldest entry. Fixes: the extra lap bit (switch back), a separate count register, or never filling beyond 7.</div>";
      else if (s.full) v = "<div class='verdict warnv'><b>Full.</b> Same index (" + (s.w & 7) + "), different lap bit: the writer is exactly one lap ahead. Pushes are refused until something is popped.</div>";
      else if (s.empty) v = "<div class='verdict ok'><b>Empty.</b> Both pointers are equal, lap bit included. Pops are refused. " + (extra ? "Push 8 times to see full." : "Now push 8 times.") + "</div>";
      else v = "<div class='verdict ok'>" + s.count + " of 8 entries in use. The writer adds at w, the reader takes from r, and both pointers only ever count up: the memory index is the pointer mod 8.</div>";
      verdict.innerHTML = v;
      hist.innerHTML = log.length ? "Last steps (newest first): " + log.map(function (x) { return "<code>" + x + "</code>"; }).join(" · ") : "";
    }

    var mode = UI.seg([[true, "4-bit pointers (lab)"], [false, "3-bit pointers (no lap bit)"]], true, function (v) { extra = v; wptr = rptr = 0; mem = []; log = []; render(); });
    var bar = el("div", { class: "btnrow" }, [
      el("button", { type: "button", class: "btn small primary", text: "Push (P)", onclick: function () { act(true, false); } }),
      el("button", { type: "button", class: "btn small", text: "Pop (O)", onclick: function () { act(false, true); } }),
      el("button", { type: "button", class: "btn small", text: "Push + pop", onclick: function () { act(true, true); } }),
      el("button", { type: "button", class: "btn small", text: "Reset", onclick: function () { wptr = rptr = 0; mem = []; log = []; next = 0x41; render(); } })
    ]);
    root.appendChild(el("div", { class: "simbar" }, [mode, bar]));
    root.appendChild(el("div", { class: "fifolayout" }, [svg, el("div", {}, [info, eq, verdict, hist])]));
    UI.keys(root, { p: function () { act(true, false); }, o: function () { act(false, true); } });
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="fifo"]').forEach(init);
  });
})();
