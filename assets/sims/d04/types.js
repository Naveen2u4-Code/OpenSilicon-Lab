/* D04 · enum and packed-struct explorer. Pick a type from the lab, click bits or use
   the enum methods, and see how the named view and the raw bit vector are the same
   storage. Illegal enum codes, .name(), .next() and $cast behave as in a simulator. */
(function () {
  "use strict";
  var el = UI.el;

  var ENUMS = {
    coin_t: { w: 2, labels: [["COIN_NONE", 0], ["COIN_5", 1], ["COIN_10", 2]], src: "typedef enum logic [1:0] {\n  COIN_NONE = 2'b00,\n  COIN_5    = 2'b01,\n  COIN_10   = 2'b10\n} coin_t;" },
    light_t: { w: 2, labels: [["RED", 0], ["YELLOW", 1], ["GREEN", 2]], src: "typedef enum logic [1:0] {\n  RED    = 2'b00,\n  YELLOW = 2'b01,\n  GREEN  = 2'b10\n} light_t;" },
    state_t: { w: 3, labels: [["S0", 0], ["S1", 1], ["S10", 2], ["S101", 3], ["S1011", 4]], src: "typedef enum logic [2:0] {\n  S0, S1, S10, S101, S1011   // 0, 1, 2, 3, 4\n} state_t;" },
    onehot_t: { w: 4, labels: [["HG", 1], ["HY", 2], ["FG", 4], ["FY", 8]], src: "typedef enum logic [3:0] {     // one-hot, by hand\n  HG = 4'b0001, HY = 4'b0010,\n  FG = 4'b0100, FY = 4'b1000\n} state_t;" }
  };
  var STRUCTS = {
    lights_t: { fields: [["hw", 2, "light_t"], ["farm", 2, "light_t"]], src: "typedef struct packed {\n  light_t hw;     // bits [3:2]\n  light_t farm;   // bits [1:0]\n} lights_t;" },
    req_t: { fields: [["valid", 1], ["write", 1], ["id", 2], ["data", 8]], src: "typedef struct packed {\n  logic       valid;   // bit  [11]\n  logic       write;   // bit  [10]\n  logic [1:0] id;      // bits [9:8]\n  logic [7:0] data;    // bits [7:0]\n} req_t;" }
  };
  var TYPES = [["coin_t", "enum coin_t"], ["light_t", "enum light_t"], ["state_t", "enum state_t (1011)"], ["onehot_t", "enum, one-hot"], ["lights_t", "struct lights_t"], ["req_t", "struct req_t"]];

  function bin(v, w) { return v.toString(2).padStart(w, "0"); }
  function label(E, v) { var f = E.labels.filter(function (l) { return l[1] === v; })[0]; return f ? f[0] : ""; }

  function init(root) {
    var tid = "coin_t", val = 1;
    var src = el("pre", { class: "mini vcodepre" });
    var bits = el("div", { class: "lbits fieldbits" });
    var info = el("div");
    var acts = el("div", { class: "chips" });

    function W() { var E = ENUMS[tid]; return E ? E.w : STRUCTS[tid].fields.reduce(function (s, f) { return s + f[1]; }, 0); }

    function render() {
      var w = W(), E = ENUMS[tid], S = STRUCTS[tid];
      src.textContent = (S ? (S.fields.some(function (f) { return f[2]; }) ? ENUMS.light_t.src + "\n\n" : "") + S.src : E.src);
      // field map: index -> field number
      var fmap = [], hi = w - 1, segs = [];
      if (S) S.fields.forEach(function (f, i) { segs.push({ name: f[0], hi: hi, lo: hi - f[1] + 1, i: i, en: f[2] }); for (var k = 0; k < f[1]; k++) fmap[hi - k] = i; hi -= f[1]; });
      bits.innerHTML = "";
      for (var b = w - 1; b >= 0; b--) (function (b) {
        var on = (val >> b) & 1;
        var cell = el("button", { type: "button", class: "lb" + (on ? " b1" : "") + (S ? " fld f" + fmap[b] : "") + (S && segs.some(function (s) { return s.lo === b && b > 0; }) ? " fend" : ""), html: "<i>" + b + "</i>" + on, title: "Toggle bit " + b });
        cell.addEventListener("click", function () { val ^= (1 << b); render(); });
        bits.appendChild(cell);
      })(b);
      var h = [];
      h.push("<div class='readout'><span>raw value <b>" + w + "'b" + bin(val, w) + "</b></span><span><b>" + w + "'h" + val.toString(16).toUpperCase() + "</b></span><span>= <b>" + val + "</b></span></div>");
      if (E) {
        var nm = label(E, val), legal = nm !== "";
        h.push("<table class='kv'><tr><th>v.name()</th><td><code>" + (legal ? '"' + nm + '"' : '""') + "</code>" + (legal ? "" : " <span class='warnline'>no label has this value</span>") + "</td></tr>" +
          "<tr><th>legal codes</th><td>" + E.labels.length + " of " + (1 << E.w) + " (" + ((1 << E.w) - E.labels.length) + " unused)</td></tr>" +
          "<tr><th>v = " + E.w + "'d" + val + ";</th><td>" + "<span class='errline'>Verilator: %Error-ENUMVALUE (a number is not an enum)</span></td></tr>" +
          "<tr><th>v = " + (tid === "onehot_t" ? "state_t" : tid) + "'(" + E.w + "'d" + val + ");</th><td>static cast: always compiles, " + (legal ? "gives " + nm : "<span class='warnline'>gives an illegal value</span>") + "</td></tr>" +
          "<tr><th>$cast(v, " + val + ")</th><td>dynamic cast: " + (legal ? "returns 1, v = " + nm : "<span class='warnline'>returns 0, v unchanged</span>") + " (testbench use)</td></tr></table>");
        if (!legal) h.push("<div class='verdict bad'>This code has no name. It cannot be reached by legal assignments, but it <b>exists in hardware</b> (" + E.w + " flip-flops can hold " + (1 << E.w) + " codes), and an SEU, a glitch or a missing reset can put the register there. That is why the FSM case statements in this module end with <code>default: state_d = S0;</code></div>");
      } else {
        h.push("<table class='kv'>" + segs.map(function (s) {
          var fv = (val >> s.lo) & ((1 << (s.hi - s.lo + 1)) - 1);
          var shown = s.en ? (label(ENUMS[s.en], fv) || "<span class='warnline'>(illegal)</span>") : (s.hi - s.lo + 1) + "'h" + fv.toString(16).toUpperCase();
          return "<tr><th><span class='fsw f" + s.i + "'></span>x." + s.name + "</th><td>bits [" + s.hi + (s.hi !== s.lo ? ":" + s.lo : "") + "] = <b>" + shown + "</b></td></tr>";
        }).join("") + "</table>");
        h.push("<p class='simnote'>A packed struct <b>is</b> a " + w + "-bit vector: <code>x." + segs[0].name + "</code> and <code>x[" + segs[0].hi + (segs[0].hi !== segs[0].lo ? ":" + segs[0].lo : "") + "]</code> are the same bits. You can assign it in one go (<code>x = '0;</code>), compare it (<code>x == " + w + "'h" + val.toString(16).toUpperCase() + "</code>), send it through a port and see it as one bus in GTKWave. The first field is the most significant.</p>");
      }
      info.innerHTML = h.join("");
      acts.innerHTML = "";
      if (E) {
        [["v = v.first()", function () { val = E.labels[0][1]; }], ["v = v.next()", function () {
          var i = E.labels.findIndex(function (l) { return l[1] === val; }); val = i < 0 ? E.labels[0][1] : E.labels[(i + 1) % E.labels.length][1];
        }], ["v = v.last()", function () { val = E.labels[E.labels.length - 1][1]; }], ["force an illegal code", function () {
          for (var k = 0; k < (1 << E.w); k++) if (!label(E, k)) { val = k; return; }
        }]].forEach(function (a) { acts.appendChild(el("button", { type: "button", class: "chip", text: a[0], onclick: function () { a[1](); render(); } })); });
      } else if (tid === "lights_t") {
        [["x = '{hw: GREEN, farm: RED}", 8], ["x.hw = YELLOW", -1], ["x = '0  (all RED)", 0]].forEach(function (a) {
          acts.appendChild(el("button", { type: "button", class: "chip", text: a[0], onclick: function () { val = a[1] < 0 ? (val & 3) | (1 << 2) : a[1]; render(); } }));
        });
      } else {
        [["x = '0", 0], ["x.valid = 1", -1], ["x = '{1'b1, 1'b0, 2'd3, 8'hA5}", 0xBA5]].forEach(function (a) {
          acts.appendChild(el("button", { type: "button", class: "chip", text: a[0], onclick: function () { val = a[1] < 0 ? val | 0x800 : a[1]; render(); } }));
        });
      }
    }

    var seg = UI.seg(TYPES, tid, function (v) { tid = v; val = v === "lights_t" ? 8 : v === "req_t" ? 0xBA5 : ENUMS[v].labels[1][1]; render(); });
    root.appendChild(el("div", { class: "simbar" }, [seg]));
    root.appendChild(el("div", { class: "twocol" }, [el("div", {}, [src]), el("div", {}, [acts, el("div", { class: "bitscroll" }, [bits]), info])]));
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="types"]').forEach(init);
  });
})();
