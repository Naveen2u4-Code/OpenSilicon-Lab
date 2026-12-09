/* D12 · Objections and drain time. Eight bytes are sent; the line and the checker lag behind the
   sequence. The run phase ends when the last objection is dropped; anything later is not checked. */
(function () {
  "use strict";
  var el = UI.el;
  var N = 8, BITS = 10;                                  // bytes; one frame = 10 bit times
  function init(root) {
    var o = { raise: 1, when: "seq", drain: 0, lag: 12, chk: 1 };
    var b1 = el("div", { class: "simbar" }), b2 = el("div", { class: "simbar" });
    b1.appendChild(UI.seg([[1, "test raises an objection"], [0, "nobody raises one"]], 1, function (v) { o.raise = v; render(); }));
    b1.appendChild(UI.seg([["seq", "drops when the sequence ends"], ["never", "forgets to drop"]], "seq", function (v) { o.when = v; render(); }));
    b1.appendChild(UI.seg([[1, "check_phase looks for leftovers"], [0, "it does not"]], 1, function (v) { o.chk = v; render(); }));
    b2.appendChild(UI.slider("drain time (bit times)", 0, 40, 2, o.drain, String, function (v) { o.drain = v; render(); }));
    b2.appendChild(UI.slider("DUT latency (bit times)", 2, 30, 2, o.lag, String, function (v) { o.lag = v; render(); }));
    var cv = el("canvas", { class: "wavecanvas" }), info = el("div", { class: "readout" }), note = el("p", { class: "simnote" });
    [b1, b2, cv, info, note].forEach(function (x) { root.appendChild(x); });
    function render() {
      var seqEnd = N * BITS, T = 130, hung = o.raise && o.when === "never";
      var end = !o.raise ? 0 : hung ? T : Math.min(T, seqEnd + o.drain);
      var drv = [], out = [], obj = [], run = [];
      for (var t = 0; t < T; t++) {
        var on = t < end, i = Math.floor(t / BITS), j = Math.floor((t - o.lag) / BITS);
        drv.push(!on ? "" : t < seqEnd ? "byte " + i : "idle");
        out.push(!on ? "" : t >= o.lag && j < N ? "byte " + j : "idle");
        obj.push(on ? 1 : 0); run.push(on ? 1 : 0);
      }
      Wave.draw(cv, [
        { name: "objections", values: obj, color: "#c9783a" },
        { name: "sequence", bus: true, values: drv },
        { name: "DUT output", bus: true, values: out, color: "#1f9d6b" }
      ], { rowH: 32, labelW: 92, edges: end > 0 && end < T ? [end] : [] });
      var got = 0;
      for (var k = 0; k < N; k++) if (o.lag + (k + 1) * BITS <= end) got++;
      var sent = end >= seqEnd ? N : 0, lost = sent - got;
      info.innerHTML = "<span>run phase ends at <b>" + (hung ? "never" : end + " bit times") + "</b></span><span>sent <b>" + sent + "</b></span><span>checked <b>" + got + "</b></span><span>never checked <b" + (lost ? " style='color:#d64545'" : "") + ">" + lost + "</b></span>";
      var msg;
      if (!o.raise) msg = "With no objection, the run phase ends at time 0: nothing is sent and nothing is compared. " + (o.chk ? "The lab's check_phase reports \"nothing was compared\", so the test fails." : "With no check for this, the test passes in zero time. Look at the end time of a suspiciously fast pass.");
      else if (hung) msg = "The sequence is finished, but the objection is never dropped, so the simulation runs until a timeout kills it. UVM's +UVM_OBJECTION_TRACE (SystemVerilog) shows who still holds one.";
      else if (lost > 0) msg = lost + " byte" + (lost > 1 ? "s are" : " is") + " still inside the DUT when the run phase ends. " + (o.chk ? "check_phase finds " + (lost > 1 ? "them" : "it") + " in the expected FIFO and reports an error." : "Nobody notices: the test passes, and a bug in " + (lost > 1 ? "those bytes" : "that byte") + " would escape.") + " Drain for at least the DUT's latency.";
      else msg = "The drain time covers the latency: every byte sent has come out and been compared before the phase ends.";
      note.textContent = msg;
    }
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="objection"]').forEach(init); });
})();
