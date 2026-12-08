/* F02 · Signals and variables: step through a clocked process one line at a time. A signal assignment only schedules
   a value, which the signal takes when the process suspends; a variable changes at once. */
(function () {
  "use strict";
  var el = UI.el;
  // each line: text, and run(state) where state = {cur: values now, next: scheduled values}
  var PROGS = {
    sig: { name: "two signals", names: ["s", "q"], vars: [], head: ["process (clk)", "begin", "  if rising_edge(clk) then"],
      lines: [["    s <= d;", function (x) { x.next.s = x.cur.d; }], ["    q <= s;", function (x) { x.next.q = x.cur.s; }]],
      hw: "Two flip-flops in a row: <code>q <= s</code> reads the old <code>s</code>. Swapping the two lines changes nothing." },
    vari: { name: "a variable", names: ["v", "q"], vars: ["v"], head: ["process (clk)", "  variable v : std_logic;", "begin", "  if rising_edge(clk) then"],
      lines: [["    v := d;", function (x) { x.cur.v = x.cur.d; }], ["    q <= v;", function (x) { x.next.q = x.cur.v; }]],
      hw: "One flip-flop: <code>v</code> already has its new value when the next line reads it, so <code>q</code> gets <code>d</code>." },
    swap: { name: "a variable, read first", names: ["v", "q"], vars: ["v"], head: ["process (clk)", "  variable v : std_logic;", "begin", "  if rising_edge(clk) then"],
      lines: [["    q <= v;", function (x) { x.next.q = x.cur.v; }], ["    v := d;", function (x) { x.cur.v = x.cur.d; }]],
      hw: "Two flip-flops again: <code>v</code> is read before it is written, so it must remember its value from the last clock. With variables, the order of the lines matters." },
    last: { name: "last one wins", names: ["q"], vars: [], head: ["process (clk)", "begin", "  if rising_edge(clk) then"],
      lines: [["    q <= '0';", function (x) { x.next.q = "0"; }], ["    if d = '1' then q <= '1'; end if;", function (x) { if (x.cur.d === "1") x.next.q = "1"; }]],
      hw: "One flip-flop. The first line is a default; a later assignment in the same process replaces it, and <code>q</code> never shows a short <code>'0'</code>." }
  };
  function init(root) {
    var P = PROGS.sig, x, pc, edges, hist;
    var code = el("pre", { class: "mini sv-code" }), state = el("div"), note = el("div");
    var dbtn = UI.bit({ label: "d", value: 1, key: "d", onchange: function (v) { x.cur.d = String(v); render(); } });
    function reset() {
      x = { cur: { d: String(dbtn.get()) }, next: {} }; P.names.forEach(function (n) { x.cur[n] = "U"; });
      pc = -1; edges = 0; hist = []; render();
    }
    function step() {
      if (pc === -1) pc = 0;                                     // the clock edge wakes the process
      else if (pc < P.lines.length) { P.lines[pc][1](x); pc++; }
      else {
        Object.keys(x.next).forEach(function (n) { x.cur[n] = x.next[n]; });
        x.next = {}; pc = -1; edges++;
        hist.push([x.cur.d].concat(P.names.map(function (n) { return x.cur[n]; }))); if (hist.length > 6) hist.shift();
      }
      render();
    }
    function render() {
      var L = P.head.map(function (t) { return [t, false]; });
      P.lines.forEach(function (l, i) { L.push([l[0], pc === i]); });
      L.push(["  end if;", false]); L.push(["end process;", pc === P.lines.length]);
      code.innerHTML = L.map(function (l) { return '<span class="sv-l' + (l[1] ? " on" : "") + '">' + l[0].replace(/</g, "&lt;") + "</span>"; }).join("");
      state.innerHTML = '<table><tr><th>name</th><th>value now</th><th>scheduled</th></tr><tr><td><code>d</code></td><td><b>' + x.cur.d + "</b></td><td></td></tr>" +
        P.names.map(function (n) { var v = P.vars.indexOf(n) >= 0; return "<tr><td><code>" + n + "</code> " + (v ? "(variable)" : "(signal)") + "</td><td><b>" + x.cur[n] + "</b></td><td>" + (v ? "none: it changes at once" : x.next[n] !== undefined ? '<b class="sv-sch">' + x.next[n] + "</b>" : "") + "</td></tr>"; }).join("") + "</table>" +
        (hist.length ? '<p class="simnote">After each edge: ' + hist.map(function (h, i) { return "<code>d=" + h[0] + " " + P.names.map(function (n, k) { return n + "=" + h[k + 1]; }).join(" ") + "</code>"; }).join(" → ") + "</p>" : "");
      note.innerHTML = '<div class="verdict ok">' + (pc === -1 ? (edges ? "The process has suspended, and every scheduled value has become the value now. " : "The process is waiting for a clock edge. ") : pc < P.lines.length ? "Next: the highlighted line. " : "Next: the process suspends, and all scheduled values take effect together. ") +
        (edges >= 2 ? "<b>In hardware:</b> " + P.hw : "") + "</div>";
      go.textContent = pc === -1 ? "Clock edge ↑" : pc < P.lines.length ? "Run this line" : "End of the process";
    }
    var go = el("button", { type: "button", class: "btn primary", onclick: step });
    root.appendChild(el("div", { class: "simbar" }, [UI.seg(Object.keys(PROGS).map(function (k) { return [k, PROGS[k].name]; }), "sig", function (v) { P = PROGS[v]; reset(); })]));
    root.appendChild(el("div", { class: "simbar" }, [dbtn, go, el("button", { type: "button", class: "btn", text: "Whole clock", onclick: function () { do { step(); } while (pc !== -1); } }), el("button", { type: "button", class: "btn", text: "Reset", onclick: reset })]));
    root.appendChild(el("div", { class: "tr-cols" }, [code, state])); root.appendChild(note);
    reset();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="sigvar"]').forEach(init); });
})();
