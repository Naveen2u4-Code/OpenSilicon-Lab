/* VlogRun: real Icarus Verilog (WebAssembly) inside a module page, with an editor, a console and a waveform viewer.
   Markup:  <div data-vlogrun="d10"></div>   with a config registered as  VlogRun.register("d10", cfg).
   cfg = {
     base:  "../labs/d10/",                      lab folder; files are fetched from base + path
     files: [{ path: "rtl/sync_fifo.sv" }, ...]  every file the experiments may use (shown as editor tabs;
                                                 { path, hidden: true } is staged but not shown; { path, text } is inline)
     dirs:  ["build"],                           empty directories to create (for $dumpfile / $fopen)
     experiments: [{
       id, name, about (html),
       top: "tb_layered", sources: ["rtl/sync_fifo.sv", "tb/tb_layered.sv"], generation: "2012" (default),
       defines: { NAME: true | value }, plusargs: ["+VCD"],
       opts: [ { label, kind: "define", choices: [["no bug", ""], ["BUG_1", "BUG_1"]], value: "" },
               { label, kind: "plusarg", name: "SEED", type: "number", value: 1, min, max } ,
               { label, kind: "plusarg", name: "TEST", choices: [["random","random"], ...], value: "random" },
               { label, kind: "flag", name: "VCD", value: true },             flag -> "+VCD" when ticked
               { label, kind: "defflag", name: "WAVES", value: false } ],     defflag -> -DWAVES when ticked
       vcd: "build/tb_layered.vcd",              waveform file to show after the run
       wave: ["tb_layered.clk", "tb_layered.dut.count"],   signals to show first (scope.path names)
       file: "tb/tb_layered.sv"                  editor tab to open when the experiment is chosen
       view: 500e-9                              open the waveform on the first 500 ns (seconds)
       texts: ["build/x.trace"]                  text files the run writes, shown below the output
       includeDirs: ["tb"], timeout: 60 (s), slow: "about 20 s"   (includeDirs also allowed in cfg)
     }]
   Files may be staged under another name:  { path: "build/hello.hex", src: "hex/hello.hex", hidden: true }
   }
   The engine (about 3 MB, compressed to about 1 MB) is downloaded on the first Run. */
