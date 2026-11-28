/* A01 · Superposition, Thevenin and Norton on the lab's DC network.
   Each view redraws the circuit as you would on paper (sources turned off, load removed,
   or the whole network replaced by its equivalent) and gives the numbers. The plot shows
   V_L against RL for the full circuit (dots, nodal analysis) and for the Thevenin
   equivalent (line): they are the same curve. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, C = Ckt;
  var R1 = 2000, R2 = 3000;

  function nodal(v1, i1, r3, rl) {
    var g11 = 1 / R1 + 1 / R2 + 1 / r3, g12 = -1 / r3, g22 = 1 / r3 + 1 / rl, b1 = v1 / R1 + i1;
    var det = g11 * g22 - g12 * g12;
    return { va: b1 * g22 / det, vo: -g12 * b1 / det };
  }

  function init(root) {
    var s = { mode: "full", v1: 10, i1: 1e-3, r3: 1000, rl: 2200 };
    var sch = el("div", { class: "cktpanel" });
    var cv = el("canvas", { class: "plotcanvas", style: "height:250px" });
    var eq = el("div", { class: "eqbox" });

    function network(v1On, i1On, withLoad, rlLabel) {
      var b = "";
      b += v1On ? C.vsrc(40, 60, 180) + C.text(62, 126, "V1 " + P.si(s.v1, "V"), "t", "start")
        : C.wire([[40, 60], [40, 180]], "short") + C.text(52, 126, "V1 → short", "t", "start");
      b += C.wire([[40, 60], [60, 60]]) + C.res(60, 60, 150, 60, "R1 2 kΩ") + C.wire([[150, 60], [290, 60]]) + C.node(190, 60);
      b += C.res(190, 60, 190, 180, "R2 3 kΩ", "", 1);
      b += i1On ? C.isrc(270, 60, 180) + C.node(270, 60) + C.text(292, 126, "I1", "t", "start") + C.text(292, 142, P.si(s.i1, "A"), "t", "start")
        : '<g class="off">' + C.isrc(270, 60, 180) + "</g>" + C.text(292, 126, "I1 → open", "t", "start");
      b += C.res(290, 60, 390, 60, "R3 " + P.si(s.r3, "Ω")) + C.wire([[390, 60], [420, 60]]);
      b += C.wire([[40, 180], [420, 180]]) + C.gnd(230, 182);
      if (withLoad) b += C.wire([[420, 60], [460, 60]]) + C.res(460, 60, 460, 180, "RL", "hot", -1) + C.wire([[420, 180], [460, 180]]);
      else b += '<circle class="el" cx="420" cy="60" r="4"/><circle class="el" cx="420" cy="180" r="4"/>' + (rlLabel || "");
      return b;
    }

    function render() {
      var full = nodal(s.v1, s.i1, s.r3, s.rl);
      var onlyV = nodal(s.v1, 0, s.r3, s.rl), onlyI = nodal(0, s.i1, s.r3, s.rl);
      var r12 = R1 * R2 / (R1 + R2), rth = s.r3 + r12;
      var vth = s.v1 * R2 / (R1 + R2) + s.i1 * r12, isc = vth / rth;
      var b = "", title = "";
      switch (s.mode) {
        case "full": title = "Full circuit"; b = network(true, true, true); b += C.text(420, 44, "V_L = " + P.si(full.vo, "V"), "nv"); break;
        case "v1": title = "V1 alone: current source opened"; b = network(true, false, true); b += C.text(420, 44, "V_L' = " + P.si(onlyV.vo, "V"), "nv"); break;
        case "i1": title = "I1 alone: voltage source shorted"; b = network(false, true, true); b += C.text(420, 44, "V_L'' = " + P.si(onlyI.vo, "V"), "nv"); break;
        case "rth":
          title = "Rth: sources off, load removed, look in";
          b = network(false, false, false, C.arrow(445, 120, "l", "", "") + C.text(452, 116, "R_th", "nv", "start") + C.text(452, 132, P.si(rth, "Ω"), "nv", "start"));
          break;
        case "voc":
          title = "Vth: load removed, open-circuit voltage";
          b = network(true, true, false, C.text(432, 116, "V_oc", "nv", "start") + C.text(432, 132, P.si(vth, "V"), "nv", "start"));
          break;
        case "thev":
          title = "Thevenin equivalent";
          b = C.vsrc(120, 60, 180) + C.text(98, 116, "V_th", "t", "end") + C.text(98, 132, P.si(vth, "V"), "t", "end");
          b += C.wire([[120, 60], [170, 60]]) + C.res(170, 60, 290, 60, "R_th " + P.si(rth, "Ω")) + C.wire([[290, 60], [380, 60]]);
          b += C.res(380, 60, 380, 180, "RL", "hot", -1) + C.wire([[120, 180], [380, 180]]) + C.gnd(250, 182);
          b += C.text(380, 44, "V_L = " + P.si(vth * s.rl / (rth + s.rl), "V"), "nv");
          b += '<rect class="box" x="60" y="30" width="250" height="168" rx="8"/>';
          break;
        case "nort":
          title = "Norton equivalent";
          b = C.isrc(120, 60, 180) + C.text(98, 116, "I_N", "t", "end") + C.text(98, 132, P.si(isc, "A"), "t", "end");
          b += C.wire([[120, 60], [380, 60]]) + C.res(240, 60, 240, 180, "R_N " + P.si(rth, "Ω"), "", 1) + C.node(240, 60) + C.node(240, 180);
          b += C.res(380, 60, 380, 180, "RL", "hot", -1) + C.wire([[120, 180], [380, 180]]) + C.gnd(310, 182);
          b += C.text(380, 44, "V_L = " + P.si(isc * rth * s.rl / (rth + s.rl), "V"), "nv");
          b += '<rect class="box" x="60" y="30" width="250" height="168" rx="8"/>';
          break;
      }
      sch.innerHTML = C.svg(500, 215, C.text(250, 16, title, "ttl") + b);

      var vl = full.vo;
      function v(x) { return P.si(x, "V"); }
      eq.innerHTML =
        "<h5>Superposition (each source alone, then add)</h5>" +
        "V1 alone: V<sub>L</sub>' = " + v(onlyV.vo) + "<br>I1 alone: V<sub>L</sub>'' = " + v(onlyI.vo) + "<br>" +
        "sum = " + v(onlyV.vo + onlyI.vo) + " &nbsp;full circuit = <b>" + v(vl) + "</b> " + (Math.abs(onlyV.vo + onlyI.vo - vl) < 1e-9 ? '<span class="ok">✓</span>' : "") +
        "<h5 style='margin-top:.5rem'>Thevenin / Norton (seen by RL)</h5>" +
        "V<sub>th</sub> = V1·R2/(R1+R2) + I1·(R1‖R2) = " + v(s.v1 * R2 / (R1 + R2)) + " + " + v(s.i1 * r12) + " = <b>" + v(vth) + "</b><br>" +
        "R<sub>th</sub> = R3 + R1‖R2 = " + P.si(s.r3, "Ω") + " + " + P.si(r12, "Ω") + " = <b>" + P.si(rth, "Ω") + "</b><br>" +
        "I<sub>N</sub> = V<sub>th</sub>/R<sub>th</sub> = <b>" + P.si(isc, "A") + "</b><br>" +
        "V<sub>L</sub> = V<sub>th</sub>·RL/(R<sub>th</sub>+RL) = <b>" + v(vth * s.rl / (rth + s.rl)) + "</b> (nodal analysis: " + v(vl) + ")<br>" +
        "P<sub>L</sub> = " + P.si(vl * vl / s.rl, "W") + ", maximum " + P.si(vth * vth / (4 * rth), "W") + " at RL = R<sub>th</sub>";

      // plot: V_L vs RL
      var g = P.setup(cv), c = g.c, L = 66, f = P.frame(c, { x: L, y: 16, w: g.W - L - 16, h: g.H - 60 }, { xr: [100, 1e5], yr: [0, vth * 1.1], xlog: true, xlabel: "RL (Ω)", ylabel: "V across RL (V)" });
      var rls = P.logspace(100, 1e5, 200);
      P.trace(c, f, rls, rls.map(function (r) { return vth * r / (rth + r); }), P.css("--analog"), 2.5);
      P.logspace(100, 1e5, 16).forEach(function (r) { P.dot(c, f, r, nodal(s.v1, s.i1, s.r3, r).vo, P.css("--digital"), 3.5); });
      P.hline(c, f, vth, P.css("--warn")); P.vline(c, f, rth, P.css("--warn"));
      P.dot(c, f, s.rl, vl, P.css("--ink"), 5);
      P.label(c, f.r.x + f.r.w - 8, f.r.y + f.r.h - 26, "— Thevenin: Vth·RL/(Rth+RL)", P.css("--analog"), "right");
      P.label(c, f.r.x + f.r.w - 8, f.r.y + f.r.h - 10, "● full circuit, nodal analysis", P.css("--digital"), "right");
      P.label(c, f.X(rth) + 4, f.Y(vth * 0.08), "RL = Rth: V = Vth/2", P.css("--warn"));
    }

    var modes = UI.seg([["full", "Full circuit"], ["v1", "V1 only"], ["i1", "I1 only"], ["voc", "Find Vth"], ["rth", "Find Rth"], ["thev", "Thevenin"], ["nort", "Norton"]], "full", function (m) { s.mode = m; render(); });
    root.appendChild(el("div", { class: "simbar" }, [modes]));
    root.appendChild(el("div", { class: "cktrow", style: "grid-template-columns:minmax(0,500px) minmax(0,1fr)" }, [sch, eq]));
    root.appendChild(cv);
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("V1", 0, 20, 0.5, s.v1, function (x) { return x.toFixed(1) + " V"; }, function (x) { s.v1 = x; render(); }),
      UI.slider("I1", -5, 5, 0.1, s.i1 * 1e3, function (x) { return x.toFixed(1) + " mA"; }, function (x) { s.i1 = x / 1e3; render(); }),
      P.logSlider("R3", 100, 1e4, s.r3, function (x) { return P.si(x, "Ω"); }, function (x) { s.r3 = x; render(); }),
      P.logSlider("RL", 100, 1e5, s.rl, function (x) { return P.si(x, "Ω"); }, function (x) { s.rl = x; render(); })
    ]));
    window.addEventListener("resize", render);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="thevenin"]').forEach(init);
  });
})();
