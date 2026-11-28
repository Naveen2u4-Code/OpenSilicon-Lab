/* D01 · Number systems: live binary / hex / octal / signed / BCD / Gray converter. */
(function () {
  "use strict";
  var el = UI.el;

  function init(root) {
    var width = 8, value = 0b10010110, msg = "";
    var bitsBox = el("div", { class: "bitrow" });
    var weightsBox = el("div", { class: "bitrow weights" });
    var table = el("table", { class: "kv" });
    var expansion = el("div", { class: "expansion" });
    var note = el("div", { class: "simnote" });
    var input = el("input", { class: "search", style: "max-width:220px", value: "" });
    var base = el("select", { class: "search", style: "max-width:170px;flex:0" });
    [["dec", "Unsigned decimal"], ["sdec", "Signed decimal"], ["hex", "Hexadecimal"], ["bin", "Binary"], ["oct", "Octal"]].forEach(function (o) {
      base.appendChild(el("option", { value: o[0], text: o[1] }));
    });

    function mask() { return (1 << width) - 1; }
    function signed(v) { return v & (1 << (width - 1)) ? v - (1 << width) : v; }
    function pad(s, n) { while (s.length < n) s = "0" + s; return s; }
    function bin(v, n) { var s = pad((v >>> 0).toString(2), n); return s.replace(/\B(?=(\d{4})+$)/g, " "); }

    function set(v, why) { value = v & mask(); msg = why || ""; render(); }

    function parseInput() {
      var s = input.value.trim().replace(/[\s_]/g, "");
      if (!s) { input.classList.remove("bad"); return; }
      var b = base.value, v;
      var ok = { dec: /^\d+$/, sdec: /^-?\d+$/, hex: /^(0x)?[0-9a-f]+$/i, bin: /^(0b)?[01]+$/i, oct: /^(0o)?[0-7]+$/i }[b].test(s);
      if (ok) {
        s = s.replace(/^0[xbo]/i, "");
        v = b === "hex" ? parseInt(s, 16) : b === "bin" ? parseInt(s, 2) : b === "oct" ? parseInt(s, 8) : parseInt(s, 10);
        var lo = b === "sdec" ? -(1 << (width - 1)) : 0;
        var hi = b === "sdec" ? (1 << (width - 1)) - 1 : mask();
        if (v < lo || v > hi) {
          input.classList.add("bad");
          note.textContent = "Out of range for " + width + " bits: allowed " + lo + " … " + hi + ".";
          return;
        }
        input.classList.remove("bad");
        set(v, "");
      } else {
        input.classList.add("bad");
        note.textContent = "Not a valid " + base.options[base.selectedIndex].text.toLowerCase() + " number.";
      }
    }
    input.addEventListener("input", parseInput);
    base.addEventListener("change", parseInput);

    function op(name) {
      var s = signed(value), r, why = "";
      switch (name) {
        case "inc":
          r = value + 1;
          if (r > mask()) why = "Carry out of the MSB: unsigned overflow, result wraps to 0.";
          else if (s === (1 << (width - 1)) - 1) why = "Signed overflow: the largest positive number + 1 wraps to the most negative.";
          break;
        case "dec":
          r = value - 1;
          if (r < 0) { r += 1 << width; why = "Borrow out of the MSB: 0 − 1 wraps to all ones."; }
          else if (s === -(1 << (width - 1))) why = "Signed overflow: the most negative number − 1 wraps to the largest positive.";
          break;
        case "neg":
          r = ((~value) + 1) & mask();
          why = "2's complement = invert every bit, then add 1." + (s === -(1 << (width - 1)) ? " The most negative number has no positive partner: its negation is itself." : "");
          break;
        case "not": r = ~value; why = "1's complement = invert every bit."; break;
        case "shl":
          r = value << 1;
          why = "Shift left = ×2." + (value & (1 << (width - 1)) ? " The MSB fell off: overflow." : "");
          break;
        case "shr": r = value >>> 1; why = "Logical shift right = unsigned ÷2 (a 0 enters at the MSB)."; break;
        case "sar":
          r = (value >>> 1) | (value & (1 << (width - 1)));
          why = "Arithmetic shift right copies the sign bit, so it is signed ÷2 (rounding toward −∞).";
          break;
        case "clr": r = 0; break;
      }
      input.value = "";
      set(r, why);
    }

    function render() {
      bitsBox.innerHTML = ""; weightsBox.innerHTML = "";
      for (var i = width - 1; i >= 0; i--) {
        (function (i) {
          var b = UI.bit({ value: (value >> i) & 1, onchange: function () { input.value = ""; set(value ^ (1 << i)); } });
          if (i % 4 === 3 && i !== width - 1) b.classList.add("nibble-gap");
          bitsBox.appendChild(b);
          var w = el("span", { class: "w" + (i % 4 === 3 && i !== width - 1 ? " nibble-gap" : "") });
          w.innerHTML = "2<sup>" + i + "</sup><br>" + (i === width - 1 ? "<span title='weight in 2&#39;s complement'>−" + (1 << i) + "</span>" : (1 << i));
          weightsBox.appendChild(w);
        })(i);
      }
      var s = signed(value), msb = (value >> (width - 1)) & 1;
      var ones = msb ? -((~value) & mask()) : value;
      var sm = msb ? -(value & (mask() >> 1)) : value;
      var bcd = String(value).split("").map(function (d) { return pad((+d).toString(2), 4); }).join(" ");
      var gray = value ^ (value >> 1);
      var ex3 = String(value).split("").map(function (d) { return pad((+d + 3).toString(2), 4); }).join(" ");
      var rows = [
        ["Binary", bin(value, width)],
        ["Unsigned decimal", value + "  (range 0 … " + mask() + ")"],
        ["Signed, 2's complement", s + "  (range " + -(1 << (width - 1)) + " … " + ((1 << (width - 1)) - 1) + ")"],
        ["Signed, 1's complement", (msb && ones === 0 ? "−0" : ones)],
        ["Sign-magnitude", (msb && sm === 0 ? "−0" : sm)],
        ["Hexadecimal", "0x" + pad(value.toString(16).toUpperCase(), width / 4)],
        ["Octal", "0o" + value.toString(8)],
        ["BCD (8421)", bcd],
        ["Excess-3", ex3],
        ["Gray code", bin(gray, width) + "  (g = b XOR (b >> 1))"]
      ];
      table.innerHTML = rows.map(function (r) { return "<tr><th>" + r[0] + "</th><td>" + r[1] + "</td></tr>"; }).join("");

      var terms = [];
      for (var k = width - 1; k >= 0; k--) if ((value >> k) & 1) terms.push("2<sup>" + k + "</sup>");
      var termsV = [];
      for (k = width - 1; k >= 0; k--) if ((value >> k) & 1) termsV.push(1 << k);
      expansion.innerHTML = value
        ? "<b>Positional value:</b> " + terms.join(" + ") + " = " + termsV.join(" + ") + " = <b>" + value + "</b>" +
          (msb ? "<br><b>As 2's complement:</b> −" + (1 << (width - 1)) + " + " + (value - (1 << (width - 1))) + " = <b>" + s + "</b>" : "")
        : "<b>Positional value:</b> 0";
      note.textContent = msg;
    }

    var ops = el("div", { class: "btnrow" }, [
      ["inc", "+1"], ["dec", "−1"], ["neg", "Negate (2's comp)"], ["not", "NOT (1's comp)"],
      ["shl", "<< 1"], ["shr", ">> 1 logical"], ["sar", ">>> 1 arithmetic"], ["clr", "Clear"]
    ].map(function (o) { return el("button", { type: "button", class: "btn small", text: o[1], onclick: function () { op(o[0]); } }); }));

    root.appendChild(el("div", { class: "simbar" }, [
      el("span", { class: "muted", text: "Width" }),
      UI.seg([[4, "4-bit"], [8, "8-bit"], [16, "16-bit"]], 8, function (w) { width = w; value &= mask(); msg = ""; render(); }),
      el("span", { class: "muted", text: "Type a number" }), input, base
    ]));
    root.appendChild(el("div", { class: "bitscroll" }, [bitsBox, weightsBox]));
    root.appendChild(ops);
    root.appendChild(note);
    root.appendChild(expansion);
    root.appendChild(table);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="numbers"]').forEach(init);
  });
})();
