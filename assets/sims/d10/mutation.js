/* D10 · Mutation testing: the results of the lab's scripts/mutate.py (make mutate), run on
   rtl/sync_fifo.sv with the lab's six tests. Each mutant is the clean DUT with one change.
   Choose which tests make up the suite and see which mutants survive it, and why. */
(function () {
  "use strict";
  var el = UI.el;
  var TESTS = ["basic dir", "basic rand", "lay. directed", "lay. random", "lay. biased", "random N=40"];
  var M = [
    [1, 37, "&& -> ||", "assign do_push = push && !full;", "assign do_push = push || !full;", "KKKKKK"],
    [2, 37, "drop !", "assign do_push = push && !full;", "assign do_push = push && full;", "KKKKKK"],
    [3, 37, "drop a condition", "assign do_push = push && !full;", "assign do_push = push;", "KKKKK."],
    [4, 38, "&& -> ||", "assign do_pop  = pop  && !empty;", "assign do_pop  = pop  || !empty;", "KKKKKK"],
    [5, 38, "drop !", "assign do_pop  = pop  && !empty;", "assign do_pop  = pop  && empty;", "KKKKKK"],
    [6, 38, "drop a condition", "assign do_pop  = pop  && !empty;", "assign do_pop  = pop ;", "KKKKK."],
    [7, 40, "posedge -> negedge", "always_ff @(posedge clk or negedge rst_n)", "always_ff @(negedge clk or negedge rst_n)", "KK...."],
    [8, 41, "drop !", "if (!rst_n) begin", "if (rst_n) begin", "KKKKKK"],
    [9, 42, "'0 -> '1", "wptr <= '0;", "wptr <= '1;", "KKKKKK"],
    [10, 42, "wptr <-> rptr", "wptr <= '0;", "rptr <= '0;", "KKKKKK"],
    [11, 43, "'0 -> '1", "rptr <= '0;", "rptr <= '1;", "KKKKKK"],
    [12, 43, "wptr <-> rptr", "rptr <= '0;", "wptr <= '0;", "KKKKKK"],
    [13, 45, "+1 -> +0", "if (do_push) wptr <= wptr + 1'b1;", "if (do_push) wptr <= wptr + 1'b0;", "KKKKKK"],
    [14, 45, "wptr <-> rptr", "if (do_push) wptr <= wptr + 1'b1;", "if (do_push) rptr <= wptr + 1'b1;", "KKKKKK"],
    [15, 45, "wptr <-> rptr", "if (do_push) wptr <= wptr + 1'b1;", "if (do_push) wptr <= rptr + 1'b1;", "KKKKKK"],
    [16, 45, "push <-> pop", "if (do_push) wptr <= wptr + 1'b1;", "if (do_pop) wptr <= wptr + 1'b1;", "KKKKKK"],
    [17, 46, "+1 -> +0", "if (do_pop)  rptr <= rptr + 1'b1;", "if (do_pop)  rptr <= rptr + 1'b0;", "KKKKKK"],
    [18, 46, "wptr <-> rptr", "if (do_pop)  rptr <= rptr + 1'b1;", "if (do_pop)  wptr <= rptr + 1'b1;", "KKKKKK"],
    [19, 46, "wptr <-> rptr", "if (do_pop)  rptr <= rptr + 1'b1;", "if (do_pop)  rptr <= wptr + 1'b1;", "KKKKKK"],
    [20, 46, "push <-> pop", "if (do_pop)  rptr <= rptr + 1'b1;", "if (do_push)  rptr <= rptr + 1'b1;", "KKKKKK"],
    [21, 49, "posedge -> negedge", "always_ff @(posedge clk)", "always_ff @(negedge clk)", "KKKKKK"],
    [22, 50, "wptr <-> rptr", "if (do_push) mem[wptr[AW-1:0]] <= wdata;", "if (do_push) mem[rptr[AW-1:0]] <= wdata;", "KKKKKK"],
    [23, 50, "push <-> pop", "if (do_push) mem[wptr[AW-1:0]] <= wdata;", "if (do_pop) mem[wptr[AW-1:0]] <= wdata;", "KKKKKK"],
    [24, 50, "narrow an index", "if (do_push) mem[wptr[AW-1:0]] <= wdata;", "if (do_push) mem[wptr[AW-2:0]] <= wdata;", "KKKKKK"],
    [25, 52, "wptr <-> rptr", "assign rdata = mem[rptr[AW-1:0]];", "assign rdata = mem[wptr[AW-1:0]];", "KKKKKK"],
    [26, 52, "narrow an index", "assign rdata = mem[rptr[AW-1:0]];", "assign rdata = mem[rptr[AW-2:0]];", "KKKKKK"],
    [27, 53, "== -> !=", "assign empty = wptr == rptr;", "assign empty = wptr != rptr;", "KKKKKK"],
    [28, 53, "wptr <-> rptr", "assign empty = wptr == rptr;", "assign empty = rptr == rptr;", "KKKKKK"],
    [29, 53, "wptr <-> rptr", "assign empty = wptr == rptr;", "assign empty = wptr == wptr;", "KKKKKK"],
    [30, 54, "- -> +", "assign count = wptr - rptr;", "assign count = wptr + rptr;", "KKKKKK"],
    [31, 54, "wptr <-> rptr", "assign count = wptr - rptr;", "assign count = rptr - rptr;", "KKKKKK"],
    [32, 54, "wptr <-> rptr", "assign count = wptr - rptr;", "assign count = wptr - wptr;", "KKKKKK"],
    [33, 55, "== -> !=", "assign full  = (wptr ^ rptr) == {1'b1, {AW{1'b0}}};", "assign full  = (wptr ^ rptr) != {1'b1, {AW{1'b0}}};", "KKKKKK"],
    [34, 55, "^ -> |", "assign full  = (wptr ^ rptr) == {1'b1, {AW{1'b0}}};", "assign full  = (wptr | rptr) == {1'b1, {AW{1'b0}}};", "KKKKK."],
    [35, 55, "1'b1 -> 1'b0 in a constant", "assign full  = (wptr ^ rptr) == {1'b1, {AW{1'b0}}};", "assign full  = (wptr ^ rptr) == {1'b0, {AW{1'b0}}};", "KKKKKK"],
    [36, 55, "wptr <-> rptr", "assign full  = (wptr ^ rptr) == {1'b1, {AW{1'b0}}};", "assign full  = (rptr ^ rptr) == {1'b1, {AW{1'b0}}};", "KKKKKK"],
    [37, 55, "wptr <-> rptr", "assign full  = (wptr ^ rptr) == {1'b1, {AW{1'b0}}};", "assign full  = (wptr ^ wptr) == {1'b1, {AW{1'b0}}};", "KKKKKK"],
    [38, 55, "^ -> -", "assign full  = (wptr ^ rptr) == {1'b1, {AW{1'b0}}};", "assign full  = (wptr - rptr) == {1'b1, {AW{1'b0}}};", "......"],
    [39, 55, "== -> >=", "assign full  = (wptr ^ rptr) == {1'b1, {AW{1'b0}}};", "assign full  = (wptr ^ rptr) >= {1'b1, {AW{1'b0}}};", "KKKKKK"]
  ];

  // what each surviving mutant teaches
  var WHY = {
    3: "Push while full is no longer blocked. The 40-cycle test fills the FIFO three times but never pushes into a full one: its coverage report says F3 push while full: 0 cycles, MISSED. A mutant that survives where coverage says MISSED is the same hole seen from two sides.",
    6: "Pop while empty is no longer blocked. The FIFO starts empty, so you might expect any test to catch this, but in seed 1's first 40 cycles every pop on an empty FIFO comes with a push: coverage F4 pop while empty: 0 cycles, MISSED.",
    7: "The pointers now update on the falling clock edge. The layered driver changes the inputs with non-blocking assignments at the falling edge, so the flops still see last cycle's push and pop, and every rising edge shows the right state: the layered tests are blind to it. tb_basic catches it only because it changes the inputs with blocking assignments at that same edge, a race that happens to expose the mutant. A clock-edge mistake is really found by review and by lint and STA, not by a functional test.",
    34: "full = (wptr | rptr) == 1000 is right whenever one pointer is 8 and the other 0, and wrong in exactly one state: both pointers equal to 8, an empty FIFO after each pointer has moved 8 (or 24, 40, …) times. The long tests pass through that state; 40 cycles do not.",
    38: "full = (wptr − rptr) == 1000 instead of (wptr ^ rptr) == 1000. Both are true exactly when the FIFO holds 8 entries, because the difference of the pointers is the count. No test can ever kill this mutant: it is equivalent. Mark it and move on, or rewrite the line (full = count == 8) so the question does not come up."
  };

  function init(root) {
    var on = [false, false, true, true, false, false];                // start: the layered directed and random tests
    var bar = el("div", { class: "simbar" }), score = el("div", { class: "readout" });
    var wrap = el("div", { class: "ttwrap", style: "max-height:420px" }), detail = el("div", { class: "panel", style: "margin-top:.6rem" });
    var picked = 7;
    TESTS.forEach(function (t, k) {
      var cb = el("input", { type: "checkbox" }); cb.checked = on[k];
      cb.addEventListener("change", function () { on[k] = cb.checked; render(); });
      bar.appendChild(el("label", { style: "margin-right:.9rem;white-space:nowrap" }, [cb, " " + t]));
    });
    var presets = el("div", { class: "simbar" });
    [["only random N=40", [0, 0, 0, 0, 0, 1]], ["layered tests", [0, 0, 1, 1, 1, 0]], ["all six", [1, 1, 1, 1, 1, 1]]].forEach(function (p) {
      var b = el("button", { type: "button", class: "btn small", text: p[0] });
      b.addEventListener("click", function () {
        on = p[1].map(Boolean);
        bar.querySelectorAll("input").forEach(function (cb, k) { cb.checked = on[k]; });
        render();
      });
      presets.appendChild(b);
    });
    root.appendChild(el("p", { class: "muted", text: "Tests in the suite:" })); root.appendChild(bar); root.appendChild(presets);
    root.appendChild(score); root.appendChild(wrap); root.appendChild(detail);

    function killedBy(m) { var r = []; for (var k = 0; k < TESTS.length; k++) if (on[k] && m[5][k] === "K") r.push(k); return r; }
    function render() {
      var n = M.length, killed = 0, nOn = on.filter(Boolean).length;
      var h = "<table class='tt'><tr><th>#</th><th>line</th><th>mutation</th>" + TESTS.map(function (t, k) {
        return "<th style='opacity:" + (on[k] ? 1 : 0.35) + "'>" + t + "</th>"; }).join("") + "<th>suite</th></tr>";
      M.forEach(function (m) {
        var kb = killedBy(m), dead = kb.length > 0; if (dead) killed++;
        h += "<tr data-id='" + m[0] + "' style='cursor:pointer' class='" + (m[0] === picked ? "cur" : dead ? "" : "diff") + "'><td>" + m[0] + "</td><td>" + m[1] + "</td><td style='text-align:left'>" + m[2] + "</td>" +
          TESTS.map(function (_, k) { return "<td style='opacity:" + (on[k] ? 1 : 0.3) + "'>" + (m[5][k] === "K" ? "K" : "·") + "</td>"; }).join("") +
          "<td>" + (nOn ? (dead ? "killed" : "<b>survived</b>") : "–") + "</td></tr>";
      });
      wrap.innerHTML = h + "</table>";
      wrap.querySelectorAll("tr[data-id]").forEach(function (tr) { tr.addEventListener("click", function () { picked = +tr.getAttribute("data-id"); render(); }); });
      var pct = nOn ? 100 * killed / n : 0;
      score.innerHTML = "<span>mutants <b>" + n + "</b></span><span>killed <b>" + killed + "</b></span><span>survived <b>" + (n - killed) + "</b></span>" +
        "<span>mutation score <b style='color:var(" + (pct >= 95 ? "--ok" : "--warn") + ")'>" + pct.toFixed(1) + " %</b></span>" +
        "<span>CI gate (95 %): <b>" + (pct >= 95 ? "pass" : "FAIL") + "</b></span>";
      var m = M.filter(function (x) { return x[0] === picked; })[0], kb = killedBy(m);
      detail.innerHTML = "<h4 style='margin-top:0'>Mutant " + m[0] + ": " + m[2] + " on line " + m[1] + "</h4>" +
        "<pre class='mini'>- " + m[3].replace(/</g, "&lt;") + "\n+ " + m[4].replace(/</g, "&lt;") + "</pre>" +
        "<p>" + (!nOn ? "No tests chosen." : kb.length ? "Killed by: " + kb.map(function (k) { return TESTS[k]; }).join(", ") + "." : "<b>Survives this suite.</b>") + "</p>" +
        (WHY[m[0]] ? "<p>" + WHY[m[0]] + "</p>" : "<p class='muted'>Rows shaded red survive the chosen suite; click one, or the mutants 3, 6, 7, 34 and 38, for an explanation.</p>");
    }
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="mutation"]').forEach(init);
  });
})();
