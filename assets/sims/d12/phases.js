/* D12 · Phase and component explorer. Steps through the UVM common phases on the lab's
   component tree: top-down (build, final), bottom-up (connect and the rest), and run (parallel).
   Switching line_rx to passive shows build_phase creating fewer components. */
(function () {
  "use strict";
  var el = UI.el;
  // name, class, parent, what build_phase / connect_phase / run_phase do
  var COMPS = [
    ["uvm_test_top", "RandTest", null, "creates env", "", "raises the objection, resets the DUT, starts the virtual sequence, drains, drops the objection"],
    ["env", "UartEnv", "uvm_test_top", "puts the configs into the config_db, creates host, line_rx, line_tx, sb, cov", "connects the monitors' analysis ports to sb and cov", ""],
    ["host", "HostAgent", "env", "creates mon, seqr, drv", "connects drv to seqr", ""],
    ["host.mon", "HostMonitor", "host", "gets cfg, creates two analysis ports", "", "watches the host pins and writes a HostItem per byte"],
    ["host.seqr", "uvm_sequencer", "host", "", "", "passes items from sequences to drv"],
    ["host.drv", "HostDriver", "host", "gets cfg", "", "get_next_item, drive tx_start, item_done, forever"],
    ["line_rx", "LineAgent", "env", "reads is_active, creates mon, and if active seqr and drv", "connects drv to seqr, if active", ""],
    ["line_rx.mon", "LineMonitor", "line_rx", "gets cfg, creates ap", "", "rebuilds frames from rxd"],
    ["line_rx.seqr", "uvm_sequencer", "line_rx", "", "", "passes items from sequences to drv"],
    ["line_rx.drv", "LineDriver", "line_rx", "gets cfg", "", "drives frames on rxd"],
    ["line_tx", "LineAgent", "env", "reads is_active = passive, creates only mon", "nothing to connect: passive", ""],
    ["line_tx.mon", "LineMonitor", "line_tx", "gets cfg, creates ap", "", "rebuilds frames from txd"],
    ["sb", "Scoreboard", "env", "creates four analysis FIFOs", "", "compares expected with actual, both directions"],
    ["cov", "Coverage", "env", "creates a FIFO", "", "(nothing: its write() is called by the monitor)"]
  ];
  var PH = [
    ["build", "down", "Top-down: a parent must run first, because it creates its children, and it can set their configuration before they exist."],
    ["connect", "up", "Bottom-up: every component exists now, so ports can be joined. A child finishes its own wiring before its parent uses it."],
    ["end_of_elaboration", "up", "Bottom-up. The tree is complete and connected: a good place to print the topology or adjust verbosity."],
    ["start_of_simulation", "up", "Bottom-up, still at time 0: print banners, set initial values."],
    ["run", "par", "The only phase that takes simulated time. All run_phase tasks start together and run in parallel, until every objection has been dropped."],
    ["extract", "up", "Bottom-up. Simulation time has stopped: collect results. In the lab, cov turns the frames it kept into bin counts."],
    ["check", "up", "Bottom-up: decide pass or fail. In the lab, sb reports items left in its FIFOs."],
    ["report", "up", "Bottom-up: print the results."],
    ["final", "down", "Top-down: last actions, such as closing files. In the lab, the test fails here if there were errors."]
  ];
  var EXTRA = { "end_of_elaboration|uvm_test_top": "prints the topology (make topology)", "extract|cov": "turns the frames it kept into bin counts", "check|sb": "reports anything left in its FIFOs", "report|sb": "prints matched and error counts", "report|cov": "prints coverage", "report|uvm_test_top": "prints PASS or FAIL", "final|uvm_test_top": "fails the test if sb has errors" };

  function init(root) {
    var active = true, ph = 0, k = 0, timer = null;
    function alive() { return COMPS.filter(function (c) { return active || (c[0] !== "line_rx.seqr" && c[0] !== "line_rx.drv"); }); }
    function order(dir) {
      var cs = alive(), out = [];
      (function walk(name) {
        if (dir !== "up") out.push(name);
        cs.forEach(function (c) { if (c[2] === name) walk(c[0]); });
        if (dir === "up") out.push(name);
      })("uvm_test_top");
      return out;
    }
    function full(n) { return n === "uvm_test_top" ? n : "uvm_test_top." + (n === "env" ? "env" : "env." + n); }
    function what(p, n) {
      var c = COMPS.filter(function (x) { return x[0] === n; })[0];
      if (n === "line_rx" && !active) { if (p === "build") return "reads is_active = passive, creates only mon"; if (p === "connect") return "nothing to connect: passive"; }
      var t = p === "build" ? c[3] : p === "connect" ? c[4] : p === "run" ? c[5] : EXTRA[p + "|" + n];
      if (n === "uvm_test_top" && p === "run" && !active) t = "raises the objection, resets, transmits from the host; no frames can be sent on rxd";
      return t || "(inherited, does nothing)";
    }
    var tabs = el("div", { class: "simbar" }), bar = el("div", { class: "simbar" });
    var tree = el("div", { style: "font:0.85rem var(--mono);overflow-x:auto;padding:.4rem 0" });
    var info = el("div", { class: "readout" }), log = el("pre", { class: "mini", style: "max-height:11rem;overflow:auto" }), note = el("p", { class: "simnote" });
    var pbtn = PH.map(function (p, i) {
      var b = el("button", { type: "button", class: "btn small", text: p[0], onclick: function () { stop(); ph = i; k = 0; render(); } });
      tabs.appendChild(b); return b;
    });
    function stop() { clearInterval(timer); timer = null; play.textContent = "▶ Play"; }
    function len() { return PH[ph][1] === "par" ? 1 : order(PH[ph][1]).length; }
    function step() {
      if (k < len()) k++;
      else if (ph < PH.length - 1) { ph++; k = 1; }
      else stop();
      render();
    }
    var play = el("button", { type: "button", class: "btn small", text: "▶ Play", onclick: function () {
      if (timer) { stop(); return; }
      if (ph === PH.length - 1 && k >= len()) { ph = 0; k = 0; }
      play.textContent = "❚❚ Pause"; timer = setInterval(step, 450);
    } });
    bar.appendChild(el("button", { type: "button", class: "btn small", text: "Step", onclick: function () { stop(); step(); } }));
    bar.appendChild(play);
    bar.appendChild(el("button", { type: "button", class: "btn small", text: "Restart", onclick: function () { stop(); ph = 0; k = 0; render(); } }));
    bar.appendChild(UI.seg([[1, "line_rx active"], [0, "line_rx passive"]], 1, function (v) { stop(); active = !!v; ph = 0; k = 0; render(); }));
    [tabs, bar, tree, info, log, note].forEach(function (x) { root.appendChild(x); });

    function render() {
      var p = PH[ph], ord = order(p[1] === "par" ? "down" : p[1]), all = p[1] === "par";
      var done = all ? (k ? ord.slice() : []) : ord.slice(0, k), cur = all ? null : ord[k - 1];
      // during build, a component exists only after its parent's build_phase has run
      function exists(c) { return ph > 0 || c[2] === null || done.indexOf(c[2]) >= 0; }
      pbtn.forEach(function (b, i) {
        b.setAttribute("aria-pressed", String(i === ph));
        b.style.cssText = i === ph ? "background:var(--digital);color:#fff" : i < ph ? "opacity:.6" : "";
      });
      tree.innerHTML = "";
      alive().forEach(function (c) {
        var depth = c[2] === null ? 0 : c[0] === "env" ? 1 : c[2] === "env" ? 2 : 3;
        var isCur = c[0] === cur || (all && k), isDone = done.indexOf(c[0]) >= 0;
        var st = "display:flex;gap:.8rem;white-space:nowrap;padding:.12rem .5rem;border-radius:6px;margin-left:" + depth * 1.4 + "rem;";
        st += isCur ? "background:var(--digital);color:#fff;" : isDone ? "background:color-mix(in srgb, var(--digital) 14%, transparent);" : "";
        if (!exists(c)) st += "opacity:.28;";
        var num = !all && isDone ? ord.indexOf(c[0]) + 1 + ". " : "";
        tree.appendChild(el("div", { style: st }, [el("b", { text: num + c[0].split(".").pop() }), el("span", { text: exists(c) ? c[1] : "(not created yet)", style: "opacity:.75" })]));
      });
      info.innerHTML = "<span>phase <b>" + p[0] + "_phase</b></span><span>order <b>" + (all ? "all in parallel" : p[1] === "down" ? "top-down" : "bottom-up") + "</b></span><span>time passes <b>" + (all ? "yes" : "no") + "</b></span><span>components <b>" + alive().length + "</b></span>";
      log.textContent = done.length ? done.map(function (n) { return full(n) + "." + p[0] + "_phase: " + what(p[0], n); }).join("\n") : "press Step or Play";
      log.scrollTop = all ? 0 : log.scrollHeight;
      note.textContent = p[2] + (active ? "" : " Passive: line_rx has no driver and no sequencer. That is what happens when the block is inside a chip, where another block drives rxd: the monitor and the scoreboard still work, and the test's line sequence must be left out.");
    }
    render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="phases"]').forEach(init); });
})();
