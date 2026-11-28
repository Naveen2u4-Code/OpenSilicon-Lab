/* D02 · Log-parsing playground: a regex runs live over a regression log and the same
   extraction is shown in Python, Perl, TCL and grep. */
(function () {
  "use strict";
  var el = UI.el;
  var SAMPLE = [
    "=== run tt_1.80V_fo4 ===",
    "Circuit: * tt_1.80V_fo4: FO4 inverter delay",
    "Doing analysis at TEMP = 27.000000 and TNOM = 27.000000",
    "tphl                =  3.912e-11 targ=  1.2271e-09 trig=  1.1880e-09",
    "tplh                =  4.655e-11 targ=  1.8155e-10 trig=  1.3500e-10",
    "iavg                = -2.104e-05 from=  0.0000e+00 to=  2.0000e-09",
    "=== run ss_1.62V_fo4 ===",
    "Circuit: * ss_1.62V_fo4: FO4 inverter delay",
    "tphl                =  7.338e-11 targ=  1.2614e-09 trig=  1.1880e-09",
    "tplh                =  9.021e-11 targ=  2.2521e-10 trig=  1.3500e-10",
    "Warning: vin: no DC value, transient time 0 value used",
    "iavg                = -1.611e-05 from=  0.0000e+00 to=  2.0000e-09",
    "=== run ff_1.95V_fo16 ===",
    "Circuit: * ff_1.95V_fo16: FO16 inverter delay",
    "tphl                =  6.120e-11 targ=  1.2501e-09 trig=  1.1880e-09",
    "Error: measure  tplh  tran  : failed",
    "tplh                = failed",
    "iavg                = -5.880e-05 from=  0.0000e+00 to=  2.0000e-09"
  ].join("\n");
  var PRESETS = [
    ["Delay measurements", "^(tphl|tplh)\\s*=\\s*([-+0-9.eE]+)"],
    ["Run names", "^=== run (\\w+?)_([0-9.]+)V_fo(\\d+) ==="],
    ["Errors and warnings", "^(Error|Warning): (.*)$"],
    ["Failed measures", "^(\\w+)\\s*=\\s*failed"]
  ];
  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

  function init(root) {
    var ta = el("textarea", { class: "logbox", spellcheck: "false", rows: "12" }); ta.value = SAMPLE;
    var re = el("input", { class: "search mono", value: PRESETS[0][1], spellcheck: "false" });
    var view = el("pre", { class: "loghl" });
    var table = el("div");
    var code = el("div");
    var chips = el("div", { class: "chips" });
    PRESETS.forEach(function (p) { chips.appendChild(el("button", { type: "button", class: "chip", text: p[0], onclick: function () { re.value = p[1]; run(); } })); });

    function run() {
      var rx;
      try { rx = new RegExp(re.value, "gm"); re.classList.remove("bad"); }
      catch (e) { re.classList.add("bad"); table.innerHTML = "<p class='errline'>" + esc(e.message) + "</p>"; return; }
      var text = ta.value, out = "", last = 0, rows = [], m, guard = 0;
      while ((m = rx.exec(text)) && guard++ < 2000) {
        if (m[0] === "") { rx.lastIndex++; continue; }
        out += esc(text.slice(last, m.index)) + "<mark>" + esc(m[0]) + "</mark>";
        last = m.index + m[0].length;
        rows.push(m.slice(1));
      }
      out += esc(text.slice(last));
      view.innerHTML = out;
      var ng = rows.length ? Math.max.apply(null, rows.map(function (r) { return r.length; })) : 0;
      table.innerHTML = "<p class='simnote'><b>" + rows.length + "</b> match" + (rows.length === 1 ? "" : "es") + (ng ? ", " + ng + " capture group" + (ng > 1 ? "s" : "") : "") + "</p>" +
        (rows.length && ng ? "<div class='ttwrap' style='max-height:220px'><table class='tt'><tr>" + rows[0].map(function (_, i) { return "<th>group " + (i + 1) + "</th>"; }).join("") + "</tr>" +
          rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + esc(c || "") + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>" : "");
      var pat = re.value, g = [];
      for (var i = 1; i <= Math.max(ng, 1); i++) g.push(i);
      code.innerHTML =
        "<div class='tabs' data-group='lpcode'>" +
        "<button type='button' data-tab='py'>Python</button><button type='button' data-tab='pl'>Perl</button><button type='button' data-tab='tcl'>TCL</button><button type='button' data-tab='sh'>grep</button></div>" +
        tab("py", "import re\n\npat = re.compile(r\"" + pat.replace(/"/g, '\\"') + "\", re.M)\nwith open(\"run.log\") as f:\n    for m in pat.finditer(f.read()):\n        print(" + (ng ? g.map(function (i) { return "m.group(" + i + ")"; }).join(", ") : "m.group(0)") + ")") +
        tab("pl", "perl -ne 'print join(\" \", " + (ng ? g.map(function (i) { return "$" + i; }).join(", ") : "$&") + "), \"\\n\" if /" + pat.replace(/\//g, "\\/") + "/' run.log") +
        tab("tcl", "set fh [open run.log]; set data [read $fh]; close $fh\nforeach {all " + (ng ? g.map(function (i) { return "g" + i; }).join(" ") : "") + "} [regexp -all -inline -line {" + pat + "} $data] {\n    puts \"" + (ng ? g.map(function (i) { return "$g" + i; }).join(" ") : "$all") + "\"\n}") +
        tab("sh", "grep -P '" + pat.replace(/'/g, "'\\''") + "' run.log        # -P: Perl-style \\s \\d; plain grep -E lacks them");
      bindTabs(code);
    }
    function tab(id, txt) { return "<div class='tabpanel' data-tab='" + id + "'><pre class='mini'>" + esc(txt) + "</pre></div>"; }
    function bindTabs(box) {
      var btns = box.querySelectorAll(".tabs button"), panels = box.querySelectorAll(".tabpanel");
      function sel(t) { btns.forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.tab === t)); }); panels.forEach(function (p) { p.hidden = p.dataset.tab !== t; }); root._tab = t; }
      btns.forEach(function (b) { b.addEventListener("click", function () { sel(b.dataset.tab); }); });
      sel(root._tab || "py");
    }

    re.addEventListener("input", run);
    ta.addEventListener("input", run);
    root.appendChild(el("label", { class: "boolin" }, [el("span", { class: "muted", text: "Regular expression (multi-line mode: ^ and $ match each line)" }), re]));
    root.appendChild(chips);
    root.appendChild(el("div", { class: "twocol" }, [
      el("div", {}, [el("div", { class: "eyebrow", text: "Log (editable)" }), ta]),
      el("div", {}, [el("div", { class: "eyebrow", text: "Matches highlighted" }), view])
    ]));
    root.appendChild(table);
    root.appendChild(code);
    run();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="logparse"]').forEach(init);
  });
})();
