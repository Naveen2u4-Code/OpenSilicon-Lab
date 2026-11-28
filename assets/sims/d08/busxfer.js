/* D08 · APB and AHB transfers, cycle by cycle.
   APB: SETUP (PSEL=1, PENABLE=0) then ACCESS (PENABLE=1) until PREADY; wait states and PSLVERR.
   AHB: three pipelined transfers A (write), B (read), C (write); the address phase of one
   transfer overlaps the data phase of the previous one; wait states and the two-cycle ERROR
   response on B. Same behaviour as labs/d08/rtl/apb_regs.sv and ahb2apb.sv. */
(function () {
  "use strict";
  var el = UI.el;

  function apbWave(o) {
    var rows = { phase: [], psel: [], pen: [], pwr: [], paddr: [], pwd: [], prd: [], prdy: [], perr: [] };
    function push(ph, sel, en, a, wd, rd, rdy, err) {
      rows.phase.push(ph); rows.psel.push(sel); rows.pen.push(en); rows.pwr.push(sel ? (o.write ? 1 : 0) : 0);
      rows.paddr.push(a); rows.pwd.push(wd); rows.prd.push(rd); rows.prdy.push(rdy); rows.perr.push(err);
    }
    var n = o.b2b ? 2 : 1;
    push("IDLE", 0, 0, "", "", "", 0, 0);
    for (var t = 0; t < n; t++) {
      var a = t ? "0x08" : "0x04", wd = o.write ? (t ? "D1" : "D0") : "", rd = o.write ? "" : (t ? "R1" : "R0");
      push("SETUP", 1, 0, a, wd, "", 0, 0);
      for (var w = 0; w < o.waits; w++) push("wait", 1, 1, a, wd, "x", 0, 0);
      var err = (o.err && t === n - 1) ? 1 : 0;
      push("ACCESS", 1, 1, a, wd, rd, 1, err);
    }
    push("IDLE", 0, 0, "", "", "", 0, 0);
    var sig = [
      { name: "phase", values: rows.phase, bus: true },
      { name: "PSEL", values: rows.psel },
      { name: "PENABLE", values: rows.pen },
      { name: "PWRITE", values: rows.pwr },
      { name: "PADDR", values: rows.paddr, bus: true }
    ];
    if (o.write) sig.push({ name: "PWDATA", values: rows.pwd, bus: true });
    else sig.push({ name: "PRDATA", values: rows.prd, bus: true });
    sig.push({ name: "PREADY", values: rows.prdy }, { name: "PSLVERR", values: rows.perr });
    return { sig: sig, cycles: rows.phase.length };
  }

  function ahbWave(o) {
    // transfers: A write, B read (with waits / error), C write
    var xf = [{ n: "A", w: 1, waits: 0, err: 0 }, { n: "B", w: 0, waits: o.waits, err: o.err }, { n: "C", w: 1, waits: 0, err: 0 }];
    var r = { trans: [], addr: [], wr: [], wd: [], rd: [], rdy: [], resp: [], note: [] };
    function cyc(addrX, dataX, dataLast, errCycle) {
      r.trans.push(addrX ? "NONSEQ" : "IDLE");
      r.addr.push(addrX ? addrX.n : "");
      r.wr.push(addrX ? addrX.w : 0);
      r.wd.push(dataX && dataX.w ? "W" + dataX.n : "");
      r.rd.push(dataX && !dataX.w ? (dataLast && !dataX.err ? "R" + dataX.n : "x") : "");
      r.rdy.push(dataX ? (dataLast ? 1 : 0) : 1);
      r.resp.push(errCycle ? 1 : 0);
      r.note.push(dataX ? (errCycle ? (dataLast ? "ERR 2" : "ERR 1") : (dataLast ? "data " + dataX.n : "wait")) : "");
    }
    cyc(xf[0], null, false, false);                              // address phase of A
    for (var i = 0; i < xf.length; i++) {
      var d = xf[i], next = xf[i + 1] || null;
      for (var w = 0; w < d.waits; w++) cyc(next, d, false, false);
      if (d.err) { cyc(next, d, false, true); cyc(next, d, true, true); }
      else cyc(next, d, true, false);
    }
    cyc(null, null, false, false);
    return {
      sig: [
        { name: "data ph.", values: r.note, bus: true },
        { name: "HTRANS", values: r.trans, bus: true },
        { name: "HADDR", values: r.addr, bus: true },
        { name: "HWRITE", values: r.wr },
        { name: "HWDATA", values: r.wd, bus: true },
        { name: "HRDATA", values: r.rd, bus: true },
        { name: "HREADY", values: r.rdy },
        { name: "HRESP", values: r.resp }
      ], cycles: r.note.length
    };
  }

  function init(root) {
    var s = { mode: "apb", write: true, waits: 0, err: false, b2b: false };
    var canvas = el("canvas", { class: "wavecanvas" });
    var info = el("div", { class: "readout" });
    var note = el("p", { class: "simnote" });
    var ctl = el("div", { class: "controls" });
    var opSeg = UI.seg([["w", "write"], ["r", "read"]], "w", function (v) { s.write = v === "w"; render(); });
    var waits = UI.slider("wait states", 0, 3, 1, 0, function (v) { return v; }, function (v) { s.waits = v; render(); });
    var err = el("label", { class: "incheck" }, [el("input", { type: "checkbox", onchange: function (e) { s.err = e.target.checked; render(); } }), " slave error"]);
    var b2b = el("label", { class: "incheck" }, [el("input", { type: "checkbox", onchange: function (e) { s.b2b = e.target.checked; render(); } }), " two transfers back to back"]);
    ctl.appendChild(waits); ctl.appendChild(err); ctl.appendChild(b2b);
    var modeSeg = UI.seg([["apb", "APB"], ["ahb", "AHB-Lite pipeline"]], "apb", function (v) { s.mode = v; render(); });
    root.appendChild(el("div", { class: "simbar" }, [modeSeg, opSeg]));
    root.appendChild(ctl); root.appendChild(canvas); root.appendChild(info); root.appendChild(note);

    function render() {
      var apb = s.mode === "apb";
      opSeg.style.display = apb ? "" : "none"; b2b.style.display = apb ? "" : "none";
      waits.firstChild.textContent = apb ? "wait states (PREADY low) " : "wait states on B (HREADY low) ";
      var w = apb ? apbWave(s) : ahbWave(s);
      var edges = []; for (var i = 0; i <= w.cycles; i++) edges.push(i);
      Wave.draw(canvas, w.sig, { edges: edges, rowH: 27, labelW: 76 });
      if (apb) {
        var per = 2 + s.waits;
        info.innerHTML = "<span>cycles per transfer = 2 + waits = <b>" + per + "</b></span><span>at 100 MHz: <b>" + (100 / per).toFixed(1) + " M transfers/s</b></span>" +
          (s.err ? "<span>response: <b style='color:var(--analog)'>PSLVERR</b> in the last ACCESS cycle</span>" : "<span>response: <b>OKAY</b></span>");
        note.innerHTML = "SETUP always lasts one cycle; ACCESS lasts until PREADY is high at a rising edge. PADDR, PWRITE and PWDATA must not change from SETUP to the end of ACCESS. " +
          (s.b2b ? "Back to back, the next SETUP follows the last ACCESS cycle directly: PSEL stays high but PENABLE drops for one cycle, so APB can never move a word every cycle." :
            "PRDATA only has to be valid in the last ACCESS cycle (shown as x before that).");
      } else {
        var total = w.cycles - 2, ideal = 3;
        info.innerHTML = "<span>3 transfers in <b>" + (w.cycles - 1) + "</b> cycles (ideal pipeline: " + (ideal + 1) + ")</span>" +
          (s.err ? "<span>B: <b style='color:var(--analog)'>ERROR</b>, two cycles</span>" : "<span>B: <b>OKAY</b></span>");
        note.innerHTML = "Each transfer has an address phase (HTRANS, HADDR, HWRITE) and, one cycle later, a data phase (HWDATA or HRDATA). The address phase of the next transfer overlaps the data phase of the current one, so with no waits AHB moves one word per cycle. " +
          "When the slave holds HREADY low, both phases stretch: C's address stays on the bus until B's data phase ends. An ERROR takes two cycles: HRESP=1 with HREADY=0 first, so the master can cancel C before it is accepted.";
      }
    }
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="busxfer"]').forEach(init);
  });
})();
