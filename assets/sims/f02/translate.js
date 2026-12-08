/* F02 · SystemVerilog and VHDL side by side. The pairs are in pairs.js; each was compiled in both languages. */
(function () {
  "use strict";
  var el = UI.el, P = window.F02_PAIRS;
  var KW = {
    sv: /\b(module|endmodule|input|output|logic|assign|always_ff|always_comb|posedge|negedge|if|else|case|endcase|default|begin|end|parameter|localparam|int|typedef|enum|for|genvar|or)\b/g,
    vhdl: /\b(library|use|entity|is|port|in|out|end|architecture|of|begin|signal|constant|type|process|if|then|else|elsif|case|when|others|with|select|generic|map|for|to|downto|generate|loop|array|and|or|not|xor|all|variable)\b/g
  };
  function paint(src, lang) {
    var esc = src.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return esc.split("\n").map(function (l) {
      var c = lang === "sv" ? l.indexOf("//") : l.indexOf("--"), code = c < 0 ? l : l.slice(0, c), com = c < 0 ? "" : l.slice(c);
      return code.replace(KW[lang], "<b>$1</b>") + (com ? '<span class="c">' + com + "</span>" : "");
    }).join("\n");
  }
  function init(root) {
    var chips = el("div", { class: "chips" }), hide = null, body = el("div", { class: "tr-cols" }), note = el("p", { class: "simnote" }), cur = P[0];
    function pane(lang, name) {
      var covered = hide === lang;
      var pre = el("pre", { class: "mini tr-pre", html: paint(cur[lang], lang) });
      var box = el("div", { class: "tr-pane" }, [el("h4", { text: name }), pre]);
      if (covered) {
        pre.hidden = true;
        box.appendChild(el("button", { type: "button", class: "btn tr-show", text: "Write it yourself, then click to compare", onclick: function () { pre.hidden = false; this.remove(); } }));
      }
      return box;
    }
    function render() {
      chips.innerHTML = "";
      P.forEach(function (p) { chips.appendChild(el("button", { type: "button", class: "chip" + (p === cur ? " on" : ""), text: p.name, onclick: function () { cur = p; render(); } })); });
      body.innerHTML = "";
      body.appendChild(pane("sv", "SystemVerilog")); body.appendChild(pane("vhdl", "VHDL-2008"));
      note.innerHTML = cur.note;
    }
    root.appendChild(chips);
    root.appendChild(el("div", { class: "simbar" }, [UI.seg([["", "Show both"], ["vhdl", "Hide the VHDL"], ["sv", "Hide the SystemVerilog"]], "", function (v) { hide = v || null; render(); })]));
    root.appendChild(body); root.appendChild(note);
    render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="translate"]').forEach(init); });
})();
