/* D12 · Factory overrides and config_db lookups: what each component of the lab ends up with.
   Rules implemented are SystemVerilog UVM's:
   - factory: an instance override beats a type override for the paths it matches
   - config_db, sets made in build_phase: the set made from the higher component wins; among sets
     from the same level, the last one wins. A more specific path does NOT win in SystemVerilog.
   pyuvm differs: the most specific matching path wins (shown when "pyuvm" is selected). */
(function () {
  "use strict";
  var el = UI.el;
  var PATHS = ["env.host.mon", "env.host.drv", "env.line_rx.mon", "env.line_rx.drv", "env.line_tx.mon"];
  var TYPE = { "env.host.mon": "HostMonitor", "env.host.drv": "HostDriver", "env.line_rx.mon": "LineMonitor", "env.line_rx.drv": "LineDriver", "env.line_tx.mon": "LineMonitor" };
  // a tiny glob with * only
  function match(g, p) { return new RegExp("^" + g.split("*").map(function (s) { return s.replace(/\./g, "\\."); }).join(".*") + "$").test(p); }
  var OVR = [
    { id: "o1", sv: "LineMonitor::type_id::set_type_override(NoisyMonitor::get_type());", kind: "type", from: "LineMonitor", to: "NoisyMonitor" },
    { id: "o2", sv: "set_inst_override_by_type(\"env.line_tx.*\", LineMonitor::get_type(), StrictMonitor::get_type());", kind: "inst", from: "LineMonitor", to: "StrictMonitor", glob: "env.line_tx.*" },
    { id: "o3", sv: "LineDriver::type_id::set_type_override(SlowDriver::get_type());", kind: "type", from: "LineDriver", to: "SlowDriver" }
  ];
  var CFG = [
    { id: "c1", who: "env", level: 2, glob: "env.*", v: 32, sv: "in env:  set(this, \"*\", \"bit_clks\", 32);" },
    { id: "c2", who: "env", level: 2, glob: "env.line_rx.*", v: 16, sv: "in env:  set(this, \"line_rx.*\", \"bit_clks\", 16);" },
    { id: "c3", who: "test", level: 1, glob: "*", v: 8, sv: "in test: set(this, \"*\", \"bit_clks\", 8);" },
    { id: "c4", who: "test", level: 1, glob: "env.line_tx.mon", v: 64, sv: "in test: set(this, \"env.line_tx.mon\", \"bit_clks\", 64);" }
  ];
  function init(root) {
    var on = { o1: 0, o2: 0, o3: 0, c1: 1, c2: 1, c3: 0, c4: 0 }, created = "create", lib = "sv";
    function check(list, title) {
      var box = el("div", { style: "flex:1 1 20rem;min-width:0" }, [el("b", { text: title })]);
      list.forEach(function (o) {
        var c = el("input", { type: "checkbox" }); c.checked = !!on[o.id];
        c.addEventListener("change", function () { on[o.id] = c.checked ? 1 : 0; render(); });
        box.appendChild(el("label", { style: "display:flex;gap:.5rem;align-items:flex-start;margin:.35rem 0" }, [c, el("code", { text: o.sv, style: "font-size:.76rem;overflow-wrap:anywhere" })]));
      });
      return box;
    }
    var bar = el("div", { class: "simbar" });
    bar.appendChild(UI.seg([["create", "made with type_id::create()"], ["new", "made with new()"]], created, function (v) { created = v; render(); }));
    bar.appendChild(UI.seg([["sv", "SystemVerilog config_db"], ["py", "pyuvm ConfigDB"]], lib, function (v) { lib = v; render(); }));
    root.appendChild(bar);
    root.appendChild(el("div", { style: "display:flex;flex-wrap:wrap;gap:1rem;margin:.6rem 0" }, [check(OVR, "Factory overrides, in the test"), check(CFG, "config_db sets, in build_phase")]));
    var tw = el("div", { class: "ttwrap" }), note = el("p", { class: "simnote" });
    root.appendChild(tw); root.appendChild(note);
    function cls(p) {
      var t = TYPE[p], why = "no override";
      if (created === "new") return [t, "new() bypasses the factory"];
      var act = OVR.filter(function (o) { return on[o.id] && o.from === t; });
      act.filter(function (o) { return o.kind === "type"; }).forEach(function (o) { t = o.to; why = "type override"; });
      act.filter(function (o) { return o.kind === "inst" && match(o.glob, p); }).forEach(function (o) { t = o.to; why = "instance override"; });
      return [t, why];
    }
    function cfg(p) {
      // order of the calls: the test's build_phase runs before env's, so c3, c4 then c1, c2
      var seq = [CFG[2], CFG[3], CFG[0], CFG[1]].filter(function (c) { return on[c.id] && match(c.glob, p); });
      if (!seq.length) return ["not found", "get() returns 0: use the default or stop with uvm_fatal"];
      var best = seq[0];
      seq.forEach(function (c) {
        if (lib === "sv") { if (c.level <= best.level) best = c; }
        else if (c !== best && match(best.glob, c.glob)) best = c;
      });
      return [best.v, (seq.length > 1 ? seq.length + " sets match; " : "") + (seq.length > 1 ? (lib === "sv" ? (seq.some(function (c) { return c.level !== best.level; }) ? "the set from the higher component (" + best.who + ") wins" : "the last one wins") : "the most specific path wins") : "from " + best.who)];
    }
    function render() {
      var h = "<table class='tt'><tr><th style='text-align:left'>component</th><th>class asked for</th><th>class created</th><th>why</th><th>bit_clks</th><th>why</th></tr>";
      PATHS.forEach(function (p) {
        var c = cls(p), g = cfg(p), changed = c[0] !== TYPE[p];
        h += "<tr><td style='text-align:left'>" + p + "</td><td>" + TYPE[p] + "</td><td class='" + (changed ? "chg" : "") + "'>" + c[0] + "</td><td>" + c[1] + "</td><td" + (g[0] === "not found" ? " style='color:#d64545;font-weight:700'" : "") + ">" + g[0] + "</td><td>" + g[1] + "</td></tr>";
      });
      tw.innerHTML = h + "</table>";
      var m = [];
      if (created === "new") m.push("Components made with new() ignore every override, silently. This is the usual reason why an override \"does nothing\".");
      else if (on.o2 && on.o1) m.push("The instance override wins for line_tx.mon; the type override covers every other LineMonitor.");
      if (lib === "sv" && on.c3 && (on.c1 || on.c2)) m.push("The test's set beats env's, even though env's path is more specific and ran later: in build_phase, the higher component wins. That lets a test change an environment without editing it.");
      else if (lib === "sv" && on.c1 && on.c2) m.push("For line_rx, both of env's sets match and the last call wins. Swap the two calls and line_rx gets 32.");
      if (lib === "py") m.push("pyuvm searches from the most specific path to the least, whoever made the set. The level of the component counts only when two sets use the same path.");
      if (!on.c1 && !on.c3) m.push("Some component now finds nothing. A get() that fails silently leaves a null handle and a crash later, so check its return value.");
      note.textContent = m.join(" ") || "Tick overrides and sets to see what each component is built as and what it reads.";
    }
    render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="factory"]').forEach(init); });
})();
