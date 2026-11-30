/* Fabrication · CMOS process-flow explorer. Steps through the 16-mask twin-well CMOS flow and three
   process options. Each step morphs the wafer cross-section from the previous one, rains implant ions
   where an implant happens, and lists the recipe, the reason for the step and the masks used so far.
   Data: window.FAB_FLOW from flow-data.js. Keys while on screen: ← → step, space play/pause. */
(function () {
  "use strict";
  var SX = 7.8, SY = 11.64, Y0 = 14, NPTS = 180, NS = "http://www.w3.org/2000/svg";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function toXY(flat) { var p = []; for (var i = 0; i < flat.length; i += 2) p.push([flat[i] * SX, (flat[i + 1] - Y0) * SY]); return p; }
  function resample(p, n) {
    var L = [0], i, j = 0, out = [];
    for (i = 1; i <= p.length; i++) { var a = p[i - 1], b = p[i % p.length]; L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    var tot = L[L.length - 1] || 1;
    for (var k = 0; k < n; k++) {
      var t = k / n * tot;
      while (j < p.length - 1 && L[j + 1] < t) j++;
      var A = p[j], B = p[(j + 1) % p.length], seg = (L[j + 1] - L[j]) || 1, u = (t - L[j]) / seg;
      out.push([A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]);
    }
    return out;
  }
  function dOf(p) { return "M" + p.map(function (q) { return q[0].toFixed(2) + " " + q[1].toFixed(2); }).join("L") + "Z"; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function lum(h) { var n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
  function inside(x, y, p) {
    var c = false;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) {
      var xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi) c = !c;
    }
    return c;
  }
  function topAt(shapes) { // highest surface (smallest y) at each half-unit of x, for the falling ions
    var xs = [];
    for (var i = 0; i <= 200; i++) {
      var x = i / 2, best = 60;
      shapes.forEach(function (s) {
        var f = s[2];
        for (var k = 0; k < f.length; k += 2) {
          var k2 = (k + 2) % f.length, x1 = f[k], y1 = f[k + 1], x2 = f[k2], y2 = f[k2 + 1];
          if ((x1 <= x && x <= x2) || (x2 <= x && x <= x1)) {
            var y = x1 === x2 ? Math.min(y1, y2) : y1 + (y2 - y1) * (x - x1) / (x2 - x1);
            if (y < best) best = y;
          }
        }
      });
      xs.push(best);
    }
    return xs;
  }

  function init(root) {
    var D = window.FAB_FLOW, el = UI.el;
    if (!D) return;
    var track = 0, step = 0, playing = null, cur = new Map(), anim = 0, ionRaf = 0;

    var tabs = el("div", { class: "seg fx-tabs", role: "group", "aria-label": "Process flow" });
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 780 535"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Wafer cross-section");
    var gShapes = document.createElementNS(NS, "g"), gIons = document.createElementNS(NS, "g"), gLabels = document.createElementNS(NS, "g");
    svg.appendChild(gShapes); svg.appendChild(gIons); svg.appendChild(gLabels);
    var ionLab = el("div", { class: "fx-ionlabel" });
    var stage = el("div", { class: "fx-stage" }, [svg, ionLab]);
    var tip = el("div", { class: "fx-tip" });
    var bPrev = el("button", { type: "button", class: "btn", text: "◀ Prev" });
    var bPlay = el("button", { type: "button", class: "btn primary", text: "▶ Play" });
    var bNext = el("button", { type: "button", class: "btn", text: "Next ▶" });
    var cbLbl = el("input", { type: "checkbox", checked: true });
    var count = el("span", { class: "fx-count" });
    var ctrl = el("div", { class: "fx-ctrl" }, [bPrev, bPlay, bNext, el("label", { class: "fx-chk" }, [cbLbl, " Labels"]), count]);
    var tl = el("div", { class: "fx-tl" });
    var stag = el("div", { class: "fx-stag" }), title = el("h4", { class: "fx-title" });
    var recipe = el("ul"), why = el("ul", { class: "why" }), mats = el("div", { class: "fx-mats" });
    var maskLbl = el("div", { class: "fx-h" }), masks = el("div", { class: "fx-masks" }), notes = el("p", { class: "fx-notes" });
    var side = el("div", { class: "fx-side", "aria-live": "polite" }, [stag, title,
      el("div", { class: "fx-h", text: "Process" }), recipe,
      el("div", { class: "fx-h why", text: "Why it matters" }), why,
      el("div", { class: "fx-h", text: "Materials in this cross-section" }), mats,
      maskLbl, masks, notes]);
    root.appendChild(tabs);
    root.appendChild(el("div", { class: "fx-grid" }, [el("div", {}, [stage, ctrl, tl]), side]));
    root.appendChild(el("p", { class: "simnote", text: "Schematic cross-sections, not to scale: vertical sizes are exaggerated so thin films stay visible. The numbers are typical of a late-1990s 0.25 µm process. Hover over a layer to name it." }));
    document.body.appendChild(tip);

    function steps() { return D.tracks[track].steps; }
    function buildTabs() {
      tabs.innerHTML = "";
      D.tracks.forEach(function (t, i) {
        var b = el("button", { type: "button", "aria-pressed": String(i === track), text: t.name + " · " + t.steps.length });
        b.addEventListener("click", function () {
          stop(); track = i; cur.forEach(function (o) { o.el.remove(); }); cur.clear();
          buildTabs(); buildTL(); go(0, true);
        });
        tabs.appendChild(b);
      });
    }
    function buildTL() {
      tl.innerHTML = ""; var last = null, dots = null;
      steps().forEach(function (s, i) {
        if (s.module !== last) {
          dots = el("div", { class: "dots" });
          tl.appendChild(el("div", { class: "mod" }, [el("span", { text: s.module }), dots]));
          last = s.module;
        }
        var b = el("button", { type: "button", text: String(i + 1), title: s.title.replace(/<[^>]+>/g, "") });
        b.addEventListener("click", function () { stop(); go(i); });
        dots.appendChild(b);
      });
    }

    function go(i, instant) {
      var ss = steps(); step = Math.max(0, Math.min(ss.length - 1, i));
      var s = ss[step], prev = step > 0 ? ss[step - 1] : null;
      stag.textContent = s.module; title.innerHTML = s.title;
      recipe.innerHTML = s.recipe.map(function (r) { return "<li>" + r + "</li>"; }).join("");
      why.innerHTML = s.bullets.map(function (r) { return "<li>" + r + "</li>"; }).join("");
      notes.innerHTML = s.notes || "";
      var prevMats = new Set(prev ? prev.shapes.map(function (x) { return x[1]; }) : []), ms = [];
      s.shapes.forEach(function (x) { if (ms.indexOf(x[1]) < 0) ms.push(x[1]); });
      mats.innerHTML = ms.map(function (m) {
        return '<span class="fx-chip' + (prev && !prevMats.has(m) ? " new" : "") + '"><i style="background:' + D.mat[m].fill + '"></i>' + D.mat[m].name + "</span>";
      }).join("");
      var used = new Set(s.used), cm = new Set(s.mask), mh = "";
      for (var k = 1; k <= 16; k++) mh += '<b class="' + (cm.has(k) ? "c" : used.has(k) ? "u" : "") + '" title="Mask #' + k + '">' + k + "</b>";
      masks.innerHTML = mh;
      maskLbl.textContent = "Masks used: " + (used.size ? Math.max.apply(null, Array.from(used)) : 0) + " of 16";
      count.textContent = "Step " + (step + 1) + " of " + ss.length;
      tl.querySelectorAll("button").forEach(function (b, n) { b.className = n === step ? "cur" : n < step ? "done" : ""; });

      // morph the cross-section
      var target = new Map(), from = new Map(), order = [];
      s.shapes.forEach(function (x) { target.set(x[0], { mat: x[1], pts: resample(toXY(x[2]), NPTS) }); });
      cur.forEach(function (o, k) { from.set(k, o.pts); });
      target.forEach(function (t, name) {
        var o = cur.get(name);
        if (!o) {
          var p = document.createElementNS(NS, "path");
          p.setAttribute("class", "sh"); p.style.opacity = 0;
          p.addEventListener("mousemove", function (ev) { showTip(ev, p.dataset.m); });
          p.addEventListener("mouseleave", function () { tip.style.opacity = 0; });
          o = { el: p, pts: t.pts, isNew: true }; cur.set(name, o);
          requestAnimationFrame(function () { requestAnimationFrame(function () { o.el.style.opacity = 1; }); });
        } else o.isNew = false;
        o.el.dataset.m = D.mat[t.mat].name; o.el.style.fill = D.mat[t.mat].fill; o.el.style.stroke = D.mat[t.mat].line;
        o.target = t.pts; if (o.isNew) o.el.setAttribute("d", dOf(t.pts));
        order.push(o.el);
      });
      cur.forEach(function (o, name) {
        if (!target.has(name)) { o.el.style.opacity = 0; var gone = o.el; setTimeout(function () { gone.remove(); }, 650); cur.delete(name); }
      });
      order.forEach(function (e) { gShapes.appendChild(e); });
      cancelAnimationFrame(anim);
      var t0 = performance.now(), dur = instant || reduce ? 1 : 950;
      function tick(now) {
        var u = ease(Math.min(1, (now - t0) / dur));
        cur.forEach(function (o, name) {
          if (o.isNew) return;
          var a = from.get(name) || o.target;
          var p = a.map(function (q, n) { return [q[0] + (o.target[n][0] - q[0]) * u, q[1] + (o.target[n][1] - q[1]) * u]; });
          o.pts = p; o.el.setAttribute("d", dOf(p));
        });
        if (u < 1) anim = requestAnimationFrame(tick); else cur.forEach(function (o) { o.pts = o.target; });
      }
      anim = requestAnimationFrame(tick);

      // labels, dark or light depending on the layer under them
      gLabels.innerHTML = "";
      if (cbLbl.checked) s.labels.forEach(function (l) {
        var x = l[1], y = l[2], hit = null;
        s.shapes.forEach(function (sh) {
          var poly = []; for (var n = 0; n < sh[2].length; n += 2) poly.push([sh[2][n], sh[2][n + 1]]);
          if (inside(x, y, poly)) hit = sh;
        });
        var fill = !hit ? "#1b1d2a" : (lum(D.mat[hit[1]].fill) > 0.55 ? "#1b1d2a" : "#ffffff");
        var t = document.createElementNS(NS, "text");
        t.setAttribute("class", "lbl"); t.setAttribute("x", x * SX); t.setAttribute("y", (y - Y0) * SY + 4.5);
        t.setAttribute("text-anchor", "middle"); t.setAttribute("fill", fill); t.innerHTML = l[0]; t.style.opacity = 0;
        gLabels.appendChild(t);
        setTimeout(function () { t.style.opacity = 1; }, instant ? 0 : 550);
      });
      ions(s);
    }

    function showTip(ev, txt) { tip.textContent = txt; tip.style.left = (ev.clientX + 14) + "px"; tip.style.top = (ev.clientY + 12) + "px"; tip.style.opacity = 1; }

    function ions(s) {
      gIons.innerHTML = ""; cancelAnimationFrame(ionRaf);
      if (!s.arrows) { ionLab.style.opacity = 0; return; }
      var a = s.arrows, col = D.mat[a.mat].fill, top = topAt(s.shapes), P = [];
      ionLab.innerHTML = a.label; ionLab.style.color = D.mat[a.mat].line; ionLab.style.opacity = 1;
      function spawn(p) { p.x = a.x0 + Math.random() * (a.x1 - a.x0); p.y = 14 + Math.random() * 4; p.v = 0.09 + Math.random() * 0.05; p.stop = top[Math.round(p.x * 2)] + 0.4 + Math.random() * 2.2; p.life = 0; }
      for (var i = 0; i < Math.round((a.x1 - a.x0) * 0.9); i++) {
        var c = document.createElementNS(NS, "circle"); c.setAttribute("r", 2.6); c.setAttribute("fill", col); gIons.appendChild(c);
        var p = { c: c }; spawn(p); p.y = 14 + Math.random() * (p.stop - 14); P.push(p);
      }
      if (reduce) { P.forEach(function (p) { p.c.setAttribute("cx", p.x * SX); p.c.setAttribute("cy", (p.stop - Y0) * SY); }); return; }
      function tick() {
        P.forEach(function (p) {
          if (p.y < p.stop) { p.y = Math.min(p.stop, p.y + p.v * 2.2); p.c.setAttribute("opacity", 1); }
          else { p.life++; p.c.setAttribute("opacity", Math.max(0, 1 - p.life / 40)); if (p.life > 40) spawn(p); }
          p.c.setAttribute("cx", p.x * SX); p.c.setAttribute("cy", (p.y - Y0) * SY);
        });
        ionRaf = requestAnimationFrame(tick);
      }
      ionRaf = requestAnimationFrame(tick);
    }

    function stop() { if (playing) { clearInterval(playing); playing = null; bPlay.textContent = "▶ Play"; } }
    function play() {
      if (playing) return stop();
      var n = steps().length; if (step >= n - 1) go(0);
      bPlay.textContent = "❚❚ Pause";
      playing = setInterval(function () { if (step >= steps().length - 1) return stop(); go(step + 1); }, 3400);
    }
    bPlay.addEventListener("click", play);
    bPrev.addEventListener("click", function () { stop(); go(step - 1); });
    bNext.addEventListener("click", function () { stop(); go(step + 1); });
    cbLbl.addEventListener("change", function () { go(step, true); });
    UI.keys(root, {
      arrowright: function () { stop(); go(step + 1); },
      arrowleft: function () { stop(); go(step - 1); },
      " ": play
    });
    UI.onVisible(root, function (v) { if (!v) stop(); });

    buildTabs(); buildTL(); go(0, true);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="fabflow"]').forEach(init);
  });
})();
