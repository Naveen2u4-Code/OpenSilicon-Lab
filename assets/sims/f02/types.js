/* F02 · Two small explorers of VHDL's types.
   stdlogic: the std_logic resolution function (the table of IEEE 1164) for two drivers on one wire.
   convert:  the same bits as std_logic_vector, unsigned, signed and integer, with the expression that converts them. */
(function () {
  "use strict";
  var el = UI.el;
  var V = ["U", "X", "0", "1", "Z", "W", "L", "H", "-"];
  var MEAN = { U: "uninitialised: nothing has driven it yet", X: "unknown: a conflict", "0": "driven low", "1": "driven high", Z: "high impedance: not driven", W: "weak unknown", L: "weak low (pull-down)", H: "weak high (pull-up)", "-": "don't care" };
  var T = ["UUUUUUUUU", "UXXXXXXXX", "UX0X0000X", "UXX11111X", "UX01ZWLHX", "UX01WWWWX", "UX01LWLWX", "UX01HWWHX", "UXXXXXXXX"];   // resolution table of IEEE 1164
  function resolve(a, b) { return T[V.indexOf(a)].charAt(V.indexOf(b)); }

  function stdlogic(root) {
    var a = "1", b = "Z", out = el("div");
    function pick(name, get, set) {
      var box = el("div", { class: "chips sl-row" }, [el("span", { class: "sl-lab", text: name })]);
      V.forEach(function (v) { box.appendChild(el("button", { type: "button", class: "chip sl-v", "data-v": v, text: "'" + v + "'", title: MEAN[v], onclick: function () { set(v); render(); } })); });
      box.mark = function () { box.querySelectorAll(".chip").forEach(function (c) { c.classList.toggle("on", c.dataset.v === get()); }); };
      return box;
    }
    var pa = pick("driver A", function () { return a; }, function (v) { a = v; }), pb = pick("driver B", function () { return b; }, function (v) { b = v; });
    function render() {
      pa.mark(); pb.mark();
      var r = resolve(a, b), bad = r === "X" || r === "W" || r === "U";
      var why = r === "U" ? "A driver that was never given a value makes the whole wire 'U'. This is how VHDL shows you a register that was never reset." :
        r === "X" && ((a === "0" && b === "1") || (a === "1" && b === "0")) ? "Two outputs are fighting. On a real board this is a short circuit; in simulation it is a red 'X'." :
        r === "X" ? "The wire cannot be known." :
        r === "W" ? "Two weak drivers disagree." :
        (a === "Z" || b === "Z") && a !== b ? "The driver at 'Z' has let go, so the other one sets the wire. This is how a tri-state bus works." :
        a === b ? "Both drivers agree." : "The strong driver ('0' or '1') beats the weak one ('L', 'H' or 'W'). This is a pull-up or pull-down resistor.";
      out.innerHTML = '<div class="verdict ' + (bad ? "bad" : "ok") + '"><b>A = \'' + a + "', B = '" + b + "' → the wire is '" + r + "'</b> (" + MEAN[r] + "). " + why + "</div>" +
        '<div class="table-scroll"><table class="sl-tab"><tr><th></th>' + V.map(function (v) { return "<th>" + v + "</th>"; }).join("") + "</tr>" +
        V.map(function (x) { return "<tr><th>" + x + "</th>" + V.map(function (y) { return "<td" + (x === a && y === b ? ' class="cur"' : "") + ">" + resolve(x, y) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>";
    }
    root.appendChild(pa); root.appendChild(pb); root.appendChild(out); render();
  }

  var TY = [["slv", "std_logic_vector"], ["uns", "unsigned"], ["sgn", "signed"], ["int", "integer"]];
  var EX = {
    "slv>uns": "unsigned(x)", "slv>sgn": "signed(x)", "uns>slv": "std_logic_vector(x)", "sgn>slv": "std_logic_vector(x)", "uns>sgn": "signed(x)", "sgn>uns": "unsigned(x)",
    "uns>int": "to_integer(x)", "sgn>int": "to_integer(x)", "slv>int": "to_integer(unsigned(x))", "int>uns": "to_unsigned(x, N)", "int>sgn": "to_signed(x, N)", "int>slv": "std_logic_vector(to_unsigned(x, N))"
  };
  function convert(root) {
    var n = 4, val = 11, from = "slv", to = "int", asSigned = false, out = el("div"), bits = el("div", { class: "simbar" });
    function bin(v, w) { var s = ""; for (var i = w - 1; i >= 0; i--) s += Math.floor(v / Math.pow(2, i)) % 2; return s; }
    function signedOf(v, w) { return v >= Math.pow(2, w - 1) ? v - Math.pow(2, w) : v; }
    function drawBits() {
      bits.innerHTML = "";
      bits.appendChild(el("span", { class: "sl-lab", text: "the bits of x" }));
      for (var i = n - 1; i >= 0; i--) (function (i) {
        bits.appendChild(UI.bit({ label: String(i), value: Math.floor(val / Math.pow(2, i)) % 2, onchange: function (v) { val += (v ? 1 : -1) * Math.pow(2, i); render(); } }));
      })(i);
    }
    function sel(v, set) {
      var s = el("select", { onchange: function () { set(this.value); render(); } });
      TY.forEach(function (t) { var o = el("option", { value: t[0], text: t[1] }); if (t[0] === v) o.selected = true; s.appendChild(o); });
      return s;
    }
    function render() {
      var s = signedOf(val, n), w = n + 2, ms = val >= Math.pow(2, n - 1), ex, note;
      if (from === to) { ex = "x"; note = "Already the right type."; }
      else {
        ex = EX[from + ">" + to].replace("N", String(n));
        if (from === "slv" && to === "int") ex = "to_integer(" + (asSigned ? "signed" : "unsigned") + "(x))";
        if (from === "int" && to === "slv") ex = "std_logic_vector(to_" + (asSigned ? "signed" : "unsigned") + "(x, " + n + "))";
        note = (from === "int" || to === "int") ? "A function: the number really is worked out from the bits" + (from === "int" ? ", and you must say how many bits you want." : ".") + (from === "slv" || to === "slv" ? " A std_logic_vector is only a row of bits, so you go through unsigned or signed to say what they mean." : "") :
          "A type cast: the bits do not change, only how they are read. It costs no hardware.";
      }
      out.innerHTML = '<pre class="mini">y &lt;= ' + ex + ";</pre><p class='simnote'>" + note + "</p>" +
        '<div class="table-scroll"><table><tr><th>read as</th><th>value</th><th>resize to ' + w + " bits</th><th>x + 1, in " + n + " bits</th></tr>" +
        "<tr><td><code>std_logic_vector</code></td><td>\"" + bin(val, n) + "\"</td><td>not defined</td><td>not defined</td></tr>" +
        "<tr><td><code>unsigned</code></td><td><b>" + val + "</b></td><td>\"" + bin(val, w) + "\" (zeros added)</td><td>\"" + bin((val + 1) % Math.pow(2, n), n) + "\" = " + (val + 1) % Math.pow(2, n) + (val + 1 === Math.pow(2, n) ? ", wrapped round" : "") + "</td></tr>" +
        "<tr><td><code>signed</code></td><td><b>" + s + "</b></td><td>\"" + (ms ? "11" : "00") + bin(val, n) + "\" (sign bit copied)</td><td>\"" + bin((val + 1) % Math.pow(2, n), n) + "\" = " + signedOf((val + 1) % Math.pow(2, n), n) + (s === Math.pow(2, n - 1) - 1 ? ", overflow!" : "") + "</td></tr></table></div>";
    }
    root.appendChild(el("div", { class: "simbar" }, [el("label", {}, ["x is ", sel(from, function (v) { from = v; })]), el("label", {}, ["y is ", sel(to, function (v) { to = v; })]),
      UI.seg([["u", "numbers are unsigned"], ["s", "signed"]], "u", function (v) { asSigned = v === "s"; render(); }),
      UI.seg([[4, "4 bits"], [8, "8 bits"]], n, function (v) { n = v; val = val % Math.pow(2, n); drawBits(); render(); })]));
    root.appendChild(bits); root.appendChild(out); drawBits(); render();
  }
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="stdlogic"]').forEach(stdlogic);
    document.querySelectorAll('[data-sim="convert"]').forEach(convert);
  });
})();
