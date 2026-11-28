/* D07 · The classic 5-stage pipeline (IF ID EX MEM WB) with data and control hazards.
   Timing rules (in-order, one instruction per cycle when nothing stalls):
     - the register file is written in the first half of WB and read in the second half
       of ID, so a consumer may be in ID in the same cycle its producer is in WB;
     - without forwarding, a consumer's EX must come after the producer's WB;
     - with forwarding, after the producer's EX (ALU result) or MEM (load data): a load
       followed by its user still costs one stall (the load-use hazard);
     - branches are resolved in EX and predicted not taken: a taken branch flushes the
       two instructions fetched behind it.
   The program is a dynamic trace: loops are already unrolled into the order executed. */
(function () {
  "use strict";
  var el = UI.el;

  // [text, dest, [sources], kind, taken]   kind: a = ALU, l = load, s = store, b = branch
  var PROGS = {
    raw: { name: "Data hazards (ALU chain)", list: [
      ["add  x1, x2, x3", 1, [2, 3], "a"], ["sub  x4, x1, x5", 4, [1, 5], "a"], ["and  x6, x1, x7", 6, [1, 7], "a"],
      ["or   x8, x1, x9", 8, [1, 9], "a"], ["xor  x10, x4, x6", 10, [4, 6], "a"]] },
    load: { name: "Load-use hazard", list: [
      ["lw   x1, 0(x2)", 1, [2], "l"], ["add  x3, x1, x4", 3, [1, 4], "a"], ["lw   x5, 4(x2)", 5, [2], "l"],
      ["addi x6, x7, 1", 6, [7], "a"], ["add  x8, x5, x6", 8, [5, 6], "a"], ["sw   x8, 8(x2)", 0, [8, 2], "s"]] },
    loop: { name: "Loop (branch taken twice, then falls through)", list: [
      ["addi x5, x5, -1", 5, [5], "a"], ["lw   x6, 0(x10)", 6, [10], "l"], ["add  x7, x7, x6", 7, [7, 6], "a"], ["bne  x5, x0, loop", 0, [5, 0], "b", true],
      ["addi x5, x5, -1", 5, [5], "a"], ["lw   x6, 0(x10)", 6, [10], "l"], ["add  x7, x7, x6", 7, [7, 6], "a"], ["bne  x5, x0, loop", 0, [5, 0], "b", true],
      ["addi x5, x5, -1", 5, [5], "a"], ["lw   x6, 0(x10)", 6, [10], "l"], ["add  x7, x7, x6", 7, [7, 6], "a"], ["bne  x5, x0, loop", 0, [5, 0], "b", false],
      ["sw   x7, 0(x11)", 0, [7, 11], "s"]] },
    sched: { name: "Load-use, rescheduled by the compiler", list: [
      ["lw   x1, 0(x2)", 1, [2], "l"], ["lw   x5, 4(x2)", 5, [2], "l"], ["addi x6, x7, 1", 6, [7], "a"],
      ["add  x3, x1, x4", 3, [1, 4], "a"], ["add  x8, x5, x6", 8, [5, 6], "a"], ["sw   x8, 8(x2)", 0, [8, 2], "s"]] }
  };

  function schedule(list, fwd) {
    var rows = [], lastProd = {}, prevEx = 0, nextIf = 1, notes = [], stalls = 0, flushes = 0;
    list.forEach(function (ins) {
      var r = { text: ins[0], fetch: nextIf, kind: ins[3] };
      var idStart = Math.max(r.fetch + 1, prevEx);          // ID frees up when the previous one moves to EX
      var ex = Math.max(idStart + 1, prevEx + 1), why = null;
      ins[2].forEach(function (src) {
        if (!src || lastProd[src] === undefined) return;
        var p = rows[lastProd[src]], need;
        if (!fwd) need = p.wb + 1;
        else need = p.kind === "l" ? p.mem + 1 : p.ex + 1;
        if (need > ex) { ex = need; why = { src: src, from: p.text.split(/\s+/)[0] }; }
        if (fwd && ex === p.ex + 1 && p.kind !== "l") notes.push(r.text.trim() + ": x" + src + " forwarded EX/MEM → EX from " + p.text.split(/\s+/)[0]);
        else if (fwd && ex === p.ex + 2 && p.kind !== "l") notes.push(r.text.trim() + ": x" + src + " forwarded MEM/WB → EX");
        else if (fwd && p.kind === "l" && ex === p.mem + 1) notes.push(r.text.trim() + ": x" + src + " forwarded from the load's MEM/WB register");
      });
      r.id = idStart; r.ex = ex; r.mem = ex + 1; r.wb = ex + 2;
      var st = ex - Math.max(idStart + 1, prevEx + 1);
      if (st > 0) { stalls += st; notes.push(r.text.trim() + ": " + st + " stall cycle" + (st > 1 ? "s" : "") + " waiting for x" + why.src + " (" + why.from + (fwd ? ", load-use" : ", no forwarding") + ")"); }
      r.stall = st;
      rows.push(r);
      if (ins[1]) lastProd[ins[1]] = rows.length - 1;
      prevEx = ex;
      nextIf = idStart;                                        // the next instruction is fetched while this one decodes
      if (ins[3] === "b" && ins[4]) {                          // taken: flush the 2 wrong-path fetches
        for (var k = 1; k <= 2; k++) rows.push({ text: "(wrong path " + k + ")", fetch: idStart + k - 1, flush: ex + 1, kind: "x" });
        flushes += 2;
        nextIf = ex + 1;
        notes.push(ins[0].trim() + ": taken, resolved in EX; 2 wrong-path instructions flushed");
      }
    });
    return { rows: rows, stalls: stalls, flushes: flushes, notes: notes };
  }

  function init(root) {
    var prog = "raw", fwd = true, cyc = 0;
    var grid = el("div", { class: "table-scroll" });
    var info = el("div");
    var slider = UI.slider("cycle", 0, 30, 1, 0, function (v) { return v === 0 ? "all" : v; }, function (v) { cyc = v; render(); });

    function render() {
      var list = PROGS[prog].list, sc = schedule(list, fwd), rows = sc.rows;
      var last = 0; rows.forEach(function (r) { last = Math.max(last, r.wb || r.flush || 0); });
      slider.input.max = last;
      var h = "<table class='pipe'><tr><th>instruction</th>";
      for (var c = 1; c <= last; c++) h += "<th class='" + (c === cyc ? "cur" : "") + "'>" + c + "</th>";
      h += "</tr>";
      rows.forEach(function (r) {
        h += "<tr" + (r.kind === "x" ? " class='flushrow'" : "") + "><td class='ptext'>" + r.text + "</td>";
        for (var c = 1; c <= last; c++) {
          var st = "", cls = "";
          if (r.kind === "x") {
            if (c === r.fetch) st = "IF"; else if (c > r.fetch && c < r.flush) st = "ID";
            else if (c === r.flush) { st = "×"; cls = "pflush"; }
          } else {
            if (c >= r.fetch && c < r.id) { st = "IF"; if (c > r.fetch) cls = "pstall"; }
            else if (c >= r.id && c < r.ex) { st = "ID"; if (c > r.id) cls = "pstall"; }
            else if (c === r.ex) st = "EX"; else if (c === r.mem) st = "MEM"; else if (c === r.wb) st = "WB";
          }
          if (st && !cls) cls = "p" + st.toLowerCase();
          if (cyc && c > cyc) { st = ""; cls = ""; }
          h += "<td class='" + cls + (c === cyc ? " cur" : "") + "'>" + st + "</td>";
        }
        h += "</tr>";
      });
      grid.innerHTML = h + "</table>";
      var n = list.length, cycles = last, cpi = (cycles - 4) / n;
      info.innerHTML = "<div class='readout'><span>instructions <b>" + n + "</b></span><span>cycles <b>" + cycles + "</b></span><span>stall cycles <b>" + sc.stalls + "</b></span><span>flushed <b>" + sc.flushes + "</b></span><span>CPI (after the 4-cycle fill) <b>" + cpi.toFixed(2) + "</b></span></div>" +
        "<ul class='pnotes'>" + sc.notes.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>";
    }
    var segP = UI.seg(Object.keys(PROGS).map(function (k) { return [k, PROGS[k].name]; }), prog, function (v) { prog = v; cyc = 0; slider.input.value = 0; slider.refresh(); render(); });
    var segF = UI.seg([[true, "Forwarding on"], [false, "Forwarding off"]], fwd, function (v) { fwd = v; render(); });
    root.appendChild(el("div", { class: "simbar" }, [segP]));
    root.appendChild(el("div", { class: "simbar" }, [segF]));
    root.appendChild(el("div", { class: "controls" }, [slider]));
    root.appendChild(grid);
    root.appendChild(info);
    UI.keys(root, { arrowright: function () { cyc = Math.min(+slider.input.max, cyc + 1); slider.input.value = cyc; slider.refresh(); render(); },
                    arrowleft: function () { cyc = Math.max(0, cyc - 1); slider.input.value = cyc; slider.refresh(); render(); } });
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="pipeline"]').forEach(init);
  });
})();
