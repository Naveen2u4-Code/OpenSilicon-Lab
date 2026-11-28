/* D01 · Boolean algebra: expression -> truth table, canonical forms, minimal SOP/POS,
   and an equivalence checker for proving identities. */
(function () {
  "use strict";
  var el = UI.el;
  var PRESETS = [
    ["Absorption", "A + AB", "A"],
    ["De Morgan (1)", "(A + B)'", "A'B'"],
    ["De Morgan (2)", "(AB)'", "A' + B'"],
    ["Consensus", "AB + A'C + BC", "AB + A'C"],
    ["Distributive", "A + BC", "(A + B)(A + C)"],
    ["XOR expansion", "A ^ B", "A'B + AB'"],
    ["Full-adder sum", "A ^ B ^ C", "A'B'C + A'BC' + AB'C' + ABC"],
    ["Majority (carry)", "AB + BC + AC", "AB + C(A + B)"],
    ["Not equal!", "A + B'C", "(A + B')C"]
  ];

  function countLiterals(src) { return (src.match(/[A-Za-z]/g) || []).length; }

  function init(root) {
    var f1 = el("input", { class: "search mono", value: "AB + A'C + BC", "aria-label": "Expression F" });
    var f2 = el("input", { class: "search mono", value: "", placeholder: "optional: compare with G, e.g. AB + A'C", "aria-label": "Expression G" });
    var out = el("div", { class: "boolout" });
    var presets = el("div", { class: "chips" });
    PRESETS.forEach(function (p) {
      presets.appendChild(el("button", { type: "button", class: "chip", text: p[0], onclick: function () { f1.value = p[1]; f2.value = p[2]; run(); } }));
    });

    function run() {
      var P, Q = null, err = "";
      try { P = Logic.parse(f1.value); } catch (e) { err = "F: " + e.message; }
      if (!err && f2.value.trim()) { try { Q = Logic.parse(f2.value); } catch (e) { err = "G: " + e.message; } }
      f1.classList.toggle("bad", !!err && err[0] === "F");
      f2.classList.toggle("bad", !!err && err[0] === "G");
      if (err) { out.innerHTML = '<p class="errline">' + err + "</p>"; return; }

      var vars = P.vars.slice();
      if (Q) Q.vars.forEach(function (v) { if (vars.indexOf(v) === -1) vars.push(v); });
      vars.sort();
      if (vars.length > 6) { out.innerHTML = '<p class="errline">Too many variables together (max 6).</p>'; return; }
      var n = vars.length;
      var tf = Logic.truthTable(P, vars), tg = Q ? Logic.truthTable(Q, vars) : null;
      var ones = [], zeros = [];
      tf.forEach(function (v, i) { (v ? ones : zeros).push(i); });
      var sopImps = Logic.minimize(n, ones, []), posImps = Logic.minimize(n, zeros, []);
      var sopTxt = Logic.sop(sopImps, vars), posTxt = Logic.pos(posImps, vars);

      // equivalence
      var eq = "";
      if (tg) {
        var diff = [];
        tf.forEach(function (v, i) { if (v !== tg[i]) diff.push(i); });
        if (!diff.length) eq = '<div class="verdict ok">F ≡ G: equal for all ' + (1 << n) + " input combinations. The identity holds.</div>";
        else {
          var r = diff[0], env = Logic.envFor(vars, r);
          eq = '<div class="verdict bad">F ≠ G: they differ on ' + diff.length + " of " + (1 << n) + " rows. Counter-example: " +
            vars.map(function (v) { return v + "=" + env[v]; }).join(", ") + " gives F=" + tf[r] + ", G=" + tg[r] + ".</div>";
        }
      }

      // truth table
      var head = "<tr><th>#</th>" + vars.map(function (v) { return "<th>" + v + "</th>"; }).join("") + "<th>F</th>" + (tg ? "<th>G</th>" : "") + "</tr>";
      var body = "";
      for (var i = 0; i < (1 << n); i++) {
        var env2 = Logic.envFor(vars, i);
        var mismatch = tg && tg[i] !== tf[i];
        body += '<tr class="' + (mismatch ? "diff" : tf[i] ? "one" : "") + '"><td class="muted">' + i + "</td>" +
          vars.map(function (v) { return "<td>" + env2[v] + "</td>"; }).join("") +
          "<td><b>" + tf[i] + "</b></td>" + (tg ? "<td><b>" + tg[i] + "</b></td>" : "") + "</tr>";
      }
      var litIn = countLiterals(f1.value), litOut = countLiterals(sopTxt);
      var kmapBtn = n >= 2 && n <= 4 ? '<button type="button" class="btn small" data-kmap>Open F in the K-map ↓</button>' : "";

      out.innerHTML =
        eq +
        '<div class="boolgrid"><div class="ttwrap"><table class="tt">' + head + body + "</table></div><div>" +
        '<table class="kv">' +
        "<tr><th>Variables</th><td>" + (vars.join(", ") || "none (constant)") + "</td></tr>" +
        "<tr><th>Minterms</th><td>F = Σm(" + ones.join(", ") + ")</td></tr>" +
        "<tr><th>Maxterms</th><td>F = ΠM(" + zeros.join(", ") + ")</td></tr>" +
        "<tr><th>Minimal SOP</th><td><b>F = " + sopTxt + "</b></td></tr>" +
        "<tr><th>Minimal POS</th><td><b>F = " + posTxt + "</b></td></tr>" +
        "<tr><th>Literals</th><td>" + litIn + " as typed → " + litOut + " in minimal SOP" + (litOut < litIn ? " (saves " + (litIn - litOut) + ")" : "") + "</td></tr>" +
        "<tr><th>Verilog</th><td><code>assign f = " + toVerilog(sopTxt) + ";</code></td></tr>" +
        "</table>" + kmapBtn + "</div></div>";

      var b = out.querySelector("[data-kmap]");
      if (b) b.addEventListener("click", function () {
        document.dispatchEvent(new CustomEvent("kmap:load", { detail: { vars: vars, ones: ones } }));
        var k = document.getElementById("kmaps");
        if (k) k.scrollIntoView({ behavior: "smooth" });
      });
    }

    function toVerilog(s) {
      if (s === "0") return "1'b0";
      if (s === "1") return "1'b1";
      return s.split(" + ").map(function (t) {
        var lits = t.match(/[A-Z]'?/g);
        var parts = lits.map(function (l) { return l.length > 1 ? "~" + l[0].toLowerCase() : l.toLowerCase(); });
        return parts.length > 1 && s.indexOf(" + ") !== -1 ? "(" + parts.join(" & ") + ")" : parts.join(" & ");
      }).join(" | ");
    }

    f1.addEventListener("input", run);
    f2.addEventListener("input", run);
    root.appendChild(el("div", { class: "boolin" }, [
      el("label", {}, [el("span", { class: "muted", text: "F =" }), f1]),
      el("label", {}, [el("span", { class: "muted", text: "G =" }), f2])
    ]));
    root.appendChild(el("div", { class: "simnote", html: "Syntax: <code>A'</code> or <code>~A</code> NOT · <code>AB</code> or <code>A&amp;B</code> AND · <code>A+B</code> OR · <code>A^B</code> XOR · parentheses. Try a law:" }));
    root.appendChild(presets);
    root.appendChild(out);
    run();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="boolean"]').forEach(init);
  });
})();
