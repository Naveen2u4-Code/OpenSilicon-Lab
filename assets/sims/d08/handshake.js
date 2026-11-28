/* D08 · The AXI VALID/READY handshake. Click VALID and READY for each of 12 cycles; a beat
   transfers at every rising edge where both are high. The source must hold VALID (and its
   data) until the handshake; it must not wait for READY before raising VALID. */
(function () {
  "use strict";
  var el = UI.el, N = 12;
  var PRESETS = {
    valid_first: { name: "VALID first", v: "011111111100", r: "000110011100" },
    ready_first: { name: "READY first", v: "000111011100", r: "011111111110" },
    together:    { name: "every cycle", v: "011111111100", r: "011111111100" },
    backpress:   { name: "back-pressure", v: "011111111110", r: "010010010010" },
    illegal:     { name: "VALID dropped (illegal)", v: "011001100000", r: "000000110000" },
    deadlock:    { name: "waiting for each other", v: "000000000000", r: "000000000000" }
  };

  function init(root) {
    var v = [], r = [];
    function load(k) { var p = PRESETS[k]; for (var i = 0; i < N; i++) { v[i] = +p.v[i]; r[i] = +p.r[i]; } cur = k; render(); }
    var cur = "valid_first";
    var grid = el("div", { class: "hsgrid" });
    var canvas = el("canvas", { class: "wavecanvas" });
    var info = el("div", { class: "readout" });
    var note = el("p", { class: "simnote" });
    var bar = el("div", { class: "simbar" });
    var sel = el("select", { "aria-label": "preset", onchange: function (e) { load(e.target.value); } });
    Object.keys(PRESETS).forEach(function (k) { sel.appendChild(el("option", { value: k, text: PRESETS[k].name })); });
    bar.appendChild(el("label", { class: "incheck" }, ["preset ", sel]));
    root.appendChild(bar); root.appendChild(grid); root.appendChild(canvas); root.appendChild(info); root.appendChild(note);

    function row(name, arr) {
      var d = el("div", { class: "hsrow" }, [el("span", { class: "hslab", text: name })]);
      arr.forEach(function (x, i) {
        d.appendChild(el("button", { type: "button", class: "bitbtn", "aria-pressed": String(!!x), title: name + " in cycle " + i, text: String(x),
          onclick: function () { arr[i] = arr[i] ? 0 : 1; cur = ""; sel.value = ""; render(); } }));
      });
      return d;
    }

    function render() {
      grid.innerHTML = "";
      grid.appendChild(row("VALID", v)); grid.appendChild(row("READY", r));
      var beat = 0, data = [], hs = [], beats = 0, viol = [];
      for (var i = 0; i < N; i++) {
        data.push(v[i] ? "D" + beat : "");
        var h = v[i] && r[i];
        hs.push(h ? 1 : 0);
        if (h) { beat++; beats++; }
        else if (v[i] && i + 1 < N && !v[i + 1]) viol.push(i + 1);
      }
      var edges = []; for (var k = 0; k <= N; k++) edges.push(k);
      Wave.draw(canvas, [
        { name: "VALID", values: v.slice() },
        { name: "READY", values: r.slice() },
        { name: "DATA", values: data, bus: true },
        { name: "transfer", values: hs }
      ], { edges: edges, rowH: 27, labelW: 70 });
      var waitV = 0; for (i = 0; i < N; i++) if (v[i] && !r[i]) waitV++;
      info.innerHTML = "<span>beats transferred: <b>" + beats + "</b> in " + N + " cycles</span><span>cycles with VALID waiting for READY: <b>" + waitV + "</b></span>" +
        (viol.length ? "<span><b style='color:#d64545'>protocol error</b>: VALID dropped before READY in cycle " + viol.join(", ") + "</span>" : "<span>protocol: <b>OK</b></span>");
      var msg = {
        valid_first: "The source has data and raises VALID; the sink is busy and takes it when it raises READY. VALID and DATA stay put while waiting.",
        ready_first: "The sink is ready before the data exists: READY high early is allowed, and the beat goes the moment VALID rises.",
        together: "Both high on every cycle: one beat per clock, the full bandwidth of the channel.",
        backpress: "The sink accepts one beat in three: back-pressure. The source keeps VALID high and the same data until each handshake.",
        illegal: "VALID falls before any READY: the beat was offered and withdrawn. AXI forbids this; a checker (and the lab testbench) flags it, and a sink that raised READY late would see different data.",
        deadlock: "Nothing moves. AXI's rule against deadlock: a source must never wait for READY before asserting VALID. A sink may wait for VALID before READY."
      };
      note.textContent = msg[cur] || "Your own pattern: a beat moves at every edge where VALID and READY are both 1 (the transfer row).";
    }
    load("valid_first");
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="handshake"]').forEach(init);
  });
})();
