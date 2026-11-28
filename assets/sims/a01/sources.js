/* A01 · Ideal and real sources, source transformation, maximum power transfer.
   A voltage source Vs with series Rs (or a current source Is with parallel Rp) drives a load RL.
   Top plot: the source's V-I line and the load line V = I*RL; they cross at the operating point.
   Bottom plot: power in RL as RL sweeps; the peak sits at RL = Rs. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, C = Ckt;

  function init(root) {
    var s = { kind: "v", ideal: false, vs: 5, is: 5e-3, rs: 1000, rl: 470 };
    var sch = el("div", { class: "cktpanel" });
    var cv = el("canvas", { class: "plotcanvas", style: "height:440px" });
    var read = el("div", { class: "readout" });
    var note = el("p", { class: "simnote" });

    function solve() {
      var r = s.rs, vl, il;
      if (s.kind === "v") {
        il = s.ideal ? s.vs / s.rl : s.vs / (r + s.rl); vl = il * s.rl;
      } else {
        vl = s.ideal ? s.is * s.rl : s.is * (r * s.rl / (r + s.rl)); il = vl / s.rl;
      }
      return { vl: vl, il: il, pl: vl * il };
    }
    function powerAt(rl) {
      if (s.kind === "v") { var i = s.ideal ? s.vs / rl : s.vs / (s.rs + rl); return i * i * rl; }
      var v = s.ideal ? s.is * rl : s.is * s.rs * rl / (s.rs + rl); return v * v / rl;
    }

    function drawSch(o) {
      var b = "", ideal = s.ideal;
      b += C.text(180, 16, s.kind === "v" ? "Thevenin form: Vs with series Rs" : "Norton form: Is with parallel Rp", "ttl");
      if (s.kind === "v") {
        b += C.vsrc(50, 60, 170, "Vs");
        b += ideal ? C.wire([[50, 60], [200, 60]]) + C.text(125, 52, "Rs = 0 (ideal)", "t")
          : C.wire([[50, 60], [90, 60]]) + C.res(90, 60, 170, 60, "Rs " + P.si(s.rs, "Ω")) + C.wire([[170, 60], [200, 60]]);
      } else {
        b += C.isrc(50, 60, 170, "Is", "", false);
        b += C.wire([[50, 60], [200, 60]]);
        b += ideal ? C.text(125, 205, "Rp = ∞ (ideal)", "t") : C.res(125, 60, 125, 170, "Rp " + P.si(s.rs, "Ω"), "", 1) + C.node(125, 60) + C.node(125, 170);
      }
      b += C.wire([[50, 170], [270, 170]]) + C.gnd(160, 172);
      b += C.wire([[200, 60], [270, 60]]) + C.res(270, 60, 270, 170, "RL " + P.si(s.rl, "Ω"), "hot", 1);
      b += C.node(200, 60) + C.text(212, 48, "V_L = " + P.si(o.vl, "V"), "nv", "start");
      b += C.arrow(235, 60, "r", "I_L " + P.si(o.il, "A"), "", 1);
      b += '<rect class="box" x="18" y="30" width="200" height="160" rx="8"/>' + C.text(118, 202, "source (what a meter sees)", "t");
      sch.innerHTML = C.svg(360, 215, b);
    }

    function draw(o) {
      var g = P.setup(cv), c = g.c, W = g.W, L = 70, R = 16, pw = W - L - R;
      var an = P.css("--analog"), dg = P.css("--digital"), ok = P.css("--ok"), ink = P.css("--ink"), wn = P.css("--warn");
      // --- V-I plane
      var Imax, Vmax;
      if (s.kind === "v") { Vmax = s.vs * 1.15; Imax = s.ideal ? o.il * 1.6 : s.vs / s.rs * 1.1; }
      else { Imax = s.is * 1.15; Vmax = s.ideal ? o.vl * 1.6 : s.is * s.rs * 1.1; }
      Imax = Math.max(Imax, o.il * 1.15); Vmax = Math.max(Vmax, o.vl * 1.15);
      var f1 = P.frame(c, { x: L, y: 22, w: pw, h: 160 }, { xr: [0, Imax], yr: [0, Vmax], xlabel: "load current I (A)", ylabel: "V (V)" });
      var xs = P.linspace(0, Imax, 200), src = xs.map(function (i) {
        if (s.kind === "v") return s.ideal ? s.vs : s.vs - i * s.rs;
        return (s.is - i) * s.rs;
      });
      if (s.kind === "i" && s.ideal) P.vline(c, f1, s.is, an, []); else P.trace(c, f1, xs, src, an, 2.5);
      P.trace(c, f1, xs, xs.map(function (i) { return i * s.rl; }), dg, 2, [6, 4]);
      P.dot(c, f1, o.il, o.vl, ink, 5);
      P.label(c, L + 8, 38, "source line", an); P.label(c, L + 110, 38, "load line V = I·RL", dg); P.label(c, L + 270, 38, "● operating point", ink);
      // --- power vs RL
      var rls = P.logspace(1, 1e5, 300), pw_ = rls.map(powerAt);
      var pmax = Math.max.apply(null, pw_);
      var f2 = P.frame(c, { x: L, y: 245, w: pw, h: 150 }, { xr: [1, 1e5], yr: [0, pmax * 1.15], xlog: true, xlabel: "load resistance RL (Ω)", ylabel: "P(RL) (W)" });
      P.trace(c, f2, rls, pw_, ok, 2.5);
      if (!s.ideal) { P.vline(c, f2, s.rs, wn); P.label(c, f2.X(s.rs) + 4, 258, "RL = " + (s.kind === "v" ? "Rs" : "Rp"), wn); }
      P.dot(c, f2, s.rl, o.pl, ink, 5);
      P.label(c, L + 8, 240, "power delivered to the load", ok);
    }

    function render() {
      var o = solve();
      drawSch(o); draw(o);
      var ptot = s.kind === "v" ? s.vs * o.il : (s.ideal ? o.vl * s.is : o.vl * s.is);
      var eta = ptot > 0 ? o.pl / ptot : 1;
      var pmax = s.ideal ? null : (s.kind === "v" ? s.vs * s.vs / (4 * s.rs) : s.is * s.is * s.rs / 4);
      read.innerHTML =
        "<span>V<sub>L</sub> <b>" + P.si(o.vl, "V") + "</b></span><span>I<sub>L</sub> <b>" + P.si(o.il, "A") + "</b></span>" +
        "<span>P<sub>L</sub> <b>" + P.si(o.pl, "W") + "</b></span>" +
        (s.ideal ? "" : "<span>P<sub>max</sub> = " + (s.kind === "v" ? "Vs²/4Rs" : "Is²Rp/4") + " <b>" + P.si(pmax, "W") + "</b></span>") +
        "<span>efficiency P<sub>L</sub>/P<sub>source</sub> <b>" + (100 * eta).toFixed(1) + " %</b></span>";
      note.innerHTML = s.ideal
        ? (s.kind === "v" ? "An ideal voltage source holds V<sub>L</sub> = V<sub>s</sub> for any load, so its current (and power) grow without limit as R<sub>L</sub> → 0. Real sources cannot do that." : "An ideal current source pushes I<sub>s</sub> into any load, so its voltage grows without limit as R<sub>L</sub> → ∞. Never leave an ideal current source open in SPICE: the node has no DC path and the matrix is singular.")
        : "Maximum power reaches the load when R<sub>L</sub> equals the source resistance, but then efficiency is only 50 %: half the power heats the source. Power systems run with R<sub>L</sub> ≫ R<sub>s</sub> for efficiency; RF and antenna links match R<sub>L</sub> = R<sub>s</sub> for power.";
    }

    var vsS = UI.slider("Vs", 0.5, 10, 0.1, s.vs, function (v) { return v.toFixed(1) + " V"; }, function (v) { s.vs = v; render(); });
    var isS = UI.slider("Is", 0.5, 10, 0.1, s.is * 1e3, function (v) { return v.toFixed(1) + " mA"; }, function (v) { s.is = v / 1e3; render(); });
    var rsS = P.logSlider("Source resistance Rs / Rp", 1, 1e5, s.rs, function (v) { return P.si(v, "Ω"); }, function (v) { s.rs = v; render(); });
    var rlS = P.logSlider("Load RL", 1, 1e5, s.rl, function (v) { return P.si(v, "Ω"); }, function (v) { s.rl = v; render(); });
    var idealBox = el("input", { type: "checkbox", onchange: function (e) { s.ideal = e.target.checked; rsS.style.opacity = s.ideal ? 0.4 : 1; render(); } });
    function showKind() { vsS.hidden = s.kind !== "v"; isS.hidden = s.kind !== "i"; }
    var kindSeg = UI.seg([["v", "Voltage source + Rs"], ["i", "Current source + Rp"]], "v", function (v) { s.kind = v; showKind(); render(); });

    var xform = el("button", { type: "button", class: "btn small", text: "Source transformation ⇄", onclick: function () {
      if (s.ideal) { note.innerHTML = "An ideal source has no transformation: V<sub>s</sub>/R<sub>s</sub> with R<sub>s</sub> = 0 is infinite. Untick <i>Ideal</i> first."; return; }
      if (s.kind === "v") { s.is = Math.min(0.01, Math.max(5e-4, s.vs / s.rs)); s.kind = "i"; if (s.is !== s.vs / s.rs) s.vs = s.is * s.rs; }
      else { s.vs = s.is * s.rs; s.kind = "v"; }
      isS.input.value = s.is * 1e3; isS.refresh(); vsS.input.value = s.vs; vsS.refresh();
      kindSeg.querySelectorAll("button").forEach(function (b, i) { b.setAttribute("aria-pressed", String((i === 0) === (s.kind === "v"))); });
      showKind(); render();
      note.innerHTML += " <b>Transformed:</b> I<sub>s</sub> = V<sub>s</sub>/R<sub>s</sub>, R<sub>p</sub> = R<sub>s</sub>. V<sub>L</sub>, I<sub>L</sub> and P<sub>L</sub> did not change: the load cannot tell the two forms apart.";
    } });

    root.appendChild(el("div", { class: "simbar" }, [kindSeg, el("label", {}, [idealBox, " Ideal source"]), xform]));
    root.appendChild(el("div", { class: "cktrow" }, [sch, cv]));
    root.appendChild(el("div", { class: "controls" }, [vsS, isS, rsS, rlS]));
    root.appendChild(read);
    root.appendChild(note);
    showKind();
    window.addEventListener("resize", render);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="sources"]').forEach(init);
  });
})();
