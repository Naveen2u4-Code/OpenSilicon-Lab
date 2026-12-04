/* RF · receiver cascade budget.
   Friis noise:  F = F1 + (F2 − 1)/G1 + (F3 − 1)/(G1·G2) + …
   Linearity:    1/IIP3 = 1/IIP3,1 + G1/IIP3,2 + G1·G2/IIP3,3 + …   (linear power, mW)
   Noise floor at the input  = −174 dBm/Hz + 10·log10(B) + NF
   Sensitivity = noise floor + SNRmin;  SFDR = 2/3 · (IIP3 − noise floor). */
(function () {
  "use strict";
  function db(x) { return 10 * Math.log10(x); }
  function lin(x) { return Math.pow(10, x / 10); }

  function init(root) {
    var el = UI.el;
    var stages = [
      { name: "Band filter", tag: "Filter", g: -1.5, nf: 1.5, ip: 50 },
      { name: "LNA", tag: "LNA", g: 15, nf: 1.2, ip: -5 },
      { name: "Image filter", tag: "Img filt", g: -2, nf: 2, ip: 40 },
      { name: "Mixer", tag: "Mixer", g: 8, nf: 10, ip: 5 },
      { name: "IF amplifier", tag: "IF amp", g: 20, nf: 5, ip: 10 }
    ];
    var sel = 1, lnaFirst = false, B = 20e6, snr = 10, pin = -80;
    var cv = el("canvas", { style: "width:100%;height:300px" });
    var out = el("div", { class: "readout" });
    var tab = el("div", { class: "table-scroll" });

    var sg = UI.slider("Gain", -10, 30, 0.5, stages[sel].g, function (v) { return v + " dB"; }, function (v) { stages[sel].g = v; draw(); });
    var sn = UI.slider("Noise figure", 0.3, 15, 0.1, stages[sel].nf, function (v) { return v.toFixed(1) + " dB"; }, function (v) { stages[sel].nf = v; draw(); });
    var si = UI.slider("IIP3", -20, 50, 1, stages[sel].ip, function (v) { return (v > 0 ? "+" : "") + v + " dBm"; }, function (v) { stages[sel].ip = v; draw(); });
    function sync() {
      var s = stages[sel];
      sg.input.value = s.g; sg.refresh(); sn.input.value = s.nf; sn.refresh(); si.input.value = s.ip; si.refresh();
    }
    var pick = UI.seg(stages.map(function (s, i) { return [i, s.name]; }), sel, function (v) { sel = v; sync(); draw(); });
    var order = UI.seg([[false, "Filter → LNA"], [true, "LNA → filter"]], lnaFirst, function (v) { lnaFirst = v; draw(); });
    var sb = Plot.logSlider("Channel bandwidth", 10e3, 100e6, B, function (v) { return Plot.si(v, "Hz"); }, function (v) { B = v; draw(); });
    var ss = UI.slider("Required SNR", 0, 30, 1, snr, function (v) { return v + " dB"; }, function (v) { snr = v; draw(); });
    var sp = UI.slider("Input signal", -120, -20, 1, pin, function (v) { return v + " dBm"; }, function (v) { pin = v; draw(); });

    function chain() { return lnaFirst ? [stages[1], stages[0]].concat(stages.slice(2)) : stages.slice(); }

    function draw() {
      var ch = chain(), F = 0, G = 1, inv = 0, rows = [], contrib = [];
      ch.forEach(function (s, i) {
        var f = lin(s.nf), add = i === 0 ? f - 1 : (f - 1) / G;
        contrib.push(add);
        F = i === 0 ? f : F + add;
        inv += G / lin(s.ip);
        G *= lin(s.g);
        rows.push({ s: s, G: db(G), NF: db(F), IIP3: -db(inv) });
      });
      var NF = db(F), GT = db(G), IIP3 = -db(inv), kTB = -174 + db(B), floor = kTB + NF;
      var tot = contrib.reduce(function (a, b) { return a + b; }, 0);

      // level diagram: signal and noise at every node
      var g = Plot.setup(cv), c = g.c, n = ch.length;
      var xs = [], sig = [], noi = [];
      for (var k = 0; k <= n; k++) {
        xs.push(k);
        var gc = k ? rows[k - 1].G : 0, nfc = k ? rows[k - 1].NF : 0;
        sig.push(pin + gc);
        noi.push(kTB + nfc + gc);
      }
      var all = sig.concat(noi), lo = Math.floor(Math.min.apply(null, all) / 10) * 10 - 10, hi = Math.ceil(Math.max.apply(null, all) / 10) * 10 + 10;
      var f = Plot.frame(c, { x: 58, y: 12, w: g.W - 100, h: g.H - 52 }, {
        xr: [0, n], yr: [lo, hi], nx: n, ylabel: "level (dBm)", xlabel: "node: input, then the output of each stage",
        xfmt: function (v) { return v === 0 ? "in" : ch[v - 1] ? ch[v - 1].tag : ""; }, yfmt: function (v) { return v.toFixed(0); }
      });
      Plot.trace(c, f, xs, sig, Plot.css("--rf"), 2.5);
      Plot.trace(c, f, xs, noi, Plot.css("--analog"), 2.5, [6, 4]);
      xs.forEach(function (x, i) { Plot.dot(c, f, x, sig[i], Plot.css("--rf"), 4); Plot.dot(c, f, x, noi[i], Plot.css("--analog"), 3.5); });
      Plot.label(c, f.r.x + 6, f.Y(sig[0]) - 8, "signal", Plot.css("--rf"));
      Plot.label(c, f.r.x + 6, f.Y(noi[0]) + 16, "noise in " + Plot.si(B, "Hz"), Plot.css("--analog"));

      var h = "<table class='skilltab rf-casc'><tr><th>Stage</th><th>Gain</th><th>NF</th><th>IIP3</th><th>Cumulative gain</th><th>Cumulative NF</th><th>Cumulative IIP3 (input)</th><th>Share of added noise</th></tr>";
      rows.forEach(function (r, i) {
        var share = tot > 0 ? 100 * contrib[i] / tot : 0;
        h += "<tr" + (r.s === stages[sel] ? " class='on'" : "") + "><td>" + (i + 1) + ". " + r.s.name + "</td><td>" + r.s.g.toFixed(1) + " dB</td><td>" + r.s.nf.toFixed(1) + " dB</td><td>" + r.s.ip + " dBm</td><td>" +
          r.G.toFixed(1) + " dB</td><td>" + r.NF.toFixed(2) + " dB</td><td>" + r.IIP3.toFixed(1) + " dBm</td><td><span class='rf-share'><i style='width:" + share.toFixed(0) + "%'></i></span> " + share.toFixed(0) + "%</td></tr>";
      });
      tab.innerHTML = h + "</table>";

      out.innerHTML =
        "<span>total gain <b>" + GT.toFixed(1) + " dB</b></span>" +
        "<span>cascaded NF <b>" + NF.toFixed(2) + " dB</b></span>" +
        "<span>input IIP3 <b>" + IIP3.toFixed(1) + " dBm</b></span>" +
        "<span>OIP3 <b>" + (IIP3 + GT).toFixed(1) + " dBm</b></span>" +
        "<span>kTB <b>" + kTB.toFixed(1) + " dBm</b></span>" +
        "<span>noise floor (input) <b>" + floor.toFixed(1) + " dBm</b></span>" +
        "<span>sensitivity <b>" + (floor + snr).toFixed(1) + " dBm</b></span>" +
        "<span>SFDR <b>" + (2 / 3 * (IIP3 - floor)).toFixed(1) + " dB</b></span>" +
        "<span>SNR of the input signal <b>" + (pin - floor).toFixed(1) + " dB " + (pin - floor >= snr ? "✓" : "✗ below requirement") + "</b></span>";
    }

    root.appendChild(el("div", { class: "simbar" }, [el("span", { class: "muted", text: "Edit stage:" }), pick]));
    root.appendChild(el("div", { class: "simbar" }, [sg, sn, si]));
    root.appendChild(el("div", { class: "simbar" }, [el("span", { class: "muted", text: "Front end order:" }), order, sb, ss, sp]));
    root.appendChild(cv);
    root.appendChild(out);
    root.appendChild(tab);
    root.appendChild(el("p", { class: "simnote", html: "A 20 MHz Wi-Fi-like channel. For a passive filter NF equals its loss. Swap the order to <b>LNA → filter</b> and watch the cascaded NF fall by about the filter loss: the first stage sets the noise figure, which is why the LNA sits as close to the antenna as the out-of-band blockers allow. Then cut the LNA gain to 5 dB: the mixer's 10 dB noise figure starts to show through. Raising LNA gain improves NF but lowers the input IIP3, because every later stage sees a bigger signal. That is the gain–noise–linearity trade-off an RF systems engineer budgets." }));
    draw();
    window.addEventListener("resize", draw);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="rf-cascade"]').forEach(init);
  });
})();
