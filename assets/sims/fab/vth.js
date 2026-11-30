/* Fabrication · threshold-adjust implant. NMOS with an N+ poly gate on a P well:
     VTH = VFB + 2φf + sqrt(2 εs q NA 2φf) / Cox + q QI / Cox
   with φf = kT/q ln(NA/ni), VFB = φms − q Nf / Cox, φms = −(Eg/2q + φf) for N+ poly on P silicon,
   Cox = εox / tox. A shallow boron implant of dose QI adds q QI / Cox. */
(function () {
  "use strict";
  var q = 1.602e-19, eps0 = 8.854e-14, ES = 11.7 * eps0, EOX = 3.9 * eps0, VT = 0.02585, NI = 1e10, NF = 1e10;

  function model(NA, toxNm) {
    var cox = EOX / (toxNm * 1e-7);
    var phif = VT * Math.log(NA / NI);
    var vfb = -(0.56 + phif) - q * NF / cox;
    var dep = Math.sqrt(2 * ES * q * NA * 2 * phif) / cox;
    return { cox: cox, phif: phif, vfb: vfb, dep: dep, v0: vfb + 2 * phif + dep };
  }
  function e(v) { var x = Math.floor(Math.log10(v)), m = v / Math.pow(10, x); return m.toFixed(1) + "×10<sup>" + x + "</sup>"; }
  function eTxt(v) { var x = Math.floor(Math.log10(v)), m = v / Math.pow(10, x); return m.toFixed(1) + "e" + x; }

  function init(root) {
    var el = UI.el, NA = 1e17, tox = 5, dose = 2e12, target = 0.6;
    var cv = el("canvas", { style: "width:100%;height:290px" });
    var out = el("div", { class: "readout" });
    var s1 = Plot.logSlider("Well doping NA (cm⁻³)", 1e16, 1e18, NA, eTxt, function (v) { NA = v; draw(); });
    var s2 = UI.slider("Gate oxide tox", 2, 20, 0.5, tox, function (v) { return v + " nm"; }, function (v) { tox = v; draw(); });
    var s3 = UI.slider("Boron implant dose QI", 0, 6e12, 1e11, dose, function (v) { return v ? eTxt(v) + " cm⁻²" : "none"; }, function (v) { dose = v; draw(); });
    var s4 = UI.slider("Target VTH", 0.3, 0.9, 0.05, target, function (v) { return v.toFixed(2) + " V"; }, function (v) { target = v; draw(); });

    function draw() {
      var m = model(NA, tox), g = Plot.setup(cv), c = g.c;
      var Q = Plot.linspace(0, 6e12, 61);
      var V = Q.map(function (d) { return m.v0 + q * d / m.cox; });
      var lo = Math.min(-0.5, Math.floor(m.v0 * 2) / 2), hi = Math.max(1.5, Math.ceil(V[V.length - 1] * 2) / 2);
      hi = Math.min(hi, 6);
      var f = Plot.frame(c, { x: 56, y: 12, w: g.W - 72, h: g.H - 52 }, {
        xr: [0, 6e12], yr: [lo, hi], xlabel: "boron implant dose QI (cm⁻²)", ylabel: "VTH (V)",
        xfmt: function (v) { return v ? (v / 1e12) + "e12" : "0"; }, yfmt: function (v) { return v.toFixed(1); }
      });
      Plot.hline(c, f, target, Plot.css("--ok"), [5, 4]);
      Plot.label(c, f.r.x + 6, f.Y(target) - 6, "target " + target.toFixed(2) + " V", Plot.css("--ok"), "left");
      Plot.trace(c, f, Q, V.map(function (v) { return Math.min(v, hi); }), Plot.css("--accent"), 2.5);
      var vth = m.v0 + q * dose / m.cox;
      if (vth <= hi) Plot.dot(c, f, dose, vth, Plot.css("--warn"), 5);
      var need = (target - m.v0) * m.cox / q;
      out.innerHTML =
        "<span>φf <b>" + m.phif.toFixed(3) + " V</b></span>" +
        "<span>VFB <b>" + m.vfb.toFixed(2) + " V</b></span>" +
        "<span>depletion term <b>" + m.dep.toFixed(2) + " V</b></span>" +
        "<span>VTH before implant <b>" + m.v0.toFixed(2) + " V</b></span>" +
        "<span>implant shift qQI/Cox <b>" + (q * dose / m.cox).toFixed(2) + " V</b></span>" +
        "<span>VTH <b>" + vth.toFixed(2) + " V</b></span>" +
        "<span>dose for target <b>" + (need > 0 ? e(need) + " cm⁻²" : "none: already above (needs an N-type implant)") + "</b></span>";
    }
    root.appendChild(el("div", { class: "simbar" }, [s1, s2, s3, s4]));
    root.appendChild(cv);
    root.appendChild(out);
    root.appendChild(el("p", { class: "simnote", html: "NMOS with an N⁺ polysilicon gate, ni = 10<sup>10</sup> cm⁻³, fixed oxide charge 10<sup>10</sup> cm⁻², room temperature. The slope of the line is q/Cox, so the same dose moves VTH twice as far in a 10 nm oxide as in a 5 nm one: this is why the gate-oxide thickness must be controlled so tightly." }));
    draw();
    window.addEventListener("resize", draw);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="vth"]').forEach(init);
  });
})();
