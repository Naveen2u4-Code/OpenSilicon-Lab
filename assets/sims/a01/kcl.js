/* A01 · KCL and KVL on the lab's DC network.
   V1 --R1-- a --R3-- out --RL-- gnd,  R2 from a to gnd,  I1 injected into a.
   Two unknown node voltages (va, vout) are solved from the 2x2 nodal matrix G·v = i,
   then every KCL sum and KVL loop is checked with the actual numbers. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, C = Ckt;

  function solve(s) {
    var g11 = 1 / s.r1 + 1 / s.r2 + 1 / s.r3, g12 = -1 / s.r3, g22 = 1 / s.r3 + 1 / s.rl;
    var i1 = s.v1 / s.r1 + s.i1, i2 = 0;
    var det = g11 * g22 - g12 * g12;
    var va = (i1 * g22 - g12 * i2) / det, vo = (g11 * i2 - g12 * i1) / det;
    return {
      g11: g11, g12: g12, g22: g22, i1: i1, va: va, vo: vo,
      iR1: (s.v1 - va) / s.r1, iR2: va / s.r2, iR3: (va - vo) / s.r3, iRL: vo / s.rl
    };
  }

  function init(root) {
    var s = { v1: 10, i1: 1e-3, r1: 2000, r2: 3000, r3: 1000, rl: 2200 };
    var sch = el("div", { class: "cktpanel" });
    var eq = el("div", { class: "eqbox" });

    function cur(x, y, dir, val, name, side) {
      var flip = { r: "l", l: "r", u: "d", d: "u" };
      var neg = val < 0;
      return C.arrow(x, y, neg ? flip[dir] : dir, name + " " + P.si(Math.abs(val), "A"), neg ? "neg" : "", side);
    }
    function render() {
      var o = solve(s), b = "";
      b += C.vsrc(40, 60, 190) + C.text(62, 130, "V1", "t", "start") + C.text(62, 146, P.si(s.v1, "V"), "t", "start");
      b += C.wire([[40, 60], [60, 60]]) + C.res(60, 60, 150, 60, "R1 " + P.si(s.r1, "Ω"));
      b += C.wire([[150, 60], [310, 60]]) + C.node(200, 60) + C.node(310, 60);
      b += C.res(200, 60, 200, 190, "R2 " + P.si(s.r2, "Ω"), "", -1);
      b += C.isrc(310, 60, 190) + C.text(332, 124, "I1", "t", "start") + C.text(332, 140, P.si(s.i1, "A"), "t", "start");
      b += C.res(310, 60, 420, 60, "R3 " + P.si(s.r3, "Ω")) + C.wire([[420, 60], [510, 60]]) + C.node(470, 60);
      b += C.res(510, 60, 510, 190, "RL " + P.si(s.rl, "Ω"), "hot", -1);
      b += C.wire([[40, 190], [510, 190]]) + C.gnd(260, 192);
      b += C.text(200, 36, "a = " + P.si(o.va, "V"), "nv") + C.text(470, 36, "out = " + P.si(o.vo, "V"), "nv");
      b += cur(175, 60, "r", o.iR1, "I_R1", 1);
      b += cur(200, 172, "d", o.iR2, "I_R2", 1);
      b += cur(445, 60, "r", o.iR3, "I_R3", 1);
      b += cur(510, 168, "d", o.iRL, "I_RL", -1);
      b += C.text(275, 224, "red arrow = current flows opposite to the assumed direction", "t");
      sch.innerHTML = C.svg(560, 232, b);

      function a(x) { return P.si(x, "A"); }
      function v(x) { return P.si(x, "V"); }
      var kclA = o.iR1 + s.i1 - o.iR2 - o.iR3, kclO = o.iR3 - o.iRL;
      var kvl1 = s.v1 - o.iR1 * s.r1 - o.iR2 * s.r2, kvl2 = o.iR2 * s.r2 - o.iR3 * s.r3 - o.iRL * s.rl;
      function chk(x, unit) { return Math.abs(x) < 1e-9 ? '<span class="ok">= 0 ✓</span>' : '<span class="bad">= ' + P.si(x, unit) + "</span>"; }
      eq.innerHTML =
        "<h5>1 · Nodal analysis: G · v = i (KCL written at a and out)</h5>" +
        "<table><tr><td>[ " + P.si(o.g11, "S") + "</td><td>" + P.si(o.g12, "S") + " ]</td><td>[ v<sub>a</sub> ]</td><td>=</td><td>[ V1/R1 + I1 = " + a(o.i1) + " ]</td></tr>" +
        "<tr><td>[ " + P.si(o.g12, "S") + "</td><td>" + P.si(o.g22, "S") + " ]</td><td>[ v<sub>out</sub> ]</td><td></td><td>[ 0 ]</td></tr></table>" +
        "v<sub>a</sub> = <b>" + v(o.va) + "</b>, v<sub>out</sub> = <b>" + v(o.vo) + "</b><br>" +
        "<h5 style='margin-top:.5rem'>2 · KCL: currents in = currents out</h5>" +
        "node a: I<sub>R1</sub> + I1 − I<sub>R2</sub> − I<sub>R3</sub> = " + a(o.iR1) + " + " + a(s.i1) + " − " + a(o.iR2) + " − " + a(o.iR3) + " " + chk(kclA, "A") + "<br>" +
        "node out: I<sub>R3</sub> − I<sub>RL</sub> = " + a(o.iR3) + " − " + a(o.iRL) + " " + chk(kclO, "A") + "<br>" +
        "<h5 style='margin-top:.5rem'>3 · KVL: voltages round any loop sum to zero</h5>" +
        "loop V1→R1→R2: " + v(s.v1) + " − " + v(o.iR1 * s.r1) + " − " + v(o.iR2 * s.r2) + " " + chk(kvl1, "V") + "<br>" +
        "loop R2→R3→RL: " + v(o.iR2 * s.r2) + " − " + v(o.iR3 * s.r3) + " − " + v(o.iRL * s.rl) + " " + chk(kvl2, "V") + "<br>" +
        "<h5 style='margin-top:.5rem'>4 · Power balance (Tellegen)</h5>" +
        "delivered by V1 " + P.si(s.v1 * o.iR1, "W") + " + by I1 " + P.si(o.va * s.i1, "W") + " = absorbed by resistors " +
        P.si(o.iR1 * o.iR1 * s.r1 + o.iR2 * o.iR2 * s.r2 + o.iR3 * o.iR3 * s.r3 + o.iRL * o.iRL * s.rl, "W");
    }

    var log = function (lab, key) { return P.logSlider(lab, 100, 1e5, s[key], function (x) { return P.si(x, "Ω"); }, function (x) { s[key] = x; render(); }); };
    var ctl = el("div", { class: "controls", style: "margin-top:0;grid-template-columns:repeat(2,minmax(0,1fr))" }, [
      UI.slider("V1", 0, 20, 0.5, s.v1, function (x) { return x.toFixed(1) + " V"; }, function (x) { s.v1 = x; render(); }),
      UI.slider("I1 (into node a)", -5, 5, 0.1, s.i1 * 1e3, function (x) { return x.toFixed(1) + " mA"; }, function (x) { s.i1 = x / 1e3; render(); }),
      log("R1", "r1"), log("R2", "r2"), log("R3", "r3"), log("RL", "rl")
    ]);
    root.appendChild(el("div", { class: "cktrow", style: "grid-template-columns:minmax(0,560px) minmax(0,1fr)" }, [sch, ctl]));
    root.appendChild(eq);
    root.appendChild(el("p", { class: "simnote", html: "Default values are the lab's <code>dcnet.spice</code>: ngspice reports v(a) = 5.23636 V and v(out) = 3.6 V. Drag I1 negative, or make V1 small, and watch arrows turn red: you assumed a direction, the maths returned a negative number, and nothing else changes. The KCL and KVL sums stay zero for every setting." }));
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="kcl"]').forEach(init);
  });
})();