(function (global) {
  "use strict";
  var el = UI.el;
  var me = document.currentScript;
  var WORKER = me ? me.src.replace(/vlogrun\.js.*$/, "vlog-worker.js") : "";
  var REG = {};
  var TIMEOUT_MS = 30000;
  function register(id, cfg) { REG[id] = cfg; }
  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }

  /* ---------------- VCD ---------------- */
  function parseVCD(text) {
    var tok = text.split(/\s+/), i = 0, n = tok.length;
    var scope = [], sigs = [], byId = {}, scaleNum = 1, scaleUnit = "s", t = 0, tmax = 0;
    function addChange(id, v) {
      var list = byId[id]; if (!list) return;
      for (var k = 0; k < list.length; k++) {
        var ch = list[k].ch;
        if (ch.length && ch[ch.length - 1][0] === t) ch[ch.length - 1][1] = v; else ch.push([t, v]);
      }
    }
    while (i < n) {
      var w = tok[i++];
      if (!w) continue;
      if (w === "$scope") { i++; scope.push(tok[i++]); while (i < n && tok[i++] !== "$end"); }
      else if (w === "$upscope") { scope.pop(); while (i < n && tok[i++] !== "$end"); }
      else if (w === "$var") {
        var type = tok[i++], width = +tok[i++], id = tok[i++], name = tok[i++], rest = [];
        while (i < n && tok[i] !== "$end") rest.push(tok[i++]); i++;
        var s = { name: scope.concat(name).join("."), range: rest.join(""), width: width, type: type, ch: [] };
        sigs.push(s); (byId[id] = byId[id] || []).push(s);
      }
      else if (w === "$timescale") {
        var ts = ""; while (i < n && tok[i] !== "$end") ts += tok[i++]; i++;
        var m = /^(\d+)\s*(s|ms|us|ns|ps|fs)$/.exec(ts); if (m) { scaleNum = +m[1]; scaleUnit = m[2]; }
      }
      else if (w.charAt(0) === "$") {
        if (w === "$dumpvars" || w === "$dumpall" || w === "$dumpon" || w === "$dumpoff" || w === "$end") continue;
        while (i < n && tok[i++] !== "$end");
      }
      else if (w.charAt(0) === "#") { t = +w.slice(1); if (t > tmax) tmax = t; }
      else if (w.charAt(0) === "b" || w.charAt(0) === "B") addChange(tok[i++], w.slice(1).toLowerCase());
      else if (w.charAt(0) === "r" || w.charAt(0) === "R") addChange(tok[i++], "r" + w.slice(1));
      else addChange(w.slice(1), w.charAt(0).toLowerCase());
    }
    var UNIT = { s: 1, ms: 1e-3, us: 1e-6, ns: 1e-9, ps: 1e-12, fs: 1e-15 };
    return { sigs: sigs, tmax: tmax, scale: scaleNum * UNIT[scaleUnit] };
  }
  function pad(bits, w) {
    if (bits.length >= w) return bits;
    var f = bits.charAt(0) === "x" || bits.charAt(0) === "z" ? bits.charAt(0) : "0";
    return new Array(w - bits.length + 1).join(f) + bits;
  }
  function fmtVal(s, v, radix) {
    if (v == null) return "";
    if (v.charAt(0) === "r") return v.slice(1);
    if (s.width === 1 && radix !== "dec") return v;
    var b = pad(v, s.width);
    if (/z/.test(b) && /^[z]+$/.test(b)) return "z";
    if (/[xz]/.test(b)) return "x";
    if (radix === "bin") return b;
    var big = BigInt("0b" + b);
    if (radix === "dec") return big.toString(10);
    return big.toString(16);
  }
  function valueAt(ch, t) { // last change at or before t
    var lo = 0, hi = ch.length - 1, r = -1;
    while (lo <= hi) { var m = (lo + hi) >> 1; if (ch[m][0] <= t) { r = m; lo = m + 1; } else hi = m - 1; }
    return r < 0 ? null : ch[r][1];
  }
  function siTime(sec) {
    if (sec === 0) return "0";
    var a = Math.abs(sec);
    var U = [[1, "s"], [1e-3, "ms"], [1e-6, "us"], [1e-9, "ns"], [1e-12, "ps"], [1e-15, "fs"]];
    for (var k = 0; k < U.length; k++) if (a >= U[k][0] * 0.999 || k === U.length - 1) return +(sec / U[k][0]).toPrecision(5) + " " + U[k][1];
  }

  /* ---------------- waveform viewer ---------------- */
  function WaveView(host) {
    var cv = el("canvas", { class: "vr-wave", tabindex: "0", "aria-label": "Waveform. Drag to pan, click to place the cursor, Ctrl+wheel to zoom." });
    var bar = el("div", { class: "vr-wavebar" });
    var pick = el("details", { class: "vr-pick" });
    var filter = el("input", { type: "search", placeholder: "filter signals", class: "vr-filter" });
    var list = el("div", { class: "vr-picklist" });
    pick.appendChild(el("summary", { text: "Signals" }));
    pick.appendChild(filter); pick.appendChild(list);
    var info = el("span", { class: "sr-status muted" });
    var vcdLink = el("a", { class: "btn", text: "Download VCD", download: "wave.vcd", hidden: true });
    function btn(t, f, title) { return el("button", { type: "button", class: "btn", text: t, title: title || "", onclick: f }); }
    bar.appendChild(btn("Fit", function () { v0 = 0; v1 = D.tmax || 1; draw(); }, "Show the whole run"));
    bar.appendChild(btn("Zoom in", function () { zoom(0.5); }));
    bar.appendChild(btn("Zoom out", function () { zoom(2); }));
    var goIn = el("input", { type: "number", class: "vr-goto", placeholder: "ns", step: "any", "aria-label": "Go to time in ns" });
    function goto() {
      var tn = parseFloat(goIn.value); if (!D || !isFinite(tn)) return;
      var t = tn * 1e-9 / D.scale, w = v1 - v0;
      cursor = t; v0 = Math.max(0, t - w / 2); v1 = v0 + w; draw();
    }
    goIn.addEventListener("change", goto);
    bar.appendChild(el("label", { class: "vr-golab" }, ["Go to ", goIn, " ns"]));
    bar.appendChild(vcdLink); bar.appendChild(info);
    var box = el("div", { class: "vr-wavebox", hidden: true }, [bar, cv, pick, el("p", { class: "simnote", text: "Drag to pan, click to place the cursor (values appear next to the names), Ctrl+wheel to zoom. Click a name to switch hex / decimal / binary." })]);
    host.appendChild(box);

    var D = null, shown = [], radix = {}, v0 = 0, v1 = 1, cursor = null, LW = 210, ROW = 24, TOP = 22, url = null;
    function zoom(f, at) {
      var c = at == null ? (v0 + v1) / 2 : at, w = (v1 - v0) * f;
      w = Math.max(w, 2); v0 = Math.max(0, c - (c - v0) * f); v1 = v0 + w;
      if (v1 > D.tmax && D.tmax > 0) { v1 = D.tmax; v0 = Math.max(0, v1 - w); }
      draw();
    }
    function useful(s) { return s.type !== "parameter" && !/^_ivl_/.test(s.name.split(".").pop()); }
    function setData(text, want, view) {
      D = parseVCD(text); radix = {};
      var names = D.sigs.map(function (s) { return s.name; });
      shown = [];
      (want || []).forEach(function (w) { var k = names.indexOf(w); if (k >= 0) shown.push(D.sigs[k]); });
      if (!shown.length) {
        var top = D.sigs.length ? D.sigs[0].name.split(".")[0] : "";
        shown = D.sigs.filter(function (s) { return s.name.split(".").length === 2 && s.name.split(".")[0] === top && useful(s); }).slice(0, 14);
      }
      box.hidden = false;                                              // so the canvas has a width
      v0 = 0; v1 = D.tmax || 1; cursor = null;
      if (view) view *= Math.min(1, Math.max(0.3, (cv.clientWidth - 220) / 700));   // less time on a narrow screen
      if (view && view / D.scale < v1) v1 = view / D.scale;          // open on the first part of a long run
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
      vcdLink.href = url; vcdLink.hidden = false;
      info.textContent = D.sigs.length + " signals, 0 to " + siTime(D.tmax * D.scale);
      buildList(); box.hidden = false; draw();
    }
    function buildList() {
      var q = filter.value.toLowerCase();
      list.innerHTML = "";
      D.sigs.forEach(function (s) {
        if (/^_ivl_/.test(s.name.split(".").pop())) return;          // Icarus-internal nets
        if (q && s.name.toLowerCase().indexOf(q) < 0) return;
        var cb = el("input", { type: "checkbox" }); cb.checked = shown.indexOf(s) >= 0;
        cb.addEventListener("change", function () {
          if (cb.checked) shown.push(s); else shown.splice(shown.indexOf(s), 1);
          draw();
        });
        list.appendChild(el("label", {}, [cb, " " + s.name + (s.width > 1 ? " " + (s.range || "[" + (s.width - 1) + ":0]") : "")]));
      });
    }
    filter.addEventListener("input", function () { if (D) buildList(); });
    function draw() {
      if (!D) return;
      var dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = TOP + Math.max(1, shown.length) * ROW + 6;
      LW = W < 560 ? 124 : 210;                                       // narrow screens: smaller name column
      cv.style.height = H + "px"; cv.width = W * dpr; cv.height = H * dpr;
      var c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      var ink = css("--ink"), ink2 = css("--ink-2"), ink3 = css("--ink-3"), line = css("--line"), sig = css("--digital"), bad = "#d64545", zc = "#c98a00";
      var mono = css("--mono"), X0 = LW, X1 = W - 6, span = Math.max(v1 - v0, 1e-12);
      function X(t) { return X0 + (t - v0) / span * (X1 - X0); }
      c.font = "11px " + mono; c.textBaseline = "middle";
      // time axis
      var target = span / Math.max(2, (X1 - X0) / 90), p10 = Math.pow(10, Math.floor(Math.log10(target))), step = p10;
      [1, 2, 5, 10].some(function (m) { step = m * p10; return step >= target; });
      c.strokeStyle = line; c.fillStyle = ink3; c.textAlign = "left"; c.lineWidth = 1;
      for (var tt = Math.ceil(v0 / step) * step; tt <= v1; tt += step) {
        var x = Math.round(X(tt)) + 0.5;
        c.beginPath(); c.moveTo(x, TOP - 4); c.lineTo(x, H); c.stroke();
        c.fillText(siTime(tt * D.scale), x + 3, 9);
      }
      shown.forEach(function (s, r) {
        var y0 = TOP + r * ROW, hi = y0 + 5, lo = y0 + ROW - 5, mid = (hi + lo) / 2;
        var rx = radix[s.name] || "hex";
        c.textAlign = "left"; c.fillStyle = ink2;
        var nm = s.name.split("."); nm = nm.length > 1 ? nm.slice(1).join(".") : nm[0];
        if (s.width > 1 && LW > 200) nm += "[" + (s.width - 1) + ":0]";
        var room = cursor != null ? Math.floor((LW - 54) / 6.7) : Math.floor((LW - 8) / 6.7);
        c.fillText(nm.length > room ? "…" + nm.slice(-(room - 1)) : nm, 4, mid);
        if (cursor != null) {
          c.fillStyle = ink; c.textAlign = "right";
          c.fillText(fmtVal(s, valueAt(s.ch, cursor), rx), LW - 6, mid);
        }
        c.strokeStyle = line; c.beginPath(); c.moveTo(0, y0 + ROW + 0.5); c.lineTo(W, y0 + ROW + 0.5); c.stroke();
        // segments in view
        var ch = s.ch, k = 0, lo2 = 0, hi2 = ch.length - 1;
        while (lo2 <= hi2) { var m = (lo2 + hi2) >> 1; if (ch[m][0] <= v0) { k = m; lo2 = m + 1; } else hi2 = m - 1; }
        c.save(); c.beginPath(); c.rect(X0, y0, X1 - X0, ROW); c.clip();
        for (; k < ch.length && ch[k][0] <= v1; k++) {
          var ta = Math.max(ch[k][0], v0), tb = k + 1 < ch.length ? Math.min(ch[k + 1][0], v1) : v1;
          if (ch[k][0] > v1) break;
          var xa = X(ta), xb = X(tb), v = ch[k][1];
          if (s.width === 1 && v.charAt(0) !== "r") {
            if (v === "x" || v === "z") {
              c.fillStyle = v === "x" ? "rgba(214,69,69,.25)" : "rgba(201,138,0,.2)"; c.fillRect(xa, hi, xb - xa, lo - hi);
              c.strokeStyle = v === "x" ? bad : zc; c.beginPath(); c.moveTo(xa, mid); c.lineTo(xb, mid); c.stroke();
            } else {
              var y = v === "1" ? hi : lo;
              c.strokeStyle = sig; c.lineWidth = 1.5; c.beginPath();
              if (k > 0 && ch[k][0] >= v0) { var pv = ch[k - 1][1]; c.moveTo(xa, pv === "1" ? hi : pv === "0" ? lo : mid); c.lineTo(xa, y); }
              else c.moveTo(xa, y);
              c.lineTo(xb, y); c.stroke(); c.lineWidth = 1;
            }
          } else {
            var txt = fmtVal(s, v, rx), isx = txt === "x", isz = txt === "z";
            c.strokeStyle = isx ? bad : isz ? zc : sig; c.lineWidth = 1.2;
            var e = Math.min(3, (xb - xa) / 2);
            c.beginPath(); c.moveTo(xa, mid); c.lineTo(xa + e, hi); c.lineTo(xb - e, hi); c.lineTo(xb, mid); c.lineTo(xb - e, lo); c.lineTo(xa + e, lo); c.closePath();
            if (isx) { c.fillStyle = "rgba(214,69,69,.15)"; c.fill(); }
            c.stroke(); c.lineWidth = 1;
            if (xb - xa > 14) {
              c.fillStyle = isx ? bad : ink; c.textAlign = "left";
              var room = Math.floor((xb - xa - 8) / 6.7);
              c.fillText(txt.length > room ? txt.slice(0, Math.max(1, room - 1)) + "…" : txt, xa + 5, mid);
            }
          }
        }
        c.restore();
      });
      if (cursor != null && cursor >= v0 && cursor <= v1) {
        var cx = Math.round(X(cursor)) + 0.5;
        c.strokeStyle = "#d64545"; c.beginPath(); c.moveTo(cx, TOP - 4); c.lineTo(cx, H); c.stroke();
        c.fillStyle = "#d64545"; c.textAlign = cx > W - 90 ? "right" : "left";
        c.fillText(siTime(cursor * D.scale), cx + (cx > W - 90 ? -4 : 4), TOP - 4);
      }
      c.strokeStyle = line; c.beginPath(); c.moveTo(X0 - 0.5, 0); c.lineTo(X0 - 0.5, H); c.stroke();
    }
    // interaction
    var drag = null;
    function tAt(px) { return v0 + (px - LW) / (cv.clientWidth - 6 - LW) * (v1 - v0); }
    cv.addEventListener("pointerdown", function (ev) {
      if (!D) return;
      var px = ev.offsetX, row = Math.floor((ev.offsetY - TOP) / ROW);
      if (px < LW) {
        var s = shown[row];
        if (s && s.width > 1) { var o = ["hex", "dec", "bin"]; radix[s.name] = o[(o.indexOf(radix[s.name] || "hex") + 1) % 3]; draw(); }
        return;
      }
      drag = { x: px, a: v0, b: v1, moved: false }; cv.setPointerCapture(ev.pointerId);
    });
    cv.addEventListener("pointermove", function (ev) {
      if (!drag) return;
      var dx = ev.offsetX - drag.x; if (Math.abs(dx) > 3) drag.moved = true;
      if (!drag.moved) return;
      var dt = dx / (cv.clientWidth - 6 - LW) * (drag.b - drag.a);
      var w = drag.b - drag.a; v0 = Math.max(0, drag.a - dt); v1 = v0 + w; draw();
    });
    cv.addEventListener("pointerup", function (ev) {
      if (drag && !drag.moved) { cursor = Math.max(0, tAt(ev.offsetX)); draw(); }
      drag = null;
    });
    cv.addEventListener("wheel", function (ev) {
      if (!D || !ev.ctrlKey) return;
      ev.preventDefault(); zoom(ev.deltaY > 0 ? 1.25 : 0.8, tAt(ev.offsetX));
    }, { passive: false });
    window.addEventListener("resize", draw);
    return { setData: setData, hide: function () { box.hidden = true; } };
  }

  /* ---------------- editor ---------------- */
  function Editor(host, files) {
    var tabs = el("div", { class: "vr-tabs", role: "tablist" });
    var gut = el("pre", { class: "vr-gutter", "aria-hidden": "true" });
    var ta = el("textarea", { class: "vr-code", spellcheck: "false", wrap: "off", "aria-label": "Source file" });
    var wrap = el("div", { class: "vr-edit" }, [gut, ta]);
    host.appendChild(tabs); host.appendChild(wrap);
    var cur = null, btns = {};
    files.forEach(function (f) {
      if (f.hidden) return;
      btns[f.path] = el("button", { type: "button", role: "tab", text: f.path.split("/").pop(), title: f.path, onclick: function () { open(f.path); } });
      tabs.appendChild(btns[f.path]);
    });
    function byPath(p) { return files.filter(function (f) { return f.path === p; })[0]; }
    function gutter() {
      var n = ta.value.split("\n").length, s = "";
      for (var k = 1; k <= n; k++) s += k + "\n";
      gut.textContent = s; gut.scrollTop = ta.scrollTop;
    }
    function open(p, line) {
      var f = byPath(p); if (!f || f.hidden) return false;
      if (cur) cur.text = ta.value;
      cur = f; ta.value = f.text || "";
      Object.keys(btns).forEach(function (k) { btns[k].setAttribute("aria-selected", String(k === p)); });
      gutter();
      if (line) {
        var lines = ta.value.split("\n"), a = 0;
        for (var k = 0; k < line - 1 && k < lines.length; k++) a += lines[k].length + 1;
        ta.focus(); ta.setSelectionRange(a, a + (lines[line - 1] || "").length);
        ta.scrollTop = Math.max(0, (line - 6) * (parseFloat(getComputedStyle(ta).lineHeight) || 18));
        gutter();
      } else ta.scrollTop = 0;
      return true;
    }
    ta.addEventListener("input", function () { if (cur) { cur.text = ta.value; cur.dirty = true; } gutter(); });
    ta.addEventListener("scroll", function () { gut.scrollTop = ta.scrollTop; });
    ta.addEventListener("keydown", function (ev) {
      if (ev.key === "Tab" && !ev.ctrlKey && !ev.altKey) {
        ev.preventDefault(); var a = ta.selectionStart;
        ta.setRangeText("  ", a, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input"));
      }
    });
    return { open: open, sync: function () { if (cur) cur.text = ta.value; }, refresh: function () { if (cur) { ta.value = cur.text; gutter(); } }, ta: ta, current: function () { return cur && cur.path; } };
  }

  /* ---------------- widget ---------------- */
  function mount(host) {
    var cfg = REG[host.getAttribute("data-vlogrun")];
    if (!cfg) { host.textContent = "VlogRun: no configuration for " + host.getAttribute("data-vlogrun"); return; }
    var files = cfg.files.map(function (f) { return { path: f.path, src: f.src || f.path, hidden: !!f.hidden, text: f.text || null, orig: f.text || null }; });
    var exps = cfg.experiments, ex = exps[0], optVals = {};

    var seg = el("div", { class: "seg vr-seg", role: "group", "aria-label": "Experiments" });
    var about = el("p", { class: "simnote" });
    var ctl = el("div", { class: "controls vr-ctl" });
    var runBtn = el("button", { type: "button", class: "btn primary", text: "▶ Run" });
    var stopBtn = el("button", { type: "button", class: "btn", text: "Stop", disabled: true });
    var resetBtn = el("button", { type: "button", class: "btn", text: "Reset files", title: "Undo your edits to every file" });
    var status = el("span", { class: "sr-status muted", text: "Press Run: the first run downloads Icarus Verilog (about 1 MB)." });
    var cmd = el("code", { class: "vr-cmd" });
    var out = el("pre", { class: "vr-out", "aria-live": "polite" });
    var edHost = el("div", { class: "vr-editor" });
    var waveHost = el("div"), textHost = el("div", { class: "vr-texts" });
    [seg, about, ctl, el("div", { class: "sr-startrow" }, [runBtn, stopBtn, resetBtn, status]), el("div", { class: "vr-cmdrow" }, [cmd]), out, textHost, waveHost,
      el("details", { class: "sr-details vr-files", open: true }, [el("summary", { html: "Source files: edit anything, then press <b>Run</b> (Ctrl+Enter). Click an error line in the output to jump to it." }), edHost])
    ].forEach(function (n) { host.appendChild(n); });
    var ed = Editor(edHost, files), wave = WaveView(waveHost);

    // load sources
    var loaded = Promise.all(files.map(function (f) {
      if (f.text != null) return null;
      return fetch(cfg.base + f.src).then(function (r) {
        if (!r.ok) throw new Error(f.src + ": HTTP " + r.status);
        return r.text();
      }).then(function (t) { f.text = f.orig = t; });
    })).then(function () { ed.open(ex.file || firstShown()); }, function (e) { status.textContent = "Could not load the lab files (" + e.message + "). Open this page from a web server."; });
    function firstShown() { var f = files.filter(function (x) { return !x.hidden; })[0]; return f && f.path; }

    function choose(e) {
      ex = e;
      Array.prototype.forEach.call(seg.children, function (b, k) { b.setAttribute("aria-pressed", String(exps[k] === e)); });
      about.innerHTML = e.about || "";
      ctl.innerHTML = ""; optVals = {};
      (e.opts || []).forEach(function (o, k) {
        var key = k, input;
        optVals[key] = o.value;
        if (o.choices) {
          input = el("select", {}, o.choices.map(function (c) { var op = el("option", { value: c[1], text: c[0] }); if (c[1] === o.value) op.selected = true; return op; }));
          input.addEventListener("change", function () { optVals[key] = input.value; showCmd(); });
        } else if (o.kind === "flag" || o.kind === "defflag") {
          input = el("input", { type: "checkbox" }); input.checked = !!o.value;
          input.addEventListener("change", function () { optVals[key] = input.checked; showCmd(); });
        } else {
          input = el("input", { type: "number", value: o.value, min: o.min, max: o.max, step: o.step || 1 });
          input.addEventListener("input", function () { optVals[key] = input.value; showCmd(); });
        }
        var box = o.kind === "flag" || o.kind === "defflag";
        ctl.appendChild(el("label", { class: box ? "vr-flag" : "" }, box ? [input, " " + o.label] : [o.label, input]));
      });
      if (e.file && files.some(function (f) { return f.path === e.file && f.text != null; })) ed.open(e.file);
      showCmd();
    }
    exps.forEach(function (e) { seg.appendChild(el("button", { type: "button", text: e.name, onclick: function () { choose(e); } })); });

    function request() {
      var defines = Object.assign({}, ex.defines || {}), plus = (ex.plusargs || []).slice();
      (ex.opts || []).forEach(function (o, k) {
        var v = optVals[k];
        if (o.kind === "define") { if (v) defines[v] = true; }
        else if (o.kind === "defflag") { if (v) defines[o.name] = true; }
        else if (o.kind === "flag") { if (v) plus.push("+" + o.name); }
        else if (v !== "" && v != null) plus.push("+" + o.name + "=" + v);
      });
      return { defines: defines, plusargs: plus };
    }
    function incDirs() { return (cfg.includeDirs || []).concat(ex.includeDirs || []); }
    function showCmd() {
      var r = request(), g = ex.generation || "2012";
      cmd.textContent = "iverilog -g" + g + incDirs().map(function (d) { return " -I" + d; }).join("") + Object.keys(r.defines).map(function (d) { return " -D" + d + (r.defines[d] === true ? "" : "=" + r.defines[d]); }).join("") +
        (ex.top ? " -s " + ex.top : "") + " -o sim.vvp " + ex.sources.join(" ") + "  &&  vvp -n sim.vvp" + (r.plusargs.length ? " " + r.plusargs.join(" ") : "");
    }

    // output
    var lines = [], seenErr = {}, hidden = 0;
    function addLine(text, stream) {
      if (stream === "err" && /(sorry|warning)/i.test(text)) {
        if (seenErr[text]) { hidden++; return; }
        seenErr[text] = 1;
      }
      var cls = stream === "err" ? (/(sorry|warning)/i.test(text) ? "w" : "e") : /^\s*(PASS|\*\*\* PASS)/.test(text) ? "ok" : /\b(FAIL|ERROR|Error|error|mismatch|MISMATCH)\b/.test(text) ? "e" : /warning/i.test(text) ? "w" : "";
      var m = /^([\w./-]+\.s?vh?):(\d+):/.exec(text);
      var span = el("span", { class: cls + (m ? " vr-link" : "") , text: text + "\n" });
      if (m) span.addEventListener("click", function () { if (!ed.open(m[1], +m[2])) { var f = files.filter(function (x) { return x.path.split("/").pop() === m[1].split("/").pop(); })[0]; if (f) ed.open(f.path, +m[2]); } });
      lines.push(span);
      if (lines.length <= 4000) out.appendChild(span);
      else if (lines.length === 4001) out.appendChild(el("span", { class: "w", text: "… output truncated in this view …\n" }));
    }

    function showText(path, text) {
      var all = text.split("\n"), N = 300, url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
      textHost.appendChild(el("details", { class: "sr-details vr-text" }, [
        el("summary", { html: "<code>" + path + "</code> written by the simulation (" + all.length + " lines" + (all.length > N ? ", first " + N + " shown" : "") + ")" }),
        el("pre", { class: "vr-out", text: all.slice(0, N).join("\n") }),
        el("a", { class: "btn", href: url, download: path.split("/").pop(), text: "Download " + path.split("/").pop() })
      ]));
    }
    var worker = null, timer = null, t0 = 0;
    function stop(msg) {
      if (worker) { worker.terminate(); worker = null; }
      clearTimeout(timer); runBtn.disabled = false; stopBtn.disabled = true;
      if (msg) { status.textContent = msg; addLine(msg, "err"); }
    }
    function run() {
      ed.sync();
      if (files.some(function (f) { return f.text == null; })) { status.textContent = "Lab files are still loading…"; return; }
      if (worker) return;
      out.innerHTML = ""; lines = []; seenErr = {}; hidden = 0; wave.hide(); textHost.innerHTML = "";
      runBtn.disabled = true; stopBtn.disabled = false; t0 = performance.now();
      status.textContent = "Loading Icarus Verilog…" + (ex.slow ? " (" + ex.slow + ")" : "");
      var r = request(), times = [];
      worker = new Worker(WORKER, { type: "module" });
      worker.onmessage = function (ev) {
        var m = ev.data;
        if (m.kind === "line") addLine(m.text, m.stream);
        else if (m.kind === "stage") { times.push(m.stage + " " + Math.round(m.ms) + " ms"); status.textContent = times.join(", "); }
        else if (m.kind === "error") { stop(); status.textContent = "Engine error: " + m.message; addLine("Engine error: " + m.message, "err"); }
        else if (m.kind === "done") {
          stop();
          var msg = m.success ? "Done" : m.stage === "run" ? "Simulation exited with code " + m.exitCode : "Stopped at " + m.stage + " (see the messages above)";
          status.textContent = msg + " · " + times.join(", ");
          if (hidden) addLine("(" + hidden + " repeated warning" + (hidden > 1 ? "s" : "") + " not shown)", "out");
          (ex.texts || []).forEach(function (t) { if (m.artifacts[t] != null) showText(t, m.artifacts[t]); });
          if (ex.vcd && m.artifacts[ex.vcd]) wave.setData(m.artifacts[ex.vcd], ex.wave, ex.view);
        }
      };
      worker.onerror = function (e) { stop("Worker failed to start: " + (e.message || "this browser may not support module workers")); };
      worker.postMessage({
        files: files.map(function (f) { return { path: f.path, data: f.text }; }),
        sources: ex.sources, top: ex.top, generation: ex.generation || "2012",
        defines: r.defines, plusargs: r.plusargs, dirs: cfg.dirs || [], includeDirs: incDirs(),
        artifacts: (ex.vcd ? [ex.vcd] : []).concat(ex.texts || [])
      });
      var lim = (ex.timeout || TIMEOUT_MS / 1000) * 1000;
      timer = setTimeout(function () { stop("Stopped after " + lim / 1000 + " s. Does the testbench call $finish? Lower the cycle count or add a timeout."); }, lim);
    }
    runBtn.addEventListener("click", run);
    stopBtn.addEventListener("click", function () { stop("Stopped."); });
    resetBtn.addEventListener("click", function () {
      if (files.some(function (f) { return f.dirty; }) && !confirm("Undo your edits to every file?")) return;
      files.forEach(function (f) { f.text = f.orig; f.dirty = false; }); ed.refresh();
    });
    host.addEventListener("keydown", function (ev) { if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); run(); } });
    choose(ex);
    loaded.then(function () { if (ex.file) ed.open(ex.file); });
  }

  function init() { Array.prototype.forEach.call(document.querySelectorAll("[data-vlogrun]"), mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  global.VlogRun = { register: register, parseVCD: parseVCD };
})(window);
