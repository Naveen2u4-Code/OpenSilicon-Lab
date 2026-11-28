/* D05 · Pipelining and retiming explorer. The MAC's datapath as a chain of logic levels
   (unit gate delays): Booth selection, the Wallace tree, the final adder, and the
   accumulator loop. Click the gaps to place pipeline registers, or let the tool place
   N registers optimally (retiming). Each register costs one flip-flop per bit crossing
   that point, and 3 gate delays of clock-to-Q + setup. */
(function () {
  "use strict";
  var el = UI.el;
  var OVH = 3;                                  // clk-to-q + setup, in gate delays
  // feed-forward levels: [block, width of the signal AFTER this level]
  var FF = [];
  function add(block, n, widths) { for (var i = 0; i < n; i++) FF.push([block, widths[Math.min(i, widths.length - 1)]]); }
  add("booth", 3, [64, 160, 288]);              // recode, select ±a/±2a, invert: 9 rows × 32 bits
  add("tree", 8, [288, 192, 192, 128, 128, 96, 96, 64]);   // 4 carry-save levels, 2 gates each
  add("cpa", 12, [64, 64, 64, 64, 64, 64, 64, 64, 64, 64, 64, 32]);   // Kogge-Stone, 32 bits
  var LOOP = 13, ACCW = 40;                     // 40-bit accumulator adder, inside the feedback loop
  var COL = { booth: "--analog", tree: "--digital", cpa: "--ok", loop: "--warn" };
  var NAME = { booth: "Booth select", tree: "Wallace tree", cpa: "final adder", loop: "accumulate (loop)" };

  function evalCuts(cuts) {   // cuts: sorted boundary indices 1..FF.length (after level k)
    var stages = [], prev = 0;
    cuts.forEach(function (c) { stages.push(c - prev); prev = c; });
    stages.push(FF.length - prev + LOOP);       // the last stage runs into the accumulator
    var flops = ACCW + cuts.reduce(function (s, c) { return s + FF[c - 1][1]; }, 0);
    var maxS = Math.max.apply(null, stages), T = maxS + OVH;
    return { stages: stages, T: T, flops: flops, lat: cuts.length + 1 };
  }
  function best(n) {
    var L = FF.length, bestR = null, bestC = [];
    function rec(start, left, cur) {
      if (!left) {
        var r = evalCuts(cur);
        if (!bestR || r.T < bestR.T || (r.T === bestR.T && r.flops < bestR.flops)) { bestR = r; bestC = cur.slice(); }
        return;
      }
      for (var c = start; c <= L - left + 1; c++) { cur.push(c); rec(c + 1, left - 1, cur); cur.pop(); }
    }
    rec(1, n, []);
    return bestC;
  }

  function init(root) {
    var cuts = [11, 23];                        // block boundaries: after the tree, after the adder
    var bar = el("div", { class: "pipebar" });
    var stagesBox = el("div", { class: "pipestages" });
    var stat = el("div", { class: "readout" });
    var verdict = el("div");
    var occ = el("div", { class: "table-scroll" });

    function render() {
      cuts.sort(function (a, b) { return a - b; });
      var r = evalCuts(cuts);
      // the level bar with clickable gaps
      var h = "";
      FF.forEach(function (lv, i) {
        h += "<span class='plv' style='background:var(" + COL[lv[0]] + ")' title='" + NAME[lv[0]] + "'></span>";
        {
          var on = cuts.indexOf(i + 1) >= 0;
          h += "<button type='button' class='pgap" + (on ? " on" : "") + "' data-c='" + (i + 1) + "' title='" + (on ? "remove" : "add") + " a register here (" + lv[1] + " bits)'></button>";
        }
      });
      for (var k = 0; k < LOOP; k++) h += "<span class='plv loop' style='background:var(" + COL.loop + ")'></span>";
      h += "<span class='pacc'>acc</span>";
      bar.innerHTML = h;
      bar.querySelectorAll(".pgap").forEach(function (b) {
        b.addEventListener("click", function () {
          var c = +b.dataset.c, i = cuts.indexOf(c);
          if (i >= 0) cuts.splice(i, 1); else cuts.push(c);
          render();
        });
      });
      var maxS = Math.max.apply(null, r.stages);
      stagesBox.innerHTML = r.stages.map(function (s, i) {
        var last = i === r.stages.length - 1;
        return "<div class='pst" + (s === maxS ? " crit" : "") + "'><span>stage " + (i + 1) + (last ? " (incl. accumulator loop)" : "") + "</span><i style='width:" + (100 * (s + OVH) / (FF.length + LOOP + OVH)) + "%'><b style='width:" + (100 * s / (s + OVH)) + "%'></b></i><em>" + s + " + " + OVH + " = " + (s + OVH) + "</em></div>";
      }).join("");
      var base = evalCuts([]);
      stat.innerHTML = "<span>clock period <b>" + r.T + "</b> gate delays</span><span>f<sub>max</sub> <b>" + (base.T / r.T).toFixed(2) + "×</b> the unpipelined MAC</span>" +
        "<span>latency <b>" + r.lat + "</b> cycles = " + (r.lat * r.T) + " gate delays</span><span>flip-flops <b>" + r.flops + "</b></span>";
      var loopLim = LOOP + OVH;
      var v;
      if (r.T <= loopLim) v = "<div class='verdict warnv'><b>Limited by the accumulator loop.</b> The add and the acc register form a feedback loop: acc(n+1) = acc(n) + p. A register inside the loop would change the function (it would interleave two separate sums), so no amount of pipelining in front of it can make the clock faster than the loop (" + loopLim + "). Faster still needs a different algorithm: a carry-save accumulator, or several accumulators added at the end.</div>";
      else if (evalCuts(best(cuts.length)).T < r.T) v = "<div class='verdict warnv'><b>Unbalanced.</b> The slowest stage sets the clock for every stage. With the same " + cuts.length + " register" + (cuts.length === 1 ? "" : "s") + ", <i>Retime</i> gets a period of " + evalCuts(best(cuts.length)).T + " instead of " + r.T + ".</div>";
      else v = "<div class='verdict ok'>Every extra register stage shortens the clock but adds a cycle of latency and " + "its width in flip-flops. Registers in the middle of the Wallace tree are expensive (up to 288 bits); after the final adder they cost 32.</div>";
      verdict.innerHTML = v;
      // occupancy chart: 4 samples flowing through the stages
      var S = r.stages.length, cyc = S + 3, t = "<table class='tt occ'><tr><th>stage \\ cycle</th>";
      for (var c = 1; c <= cyc; c++) t += "<th>" + c + "</th>";
      t += "</tr>";
      for (var s = 0; s < S; s++) {
        t += "<tr><td>" + (s + 1) + "</td>";
        for (c = 1; c <= cyc; c++) { var item = c - s; t += "<td>" + (item >= 1 && item <= 4 ? "<span class='oc o" + item + "'>x" + item + "</span>" : "") + "</td>"; }
        t += "</tr>";
      }
      occ.innerHTML = t + "</table><p class='simnote'>Four samples x1…x4 enter on consecutive cycles: each takes " + S + " cycles to get through, but a new result leaves every cycle once the pipe is full.</p>";
    }

    var nSl = UI.slider("Registers to place:", 0, 4, 1, 2, function (v) { return v; }, function () {});
    var retimeB = el("button", { type: "button", class: "btn small primary", text: "Retime (balance)", onclick: function () { cuts = best(+nSl.input.value); render(); } });
    var chips = el("div", { class: "chips" });
    [["No pipeline (PIPE = 0)", []], ["Lab's mac.sv (after the multiplier)", [23]], ["At block boundaries", [3, 11, 23]], ["Mid-tree (expensive)", [7, 15]]].forEach(function (p) {
      chips.appendChild(el("button", { type: "button", class: "chip", text: p[0], onclick: function () { cuts = p[1].slice(); render(); } }));
    });
    var legend = el("div", { class: "readout" });
    legend.innerHTML = Object.keys(COL).map(function (k) { return "<span><span class='sw' style='display:inline-block;background:var(" + COL[k] + ")'></span> " + NAME[k] + "</span>"; }).join("");
    root.appendChild(chips);
    root.appendChild(el("div", { class: "simbar" }, [el("div", { class: "controls", style: "margin:0;min-width:180px" }, [nSl]), retimeB]));
    root.appendChild(legend);
    root.appendChild(el("p", { class: "simnote", text: "Each block is one gate delay. Click a gap (the thin slots) to add or remove a pipeline register there. Input registers on a and b are not shown." }));
    root.appendChild(bar);
    root.appendChild(stagesBox);
    root.appendChild(stat);
    root.appendChild(verdict);
    root.appendChild(occ);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="pipeline"]').forEach(init);
  });
})();
