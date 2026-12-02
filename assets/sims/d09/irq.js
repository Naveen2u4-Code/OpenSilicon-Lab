/* D09 · A timer, its interrupt flag and the CPU that services it, cycle by cycle.
   The timer counts once per PRESCALE+1 clocks and wraps after COMPARE, setting STATUS.match.
   IRQ = STATUS & ENABLE. The CPU takes the interrupt after a latency, runs a short handler that
   clears the flag by writing 1 to it (W1C), and returns. Or, with interrupts off, it polls. */
(function () {
  "use strict";
  var el = UI.el, N = 64;

  function run(o) {
    var pc = 0, cnt = 0, status = 0, cpu = [], rows = { tick: [], count: [], match: [], status: [], irq: [], w1c: [] };
    var mode = "main", wait = 0, isrStep = 0, entries = 0, matches = 0, lost = 0, lat = [], pendSince = -1, pollT = 0;
    for (var c = 0; c < N; c++) {
      var tick = pc === o.pre ? 1 : 0, match = tick && cnt === o.cmp ? 1 : 0;
      var irq = status && o.en ? 1 : 0, w1c = 0;
      // CPU
      var label;
      if (o.mode === "irq") {
        if (mode === "main" && irq) { mode = "entry"; wait = o.lat; }
        if (mode === "entry") { label = "entry"; if (--wait <= 0) { mode = "isr"; isrStep = 0; entries++; } }
        else if (mode === "isr") {
          label = "ISR"; isrStep++;
          if (isrStep === 2 && o.clear) w1c = 1;
          if (isrStep === 3) mode = "main";
        } else label = "main";
      } else {                                         // polling every o.poll cycles
        pollT++;
        if (mode === "isr") { label = "handle"; isrStep++; if (isrStep === 1 && o.clear) w1c = 1; if (isrStep === 2) mode = "main"; }
        else if (pollT >= o.poll) { pollT = 0; label = "poll"; if (status) { mode = "isr"; isrStep = 0; entries++; } }
        else label = "main";
      }
      if (w1c && pendSince >= 0) { lat.push(c - pendSince); pendSince = -1; }
      rows.tick.push(tick); rows.count.push(cnt); rows.match.push(match); rows.status.push(status); rows.irq.push(irq); rows.w1c.push(w1c); cpu.push(label);
      // registers update at the clock edge (hardware set wins over the clear)
      if (match) { matches++; if (status && !w1c) lost++; if (pendSince < 0 || w1c) pendSince = c + 1; }
      status = match ? 1 : (w1c ? 0 : status);
      pc = tick ? 0 : pc + 1;
      if (tick) cnt = match ? 0 : cnt + 1;
    }
    return { rows: rows, cpu: cpu, entries: entries, matches: matches, lost: lost, lat: lat };
  }

  function init(root) {
    var o = { pre: 1, cmp: 4, en: true, lat: 3, clear: true, mode: "irq", poll: 9 };
    var bar = el("div", { class: "simbar" }), bar2 = el("div", { class: "simbar" });
    var canvas = el("canvas", { class: "wavecanvas" }), info = el("div", { class: "readout" }), note = el("p", { class: "simnote" });
    bar.appendChild(UI.seg([["irq", "interrupt"], ["poll", "polling"]], o.mode, function (v) { o.mode = v; render(); }));
    bar.appendChild(UI.slider("PRESCALE", 0, 3, 1, o.pre, String, function (v) { o.pre = v; render(); }));
    bar.appendChild(UI.slider("COMPARE", 1, 9, 1, o.cmp, String, function (v) { o.cmp = v; render(); }));
    function chk(label, key) {
      var c = el("input", { type: "checkbox" }); c.checked = o[key];
      c.addEventListener("change", function () { o[key] = c.checked; render(); });
      return el("label", { class: "incheck" }, [c, " " + label]);
    }
    bar2.appendChild(chk("IRQ_ENABLE", "en"));
    bar2.appendChild(chk("handler clears the flag (W1C)", "clear"));
    bar2.appendChild(UI.slider("interrupt latency", 1, 8, 1, o.lat, function (v) { return v + " cycles"; }, function (v) { o.lat = v; render(); }));
    bar2.appendChild(UI.slider("poll every", 3, 20, 1, o.poll, function (v) { return v + " cycles"; }, function (v) { o.poll = v; render(); }));
    root.appendChild(bar); root.appendChild(bar2); root.appendChild(canvas); root.appendChild(info); root.appendChild(note);

    function render() {
      var r = run(o), period = (o.pre + 1) * (o.cmp + 1);
      Wave.draw(canvas, [
        { name: "tick", values: r.rows.tick },
        { name: "COUNT", values: r.rows.count, bus: true },
        { name: "match", values: r.rows.match },
        { name: "STATUS", values: r.rows.status },
        { name: "IRQ", values: r.rows.irq },
        { name: "W1C write", values: r.rows.w1c },
        { name: "CPU", values: r.cpu, bus: true }
      ], { rowH: 28, labelW: 80 });
      var avg = r.lat.length ? (r.lat.reduce(function (a, b) { return a + b; }, 0) / r.lat.length).toFixed(1) : "-";
      info.innerHTML = "<span>timer period <b>" + period + "</b> clocks = (PRESCALE+1)(COMPARE+1)</span><span>matches: <b>" + r.matches + "</b></span>" +
        "<span>" + (o.mode === "irq" ? "handler runs" : "events handled") + ": <b>" + r.entries + "</b></span><span>flag set → cleared: <b>" + avg + "</b> cycles</span>" +
        (r.lost ? "<span><b style='color:#d64545'>" + r.lost + " events merged</b> (a match came while the flag was still set)</span>" : "");
      var msg;
      if (o.mode === "irq" && !o.en) msg = "IRQ_ENABLE is off: STATUS still records every match, but the IRQ line stays low and the CPU never hears about it. Software could poll STATUS instead.";
      else if (o.mode === "irq" && !o.clear) msg = "The handler returns without clearing STATUS. The IRQ line is a level, so it is still high and the CPU takes the interrupt again at once: an interrupt storm, and main never runs.";
      else if (o.mode === "irq") msg = "Each match sets STATUS; with ENABLE set, IRQ follows. After the entry latency the handler writes 1 to the STATUS bit (W1C), IRQ falls, and the CPU returns to main.";
      else msg = "Polling: the CPU reads STATUS every few cycles. The response time depends on the polling interval, and the CPU spends cycles checking even when nothing happened. Make the interval longer than the timer period and events merge.";
      note.textContent = msg;
    }
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="irq"]').forEach(init); });
})();
