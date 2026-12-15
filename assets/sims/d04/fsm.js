/* D04 · FSM state-diagram animator. The lab's four machines (1011 Moore, 1011 Mealy,
   vending machine, traffic light) as live state diagrams: apply inputs, clock the
   machine, watch the transition taken, the outputs and a waveform. The two 1011
   detectors always run side by side so the Moore/Mealy output timing can be compared. */
(function () {
  "use strict";
  var el = UI.el;
  var NS = "http://www.w3.org/2000/svg";
  var R = 30;

  /* ------------------------------------------------------------------ machines */
  function seqNext(kind, ov, s, din) {
    if (kind === "moore") {
      switch (s) {
        case "S0": return din ? "S1" : "S0";
        case "S1": return din ? "S1" : "S10";
        case "S10": return din ? "S101" : "S0";
        case "S101": return din ? "S1011" : "S10";
        case "S1011": return din ? "S1" : ov ? "S10" : "S0";
      }
    } else {
      switch (s) {
        case "S0": return din ? "S1" : "S0";
        case "S1": return din ? "S1" : "S10";
        case "S10": return din ? "S101" : "S0";
        case "S101": return din ? (ov ? "S1" : "S0") : "S10";
      }
    }
    return "S0";
  }
  function mealyDet(s, din) { return s === "S101" && din ? 1 : 0; }

  var MACH = {
    moore: {
      name: "1011 detector, Moore", reset: "S0", w: 620, h: 215,
      states: [["S0", 70, 110, "det=0"], ["S1", 190, 110, "det=0"], ["S10", 310, 110, "det=0"], ["S101", 430, 110, "det=0"], ["S1011", 550, 110, "det=1"]],
      inputs: [[0, "0"], [1, "1"]],
      loops: { S0: "up", S1: "up" },
      bends: { "S10>S0": -60, "S101>S10": -38, "S1011>S1": 95, "S1011>S10": -60, "S1011>S0": -125 },
      label: function (a, ins) { return ins.join(","); },
      next: function (c, din, o) { return { to: seqNext("moore", o.ov, c.s, din) }; },
      code: function (o) {
        return ["always_ff @(posedge clk or negedge rst_n)", "  if (!rst_n) state <= S0;", "  else        state <= state_d;", "",
          "always_comb begin", "  state_d = state;", "  unique case (state)",
          "    S0:    if (din) state_d = S1;    else state_d = S0;", "    S1:    if (din) state_d = S1;    else state_d = S10;",
          "    S10:   if (din) state_d = S101;  else state_d = S0;", "    S101:  if (din) state_d = S1011; else state_d = S10;",
          "    S1011: if (din) state_d = S1;    else state_d = " + (o.ov ? "S10;   <span class='c'>// overlap</span>" : "S0;    <span class='c'>// no overlap</span>"),
          "    default: state_d = S0;", "  endcase", "end", "", "assign det = (state == S1011);   <span class='c'>// Moore: state only</span>"];
      },
      codeLine: { S0: 7, S1: 8, S10: 9, S101: 10, S1011: 11 }
    },
    mealy: {
      name: "1011 detector, Mealy", reset: "S0", w: 620, h: 215,
      states: [["S0", 90, 110], ["S1", 240, 110], ["S10", 390, 110], ["S101", 540, 110]],
      inputs: [[0, "0"], [1, "1"]],
      loops: { S0: "up", S1: "up" },
      bends: { "S10>S0": -60, "S101>S10": -38, "S101>S1": 95, "S101>S0": -125 },
      label: function (a, ins) { return ins.map(function (i) { return i + "/" + mealyDet(a, i); }).join(", "); },
      next: function (c, din, o) { return { to: seqNext("mealy", o.ov, c.s, din) }; },
      code: function (o) {
        return ["always_comb begin", "  state_d = state;", "  det     = 1'b0;            <span class='c'>// defaults first</span>", "  unique case (state)",
          "    S0:   if (din) state_d = S1;   else state_d = S0;", "    S1:   if (din) state_d = S1;   else state_d = S10;",
          "    S10:  if (din) state_d = S101; else state_d = S0;",
          "    S101: if (din) begin det = 1'b1; state_d = " + (o.ov ? "S1; end   <span class='c'>// overlap</span>" : "S0; end   <span class='c'>// no overlap</span>"),
          "          else     state_d = S10;", "    default: state_d = S0;", "  endcase", "end   <span class='c'>// Mealy: det depends on state AND din</span>"];
      },
      codeLine: { S0: 4, S1: 5, S10: 6, S101: 7 }
    },
    vending: {
      name: "Vending machine (Moore)", reset: "IDLE", w: 600, h: 315,
      states: [["IDLE", 115, 155, "Rs 0"], ["HAVE5", 290, 65, "Rs 5"], ["HAVE10", 290, 245, "Rs 10"], ["VEND", 520, 65, "vend"], ["VEND_CHG", 520, 245, "vend+chg"]],
      inputs: [[0, "none"], [5, "Rs 5"], [10, "Rs 10"]],
      loops: { IDLE: "left", HAVE5: "up", HAVE10: "down" },
      bends: { "VEND>IDLE": 0, "VEND_CHG>IDLE": 0, "VEND_CHG>HAVE5": 0, "VEND>HAVE10": 26, "HAVE10>VEND": 26 },
      label: function (a, ins) { return ins.map(function (i) { return i === 0 ? "none" : String(i); }).join(","); },
      next: function (c, coin) {
        var credit = { IDLE: 0, HAVE5: 5, HAVE10: 10, VEND: 0, VEND_CHG: 0 }[c.s] + coin;
        return { to: credit >= 20 ? "VEND_CHG" : credit >= 15 ? "VEND" : credit === 10 ? "HAVE10" : credit === 5 ? "HAVE5" : "IDLE" };
      },
      code: function () {
        return ["always_comb begin", "  state_d = state;", "  unique case (state)",
          "    IDLE, VEND, VEND_CHG: case (coin)", "      COIN_5:  state_d = HAVE5;", "      COIN_10: state_d = HAVE10;", "      default: state_d = IDLE;  endcase",
          "    HAVE5:  case (coin)", "      COIN_5:  state_d = HAVE10;", "      COIN_10: state_d = VEND;      <span class='c'>// 5 + 10</span>", "      default: state_d = HAVE5; endcase",
          "    HAVE10: case (coin)", "      COIN_5:  state_d = VEND;      <span class='c'>// 10 + 5</span>", "      COIN_10: state_d = VEND_CHG;  <span class='c'>// 10 + 10</span>", "      default: state_d = HAVE10; endcase",
          "    default: state_d = IDLE;", "  endcase", "end", "assign vend   = (state == VEND) || (state == VEND_CHG);", "assign change = (state == VEND_CHG);"];
      },
      codeLine: { IDLE: 3, VEND: 3, VEND_CHG: 3, HAVE5: 7, HAVE10: 11 }
    },
    traffic: {
      name: "Traffic-light controller (Moore + timer)", reset: "HG", w: 600, h: 300,
      states: [["HG", 175, 85, "hw G · farm R"], ["HY", 425, 85, "hw Y · farm R"], ["FG", 425, 215, "hw R · farm G"], ["FY", 175, 215, "hw R · farm Y"]],
      inputs: null,
      loops: { HG: "up", HY: "up", FG: "down", FY: "down" },
      fixedEdges: [["HG", "HG", "else"], ["HG", "HY", "car && t ≥ 7"], ["HY", "HY", "t < 2"], ["HY", "FG", "t = 2"],
        ["FG", "FG", "car && t < 5"], ["FG", "FY", "!car || t ≥ 5"], ["FY", "FY", "t < 2"], ["FY", "HG", "t = 2"]],
      next: function (c, car) {
        var s = c.s, t = c.t, to = s;
        if (s === "HG" && car && t >= 7) to = "HY";
        else if (s === "HY" && t === 2) to = "FG";
        else if (s === "FG" && (!car || t >= 5)) to = "FY";
        else if (s === "FY" && t === 2) to = "HG";
        return { to: to, t: to !== s ? 0 : t + 1 };
      },
      code: function () {
        return ["always_comb begin   <span class='c'>// T_HW_MIN = 8, T_FARM_MAX = 6, T_YELLOW = 3</span>", "  state_d = state;", "  unique case (state)",
          "    HG: if (car &amp;&amp; timer &gt;= T_HW_MIN-1)     state_d = HY;", "    HY: if (timer == T_YELLOW-1)            state_d = FG;",
          "    FG: if (!car || timer &gt;= T_FARM_MAX-1)  state_d = FY;", "    FY: if (timer == T_YELLOW-1)            state_d = HG;",
          "    default:                                 state_d = HG;", "  endcase", "end", "<span class='c'>// timer is cleared on every state change</span>",
          "always_ff @(posedge clk or negedge rst_n)", "  if (!rst_n) begin state &lt;= HG; timer &lt;= '0; end", "  else begin", "    state &lt;= state_d;", "    timer &lt;= (state_d != state) ? '0 : timer + 1'b1;", "  end"];
      },
      codeLine: { HG: 3, HY: 4, FG: 5, FY: 6 }
    }
  };
  var LIGHTS = { HG: ["G", "R"], HY: ["Y", "R"], FG: ["R", "G"], FY: ["R", "Y"] };

  /* edges = [{from, to, label}] built from the next-state function */
  function edgesOf(m, o) {
    if (m.fixedEdges) return m.fixedEdges.map(function (e) { return { from: e[0], to: e[1], label: e[2] }; });
    var map = {}, list = [];
    m.states.forEach(function (st) {
      m.inputs.forEach(function (inp) {
        var to = m.next({ s: st[0], t: 0 }, inp[0], o).to, k = st[0] + ">" + to;
        if (!map[k]) { map[k] = { from: st[0], to: to, ins: [] }; list.push(map[k]); }
        map[k].ins.push(inp[0]);
      });
    });
    list.forEach(function (e) { e.label = m.label(e.from, e.ins); });
    return list;
  }

  /* ------------------------------------------------------------------ drawing */
  function svg(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }

  function draw(box, m, o, cur, taken) {
    var pos = {};
    m.states.forEach(function (s) { pos[s[0]] = { x: s[1], y: s[2], out: s[3] }; });
    var root = svg("svg", { viewBox: "0 0 " + m.w + " " + m.h, class: "fsmsvg", role: "img", "aria-label": m.name + " state diagram" });
    var defs = svg("defs");
    [["fa", "fsmarrow"], ["fa2", "fsmarrow act"]].forEach(function (d) {
      var mk = svg("marker", { id: d[0] + box.dataset.uid, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
      mk.appendChild(svg("path", { d: "M0,0L10,5L0,10z", class: d[1] }));
      defs.appendChild(mk);
    });
    root.appendChild(defs);
    var edges = edgesOf(m, o), keys = {};
    edges.forEach(function (e) { keys[e.from + ">" + e.to] = 1; });
    var labels = svg("g");

    edges.forEach(function (e) {
      var k = e.from + ">" + e.to, a = pos[e.from], b = pos[e.to], act = taken === k;
      var cls = "fsmedge" + (act ? " act" : ""), mk = "url(#" + (act ? "fa2" : "fa") + box.dataset.uid + ")";
      var lx, ly, path;
      if (e.from === e.to) {
        var dir = (m.loops && m.loops[e.from]) || "up";
        var ang = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[dir], sp = 0.45;
        var p1 = { x: a.x + R * Math.cos(ang - sp), y: a.y + R * Math.sin(ang - sp) };
        var p2 = { x: a.x + R * Math.cos(ang + sp), y: a.y + R * Math.sin(ang + sp) };
        var c1 = { x: a.x + (R + 42) * Math.cos(ang - 0.6), y: a.y + (R + 42) * Math.sin(ang - 0.6) };
        var c2 = { x: a.x + (R + 42) * Math.cos(ang + 0.6), y: a.y + (R + 42) * Math.sin(ang + 0.6) };
        path = "M" + p1.x + "," + p1.y + " C" + c1.x + "," + c1.y + " " + c2.x + "," + c2.y + " " + p2.x + "," + p2.y;
        lx = a.x + (R + 38) * Math.cos(ang); ly = a.y + (R + 38) * Math.sin(ang) + (dir === "up" ? -2 : dir === "down" ? 10 : 4);
        if (dir === "left") lx -= 10;
      } else {
        var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
        var rev = e.to + ">" + e.from, manual = m.bends && m.bends[k] != null;
        var bend = manual ? m.bends[k] : keys[rev] && !(m.bends && m.bends[rev] != null) ? 20 : 0;
        var c = { x: (a.x + b.x) / 2 + nx * bend, y: (a.y + b.y) / 2 + ny * bend };
        function edgePt(p, toward, extra) { var vx = toward.x - p.x, vy = toward.y - p.y, l = Math.hypot(vx, vy); return { x: p.x + vx / l * (R + extra), y: p.y + vy / l * (R + extra) }; }
        var s = edgePt(a, c, 0), t = edgePt(b, c, 1);
        path = "M" + s.x + "," + s.y + " Q" + c.x + "," + c.y + " " + t.x + "," + t.y;
        var mx = 0.25 * s.x + 0.5 * c.x + 0.25 * t.x, my = 0.25 * s.y + 0.5 * c.y + 0.25 * t.y;
        var side = bend === 0 ? 1 : Math.sign(bend);
        lx = mx + nx * 11 * side; ly = my + ny * 11 * side + 4;
      }
      root.appendChild(svg("path", { d: path, class: cls, "marker-end": mk }));
      labels.appendChild(svg("text", { x: lx, y: ly, class: "fsmlab" + (act ? " act" : ""), "text-anchor": "middle" }, e.label));
    });

    // reset arrow into the reset state
    var r0 = pos[m.reset];
    root.appendChild(svg("path", { d: "M" + (r0.x - R - 12) + "," + (r0.y + R + 26) + " L" + (r0.x - R * 0.74) + "," + (r0.y + R * 0.74), class: "fsmedge rst", "marker-end": "url(#fa" + box.dataset.uid + ")" }));
    root.appendChild(svg("text", { x: r0.x - R - 12, y: r0.y + R + 40, class: "fsmlab", "text-anchor": "middle" }, "rst_n"));

    m.states.forEach(function (st) {
      var on = st[0] === cur, g = svg("g", { class: "fsmstate" + (on ? " cur" : "") });
      g.appendChild(svg("circle", { cx: st[1], cy: st[2], r: R }));
      var long = st[0].length > 5;
      g.appendChild(svg("text", { x: st[1], y: st[2] + (st[3] ? -2 : 4), "text-anchor": "middle", class: "fsmname" + (long ? " small" : "") }, st[0]));
      if (st[3]) g.appendChild(svg("text", { x: st[1], y: st[2] + 12, "text-anchor": "middle", class: "fsmout" }, st[3].length > 8 ? "" : st[3]));
      if (st[3] && st[3].length > 8) { var left = st[1] < m.w / 2; g.appendChild(svg("text", { x: st[1] + (left ? -R - 8 : R + 8), y: st[2] + 4, "text-anchor": left ? "end" : "start", class: "fsmout" }, st[3])); }
      root.appendChild(g);
    });
    root.appendChild(labels);
    box.innerHTML = "";
    box.appendChild(root);
  }

  /* ------------------------------------------------------------------ widget */
  var uid = 0;
  function init(root) {
    var requested = new URLSearchParams(location.search).get("fsm");
    var mid = ["moore", "mealy", "vending", "traffic"].includes(requested) ? requested : "moore";
    var o = { ov: true };
    var c, cmp, hist, taken, auto = null;
    var diagram = el("div", { class: "fsmbox", "data-uid": String(++uid) });
    var codeBox = el("pre", { class: "mini vcodepre" });
    var stat = el("div", { class: "readout" });
    var note = el("div", { class: "verdict ok" });
    var canvas = el("canvas", { class: "wavecanvas" });
    var inBar = el("div", { class: "simbar" });
    var extra = el("div", { class: "simbar" });
    var lights = el("div", { class: "tlights" });

    function reset() {
      var m = MACH[mid];
      stopAuto();
      c = { s: m.reset, t: 0, car: 0 };
      cmp = { moore: "S0", mealy: "S0" };
      hist = []; taken = null;
      render("Reset: the state register is " + m.reset + ".");
    }

    /* one rising clock edge with input v */
    function clock(v) {
      var m = MACH[mid], from = c.s, row = { s: from, v: v };
      if (mid === "moore" || mid === "mealy") {
        row.detMealy = mealyDet(cmp.mealy, v);
        row.detMoore = cmp.moore === "S1011" ? 1 : 0;
        cmp.mealy = seqNext("mealy", o.ov, cmp.mealy, v);
        cmp.moore = seqNext("moore", o.ov, cmp.moore, v);
      }
      if (mid === "vending") { row.vend = from === "VEND" || from === "VEND_CHG" ? 1 : 0; row.chg = from === "VEND_CHG" ? 1 : 0; }
      if (mid === "traffic") { row.t = c.t; row.car = c.car; }
      var r = m.next(c, mid === "traffic" ? c.car : v, o);
      c.s = r.to; if (r.t != null) c.t = r.t;
      taken = from + ">" + r.to;
      hist.push(row);
      if (hist.length > 24) hist.shift();
      var msg = from + " → " + r.to;
      if (mid === "mealy" && row.detMealy) msg += ". det was 1 during this cycle: the Mealy output fired while din = 1 was still on the input.";
      else if (mid === "moore" && r.to === "S1011") msg += ". The Moore output det turns on now, for the whole next cycle.";
      else if (mid === "vending" && (r.to === "VEND" || r.to === "VEND_CHG")) msg += ". vend = 1 for one cycle" + (r.to === "VEND_CHG" ? " and Rs 5 change is returned." : ".");
      else if (mid === "traffic") msg += r.to !== from ? ". The timer is cleared." : " (timer = " + c.t + ")";
      render(msg);
    }

    function render(msg) {
      var m = MACH[mid];
      draw(diagram, m, o, c.s, taken);
      var lines = m.code(o), hl = m.codeLine[c.s];
      codeBox.innerHTML = lines.map(function (l, i) { return i === hl ? "<span class='hlline'>" + l + "</span>" : l; }).join("\n");
      var st = "<span>state = <b>" + c.s + "</b></span>";
      if (mid === "moore" || mid === "mealy") st += "<span>det (Moore) = <b>" + (cmp.moore === "S1011" ? 1 : 0) + "</b></span><span>det (Mealy) = <b>" + (cmp.mealy === "S101" ? "din (1 if the next bit is 1)" : "0") + "</b></span>";
      if (mid === "vending") st += "<span>credit = <b>Rs " + { IDLE: 0, HAVE5: 5, HAVE10: 10, VEND: 0, VEND_CHG: 0 }[c.s] + "</b></span><span>vend = <b>" + (c.s === "VEND" || c.s === "VEND_CHG" ? 1 : 0) + "</b></span><span>change = <b>" + (c.s === "VEND_CHG" ? 1 : 0) + "</b></span>";
      if (mid === "traffic") st += "<span>timer = <b>" + c.t + "</b></span><span>car = <b>" + c.car + "</b></span>";
      stat.innerHTML = st;
      note.innerHTML = msg || "";
      lights.hidden = mid !== "traffic";
      if (mid === "traffic") {
        var L = LIGHTS[c.s];
        lights.innerHTML = [["Highway", L[0]], ["Farm road", L[1]]].map(function (p) {
          return "<div class='tl'><b>" + p[0] + "</b><span class='lamp r" + (p[1] === "R" ? " on" : "") + "'></span><span class='lamp y" + (p[1] === "Y" ? " on" : "") + "'></span><span class='lamp g" + (p[1] === "G" ? " on" : "") + "'></span></div>";
        }).join("");
      }
      wave();
    }

    function wave() {
      var sig = [], H = hist.concat([{ s: c.s, v: null, cur: true, t: c.t, car: c.car,
        detMoore: cmp.moore === "S1011" ? 1 : 0, vend: c.s === "VEND" || c.s === "VEND_CHG" ? 1 : 0, chg: c.s === "VEND_CHG" ? 1 : 0 }]);
      var edges = H.map(function (x, i) { return i; }).slice(1);
      if (mid === "moore" || mid === "mealy") {
        sig.push({ name: "din", values: H.map(function (x) { return x.v == null ? 0 : x.v; }), color: Wave.css("--ink-2") });
        sig.push({ name: "state", bus: true, values: H.map(function (x) { return x.s; }) });
        sig.push({ name: "det Mealy", values: H.map(function (x) { return x.detMealy || 0; }), color: Wave.css("--analog") });
        sig.push({ name: "det Moore", values: H.map(function (x) { return x.detMoore || 0; }), color: Wave.css("--ok") });
      } else if (mid === "vending") {
        sig.push({ name: "coin", bus: true, values: H.map(function (x) { return x.v ? String(x.v) : "–"; }), color: Wave.css("--ink-2") });
        sig.push({ name: "state", bus: true, values: H.map(function (x) { return { IDLE: "IDLE", HAVE5: "H5", HAVE10: "H10", VEND: "V", VEND_CHG: "VC" }[x.s]; }) });
        sig.push({ name: "vend", values: H.map(function (x) { return x.vend || 0; }), color: Wave.css("--ok") });
        sig.push({ name: "change", values: H.map(function (x) { return x.chg || 0; }), color: Wave.css("--analog") });
      } else {
        sig.push({ name: "car", values: H.map(function (x) { return x.car || 0; }), color: Wave.css("--ink-2") });
        sig.push({ name: "state", bus: true, values: H.map(function (x) { return x.s; }) });
        sig.push({ name: "timer", bus: true, values: H.map(function (x) { return x.t; }), color: Wave.css("--ink-3") });
        sig.push({ name: "hw", bus: true, values: H.map(function (x) { return LIGHTS[x.s][0]; }), color: Wave.css("--ok") });
        sig.push({ name: "farm", bus: true, values: H.map(function (x) { return LIGHTS[x.s][1]; }), color: Wave.css("--analog") });
      }
      Wave.draw(canvas, sig, { capacity: 25, edges: edges, rowH: 30, labelW: 78 });
    }

    function stopAuto() { if (auto) { clearInterval(auto); auto = null; } if (runBtn) runBtn.textContent = runBtn.dataset.idle; }
    var runBtn = null;

    function buildInputs() {
      inBar.innerHTML = ""; extra.innerHTML = ""; runBtn = null;
      if (mid === "moore" || mid === "mealy") {
        inBar.appendChild(el("span", { class: "inlab", text: "din + clock:" }));
        inBar.appendChild(el("button", { type: "button", class: "btn small", text: "0", title: "Key: 0", onclick: function () { stopAuto(); clock(0); } }));
        inBar.appendChild(el("button", { type: "button", class: "btn small", text: "1", title: "Key: 1", onclick: function () { stopAuto(); clock(1); } }));
        var stream = el("input", { class: "search mono", value: "1011011010110", size: 18, "aria-label": "Bit stream" });
        inBar.appendChild(stream);
        runBtn = el("button", { type: "button", class: "btn small primary", text: "Play stream", "data-idle": "Play stream", onclick: function () {
          stopAuto();
          var bits = stream.value.replace(/[^01]/g, "").split("").map(Number), i = 0;
          auto = setInterval(function () { if (i >= bits.length) { stopAuto(); return; } clock(bits[i++]); }, 520);
          runBtn.textContent = "Playing…";
        } });
        inBar.appendChild(runBtn);
        var ov = el("input", { type: "checkbox" }); ov.checked = o.ov;
        ov.addEventListener("change", function () { o.ov = ov.checked; reset(); });
        extra.appendChild(el("label", { class: "optcheck" }, [ov, " Overlapping (1011011 gives two detections)"]));
      } else if (mid === "vending") {
        inBar.appendChild(el("span", { class: "inlab", text: "coin + clock:" }));
        MACH.vending.inputs.forEach(function (inp) {
          inBar.appendChild(el("button", { type: "button", class: "btn small", text: inp[1], onclick: function () { clock(inp[0]); } }));
        });
        extra.appendChild(el("span", { class: "muted", text: "Try 10 + 10 (change), 5 + 5 + 5, and a coin on the same cycle as a vend: it starts the next purchase. Waveform: H5 = HAVE5, H10 = HAVE10, V = VEND, VC = VEND_CHG." }));
      } else {
        var car = UI.bit({ label: "car waiting", value: c ? c.car : 0, onchange: function (v) { c.car = v; render("car = " + v + ": the next clock edge uses it."); } });
        inBar.appendChild(car);
        inBar.appendChild(el("button", { type: "button", class: "btn small", text: "Clock", onclick: function () { stopAuto(); clock(); } }));
        runBtn = el("button", { type: "button", class: "btn small primary", text: "Run", "data-idle": "Run", onclick: function () {
          if (auto) { stopAuto(); return; }
          auto = setInterval(function () { clock(); }, 450); runBtn.textContent = "Pause";
        } });
        inBar.appendChild(runBtn);
        extra.appendChild(el("span", { class: "muted", text: "Timing is scaled down: minimum highway green 8 clocks, maximum farm green 6, yellow 3 (the lab's parameters)." }));
      }
      inBar.appendChild(el("button", { type: "button", class: "btn small", text: "Reset", onclick: function () {
        reset();
        if (car) car.set(c.car, true);
      } }));
    }

    var mSeg = UI.seg([["moore", "1011 Moore"], ["mealy", "1011 Mealy"], ["vending", "Vending machine"], ["traffic", "Traffic light"]], mid, function (v) {
      stopAuto(); mid = v; reset(); buildInputs();
    });
    UI.keys(root, {
      "0": function () { if (mid === "moore" || mid === "mealy") { stopAuto(); clock(0); } },
      "1": function () { if (mid === "moore" || mid === "mealy") { stopAuto(); clock(1); } }
    });

    root.appendChild(el("div", { class: "simbar" }, [mSeg]));
    root.appendChild(inBar);
    root.appendChild(extra);
    root.appendChild(diagram);
    root.appendChild(lights);
    root.appendChild(stat);
    root.appendChild(note);
    root.appendChild(canvas);
    root.appendChild(codeBox);
    reset();
    buildInputs();
    window.addEventListener("resize", wave);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="fsm"]').forEach(init);
  });
})();
