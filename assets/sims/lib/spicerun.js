/* SpiceRun: real ngspice (WebAssembly, eecircuit-engine) inside a module page.
   Markup:  <div data-spicerun="a05"></div>   with presets registered as  SpiceRun.register("a05", [preset, ...]).
   A preset: { id, name, about, params: [{ name, label, lo, hi, value, log, unit, digits | dec }], netlist: "...{.param line}...",
               plot: function (res, p) -> { xs, xlog, xr, yr, xlabel, ylabel, traces: [{ ys, label, color, dash }],
                                            hlines: [{ y, label }], vlines: [{ x, label }], dots: [{ x, y }], readouts: [html] } }
   The engine (about 6 MB compressed) is loaded only when the reader presses the start button. */
(function (global) {
  "use strict";
  var el = UI.el, P = Plot;
  var me = document.currentScript;
  var ENGINE = me ? me.src.replace(/sims\/lib\/spicerun\.js.*$/, "vendor/eecircuit-engine/eecircuit-engine.mjs") : "";
  var REG = {};
  var engine = null, enginePromise = null;

  function register(id, presets) { REG[id] = presets; }

  // SPICE-style number: 4.7k, 10u, 1.5meg
  var SUF = [[1e9, "g"], [1e6, "meg"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "u"], [1e-9, "n"], [1e-12, "p"], [1e-15, "f"]];
  function spiceNum(v) {
    if (v === 0) return "0";
    var a = Math.abs(v);
    for (var i = 0; i < SUF.length; i++) if (a >= SUF[i][0] * 0.9999 || i === SUF.length - 1) return +(v / SUF[i][0]).toPrecision(4) + SUF[i][1];
  }
  function paramLine(params, vals) { return ".param " + params.map(function (q) { return q.name + "=" + spiceNum(vals[q.name]); }).join(" "); }
  function setParam(text, name, v) {
    return text.replace(/^(\s*\.param\b.*)$/gim, function (line) {
      return line.replace(new RegExp("(\\b" + name + "\\s*=\\s*)([^\\s]+)", "i"), function (_, a) { return a + spiceNum(v); });
    });
  }

  function loadEngine() {
    if (!enginePromise) enginePromise = import(ENGINE).then(function (m) {
      var s = new m.Simulation();
      return s.start().then(function () { engine = s; return s; });
    });
    return enginePromise;
  }

  // vector helpers for preset plot functions
  function vec(res, name) {
    var d = res.data.filter(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })[0];
    if (!d) throw new Error("no vector " + name);
    return d.values;
  }
  function sweep(res) {
    var d = res.data[0];
    return d.values.map(function (v) { return typeof v === "number" ? v : v.real; });
  }
  function mag(vals) { return vals.map(function (c) { return typeof c === "number" ? Math.abs(c) : Math.hypot(c.real, c.img); }); }
  function db(vals) { return mag(vals).map(function (m) { return 20 * Math.log10(m); }); }
  function interp(xs, ys, x) {
    for (var i = 1; i < xs.length; i++) if ((xs[i - 1] - x) * (xs[i] - x) <= 0) {
      var t = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1); return ys[i - 1] + t * (ys[i] - ys[i - 1]);
    }
    return null;
  }
  function crossing(xs, ys, level, log) { // first x where ys crosses level
    for (var i = 1; i < xs.length; i++) if ((ys[i - 1] - level) * (ys[i] - level) <= 0 && ys[i - 1] !== ys[i]) {
      var t = (level - ys[i - 1]) / (ys[i] - ys[i - 1]);
      return log ? Math.pow(10, Math.log10(xs[i - 1]) + t * (Math.log10(xs[i]) - Math.log10(xs[i - 1]))) : xs[i - 1] + t * (xs[i] - xs[i - 1]);
    }
    return null;
  }
  function deriv(xs, ys) {
    return ys.map(function (_, i) {
      var a = Math.max(0, i - 1), b = Math.min(ys.length - 1, i + 1);
      return (ys[b] - ys[a]) / (xs[b] - xs[a]);
    });
  }

  // generic plot when the reader's own netlist does not fit the preset's plot
  function genericPlot(res) {
    var xs = sweep(res), names = res.data.slice(1).map(function (d) { return d.name; }).filter(function (n) { return /^v\(/i.test(n) && !/^v\(vdd\)$/i.test(n); });
    var cx = res.dataType === "complex";
    var cols = ["--accent", "--analog", "--warn", "--ok", "--fpga"];
    return {
      xs: xs, xlog: cx, xlabel: res.data[0].name, ylabel: cx ? "|V| (dB)" : "V",
      traces: names.slice(0, 5).map(function (n, i) { return { ys: cx ? db(vec(res, n)) : vec(res, n), label: n, color: P.css(cols[i]) || "#36c" }; }),
      readouts: ["Showing every node voltage: your netlist no longer matches this experiment's plot."]
    };
  }

  function draw(cv, spec) {
    var g = P.setup(cv), W = g.W, H = g.H;
    var xs = spec.xs, all = [];
    spec.traces.forEach(function (t) { t.ys.forEach(function (y) { if (isFinite(y) && y !== null) all.push(y); }); });
    var xr = spec.xr || [Math.min.apply(null, xs), Math.max.apply(null, xs)];
    var yr = spec.yr;
    if (!yr) {
      var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
      if (!isFinite(lo)) { lo = 0; hi = 1; }
      if (hi - lo < 1e-12) { lo -= 1; hi += 1; }
      var pad = 0.08 * (hi - lo); yr = [lo - pad, hi + pad];
    }
    var f = P.frame(g.c, { x: 58, y: 12, w: W - 72, h: H - 50 }, { xr: xr, yr: yr, xlog: spec.xlog, xlabel: spec.xlabel, ylabel: spec.ylabel, ylabelGap: 46 });
    (spec.hlines || []).forEach(function (h) { P.hline(g.c, f, h.y, P.css("--ink-3")); if (h.label) P.label(g.c, f.r.x + 6, f.Y(h.y) - 5, h.label, P.css("--ink-2")); });
    (spec.vlines || []).forEach(function (v) { if (v.x > xr[0] && v.x < xr[1]) { P.vline(g.c, f, v.x, P.css("--ink-3")); if (v.label) P.label(g.c, f.X(v.x) + 5, f.r.y + 14, v.label, P.css("--ink-2")); } });
    spec.traces.forEach(function (t) { P.trace(g.c, f, xs, t.ys, t.color, t.width || 2.2, t.dash); });
    (spec.dots || []).forEach(function (d) { if (isFinite(d.y)) P.dot(g.c, f, d.x, d.y, d.color || P.css("--ink"), 4.5); });
  }

  function mount(root) {
    var presets = REG[root.getAttribute("data-spicerun")];
    if (!presets) return;
    var state = {}; // per preset: { vals, text }
    presets.forEach(function (p) {
      var v = {}; p.params.forEach(function (q) { v[q.name] = q.value; });
      state[p.id] = { vals: v, text: p.netlist.replace("{PARAMS}", paramLine(p.params, v)) };
    });
    var cur = presets[0], running = false, pending = false, lastSpec = null;

    var status = el("span", { class: "sr-status muted" });
    var startBtn = el("button", { type: "button", class: "btn primary", text: "Start ngspice in this page" });
    var intro = el("div", { class: "sr-start" }, [
      el("p", { html: "This box runs the <b>real ngspice simulator</b> in your browser, compiled to WebAssembly. Nothing is installed and nothing is sent to a server: the simulation runs on your own computer. The first start downloads the simulator (about 6 MB); after that your browser keeps it." }),
      el("div", { class: "sr-startrow" }, [startBtn, status])
    ]);
    var body = el("div", { class: "sr-body", hidden: true });
    root.appendChild(intro);
    root.appendChild(body);

    var segBox = el("div", { class: "simbar" });
    var about = el("p", { class: "simnote" });
    var ctl = el("div", { class: "controls" });
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var legend = el("div", { class: "readout" });
    var read = el("div", { class: "sr-read" });
    var runStat = el("span", { class: "sr-status muted" });
    var ta = el("textarea", { class: "sr-netlist", spellcheck: "false", rows: "14", "aria-label": "ngspice netlist" });
    var runBtn = el("button", { type: "button", class: "btn", text: "Run netlist" });
    var resetBtn = el("button", { type: "button", class: "btn", text: "Reset" });
    var msgs = el("pre", { class: "sr-msgs", hidden: true });
    var det = el("details", { class: "sr-details" }, [
      el("summary", { html: "Netlist (edit it and press <b>Run netlist</b>, or Ctrl+Enter)" }),
      ta, el("div", { class: "sr-startrow" }, [runBtn, resetBtn, el("span", { class: "muted", text: "The sliders rewrite the .param line." })]), msgs
    ]);
    [segBox, about, ctl, cv, legend, el("div", { class: "sr-startrow" }, [runStat]), read, det].forEach(function (n) { body.appendChild(n); });

    function buildControls() {
      var st = state[cur.id];
      about.innerHTML = cur.about;
      ctl.innerHTML = "";
      cur.params.forEach(function (q) {
        var fmt = q.dec !== undefined ? function (v) { return v.toFixed(q.dec) + " " + (q.unit || ""); } : function (v) { return P.si(v, q.unit || "", q.digits || 3); };
        var on = function (v) { st.vals[q.name] = v; st.text = setParam(ta.value, q.name, v); ta.value = st.text; schedule(); };
        ctl.appendChild(q.log ? P.logSlider(q.label, q.lo, q.hi, st.vals[q.name], fmt, on)
                              : UI.slider(q.label, q.lo, q.hi, q.step || (q.hi - q.lo) / 200, st.vals[q.name], fmt, on));
      });
      ta.value = st.text;
    }
    segBox.appendChild(UI.seg(presets.map(function (p) { return [p.id, p.name]; }), cur.id, function (id) {
      state[cur.id].text = ta.value;
      cur = presets.filter(function (p) { return p.id === id; })[0];
      buildControls(); run();
    }));

    var timer = 0;
    function schedule() { clearTimeout(timer); timer = setTimeout(run, 60); }
    function run() {
      if (!engine) return;
      if (running) { pending = true; return; }
      running = true; pending = false;
      var text = ta.value, t0 = performance.now();
      engine.setNetList(text);
      engine.runSim().then(function (res) {
        var ms = performance.now() - t0;
        var warn = (engine.getError() || []).filter(function (s) { return s && s.trim(); });
        msgs.hidden = !warn.length; msgs.textContent = warn.join("\n");
        if (warn.length) det.open = true;
        var spec;
        try { spec = cur.plot(res, state[cur.id].vals, H); } catch (e) { spec = genericPlot(res); }
        lastSpec = spec;
        draw(cv, spec);
        legend.innerHTML = spec.traces.map(function (t) { return "<span><svg class='sw' viewBox='0 0 10 10'><rect width='10' height='10' rx='2' fill='" + t.color + "'/></svg> " + t.label + "</span>"; }).join("");
        read.innerHTML = (spec.readouts || []).map(function (r) { return "<div class='readout'>" + r + "</div>"; }).join("");
        runStat.textContent = "ngspice: " + res.numPoints + " points in " + (ms < 1 ? "<1" : Math.round(ms)) + " ms";
      }, function (e) {
        msgs.hidden = false; det.open = true; msgs.textContent = "ngspice could not run this netlist: " + e;
      }).then(function () { running = false; if (pending) run(); });
    }

    runBtn.addEventListener("click", function () { state[cur.id].text = ta.value; run(); });
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runBtn.click(); } });
    resetBtn.addEventListener("click", function () {
      var v = {}; cur.params.forEach(function (q) { v[q.name] = q.value; });
      state[cur.id] = { vals: v, text: cur.netlist.replace("{PARAMS}", paramLine(cur.params, v)) };
      buildControls(); run();
    });
    window.addEventListener("resize", function () { if (lastSpec && !body.hidden) draw(cv, lastSpec); });

    startBtn.addEventListener("click", function () {
      startBtn.disabled = true;
      status.textContent = "Downloading and starting ngspice…";
      var t0 = performance.now();
      loadEngine().then(function () {
        status.textContent = "ngspice ready (" + ((performance.now() - t0) / 1000).toFixed(1) + " s)";
        intro.querySelector("p").hidden = true; startBtn.hidden = true;
        body.hidden = false;
        buildControls(); run();
      }, function (e) {
        startBtn.disabled = false;
        status.textContent = "Could not start ngspice in this browser (" + e + "). Use a recent Chrome, Edge, Firefox or Safari, or run the lab below locally.";
      });
    });
  }

  var H = { vec: vec, sweep: sweep, mag: mag, db: db, interp: interp, crossing: crossing, deriv: deriv, si: P.si };
  global.SpiceRun = { register: register, spiceNum: spiceNum, H: H };
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll("[data-spicerun]").forEach(mount); });
})(window);
