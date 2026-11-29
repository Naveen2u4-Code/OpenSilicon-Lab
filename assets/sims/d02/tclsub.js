/* D02 · Tcl substitution stepper. Tcl runs a command in fixed stages: split it into words,
   substitute $variables and [commands] (inner first, once, left to right), then call the
   command. Each preset walks through those stages. The final outputs were checked with
   tclsh 8.6. */
(function () {
  "use strict";
  var el = UI.el;

  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  // Each step: [what happens, the command line as Tcl now sees it (HTML allowed)]
  var P = [
    { id: "quotes", name: "Double quotes", vars: { w: "8" },
      script: ["set w 8", 'puts "W = $w, 2W = [expr {$w * 2}]"'],
      steps: [
        ["Split into words. The double quotes make one word, and substitution still happens inside it.", 'puts <u>"W = $w, 2W = [expr {$w * 2}]"</u>'],
        ["Scan left to right. <code>$w</code> is replaced by the value of w.", 'puts "W = <u>8</u>, 2W = [expr {$w * 2}]"'],
        ["Reach <code>[ ]</code>: run the inner command first. Its argument is in braces, so expr receives the text <code>$w * 2</code> unchanged and substitutes w itself.", 'puts "W = 8, 2W = <u>16</u>"'],
        ["Call <code>puts</code> with one argument.", "→ W = 8, 2W = 16"]
      ], out: "W = 8, 2W = 16" },
    { id: "braces", name: "Braces", vars: { w: "8" },
      script: ["set w 8", "puts {W = $w, 2W = [expr {$w * 2}]}"],
      steps: [
        ["Split into words. Braces make one word and switch off <b>all</b> substitution inside it.", "puts <u>{W = $w, 2W = [expr {$w * 2}]}</u>"],
        ["Nothing to substitute: the braces are removed and the text is passed as it is.", "puts <u>W = $w, 2W = [expr {$w * 2}]</u>"],
        ["Call <code>puts</code>.", "→ W = $w, 2W = [expr {$w * 2}]"]
      ], out: "W = $w, 2W = [expr {$w * 2}]" },
    { id: "plus", name: "Strings are not numbers", vars: { x: "5" },
      script: ["set x 5", 'puts "$x+1"', "puts [expr {$x + 1}]"],
      steps: [
        ["In <code>\"$x+1\"</code>, Tcl only substitutes $x. The + is just a character in a string.", 'puts "<u>5</u>+1"   → 5+1'],
        ["Arithmetic happens only inside <code>expr</code>. Brace the expression so expr substitutes it once, safely and faster.", "puts [expr {<u>5 + 1</u>}]"],
        ["The inner command returns 6, which becomes the argument of puts.", "puts <u>6</u>   → 6"]
      ], out: "5+1\n6" },
    { id: "lists", name: "Lists", vars: { cells: "INV NAND2 NOR2 DFF" },
      script: ["set cells {INV NAND2 NOR2}", "lappend cells DFF", 'puts "[llength $cells] cells, last = [lindex $cells end]"'],
      steps: [
        ["A list is a string whose words are separated by spaces. <code>lappend</code> adds a word to the variable in place (no $: it takes the variable's <i>name</i>).", "cells = <u>INV NAND2 NOR2 DFF</u>"],
        ["First <code>[ ]</code>: <code>$cells</code> is substituted, then llength counts the elements.", 'puts "<u>4</u> cells, last = [lindex $cells end]"'],
        ["Second <code>[ ]</code>: lindex picks element <code>end</code>.", 'puts "4 cells, last = <u>DFF</u>"'],
        ["Call <code>puts</code>.", "→ 4 cells, last = DFF"]
      ], out: "4 cells, last = DFF" },
    { id: "arrays", name: "Arrays", vars: { "period(core)": "10.0", c: "core" },
      script: ["set period(core) 10.0", "set c core", 'puts "$c: [expr {1000.0 / $period($c)}] MHz"'],
      steps: [
        ["<code>$c</code> becomes core.", 'puts "<u>core</u>: [expr {1000.0 / $period($c)}] MHz"'],
        ["Inside expr, the index of <code>$period($c)</code> is substituted first, then the element is looked up.", "expr {1000.0 / $period(<u>core</u>)}  →  expr {1000.0 / <u>10.0</u>}"],
        ["expr returns 100.0, which replaces the brackets.", 'puts "core: <u>100.0</u> MHz"'],
        ["Call <code>puts</code>.", "→ core: 100.0 MHz"]
      ], out: "core: 100.0 MHz" },
    { id: "regexp", name: "regexp on a report line", vars: { line: "  -0.21   slack (VIOLATED)", s: "-0.21", st: "VIOLATED" },
      script: ['set line "  -0.21   slack (VIOLATED)"', "regexp {([-0-9.]+)\\s+slack \\((\\w+)\\)} $line -> s st", 'puts "$st by $s ns"'],
      steps: [
        ["The pattern is in braces, so Tcl leaves the backslashes alone and regexp sees the real pattern. <code>$line</code> is substituted.", "regexp {([-0-9.]+)\\s+slack \\((\\w+)\\)} <u>\"  -0.21   slack (VIOLATED)\"</u> -> s st"],
        ["regexp returns 1 (matched). The whole match goes into the variable <code>-&gt;</code> (a common throw-away name), group 1 into s, group 2 into st.", "s = <u>-0.21</u>   st = <u>VIOLATED</u>"],
        ["Substitute both variables in the next command.", 'puts "<u>VIOLATED</u> by <u>-0.21</u> ns"'],
        ["Call <code>puts</code>.", "→ VIOLATED by -0.21 ns"]
      ], out: "VIOLATED by -0.21 ns" },
    { id: "proc", name: "proc", vars: {},
      script: ["proc area {w h} {return [expr {$w * $h}]}", "puts [area 3 4]"],
      steps: [
        ["<code>proc</code> defines a new command. Its body is in braces, so nothing is substituted now; it runs later, once per call.", "area = new command (args w h)"],
        ["<code>[area 3 4]</code> calls it. Inside, w = 3 and h = 4 are local variables.", "return [expr {<u>3 * 4</u>}]"],
        ["The return value replaces the brackets.", "puts <u>12</u>   → 12"]
      ], out: "12" },
    { id: "sdc", name: "An SDC line in OpenSTA", vars: { period: "5.0" },
      script: ["set period 5.0", "create_clock -name clk -period $period [get_ports clk]"],
      steps: [
        ["SDC timing constraints are Tcl. The tool splits the line into words.", "create_clock  -name  clk  -period  $period  [get_ports clk]"],
        ["<code>$period</code> is substituted.", "create_clock -name clk -period <u>5.0</u> [get_ports clk]"],
        ["<code>[get_ports clk]</code> runs first and returns a handle to the port object.", "create_clock -name clk -period 5.0 <u>&lt;port clk&gt;</u>"],
        ["The tool command runs with 5 words of arguments and defines a 200 MHz clock.", "(no output; report_clock_properties lists it)"]
      ], out: "" }
  ];

  function init(root) {
    var cur = P[0], k = 0;
    var scriptBox = el("pre", { class: "mini vcodepre" });
    var stepsBox = el("div");
    var varsBox = el("div", { class: "readout" });
    var outBox = el("pre", { class: "mini" });
    var prev = el("button", { type: "button", class: "btn small", text: "◀ Back", onclick: function () { if (k > 0) { k--; draw(); } } });
    var next = el("button", { type: "button", class: "btn small", text: "Next step ▶", onclick: function () { if (k < cur.steps.length - 1) { k++; draw(); } } });

    function draw() {
      scriptBox.innerHTML = cur.script.map(function (l, i) { return "<span" + (i === cur.script.length - 1 ? " class='hlline'" : "") + ">" + esc(l) + "</span>"; }).join("\n");
      var h = "<ol class='tclsteps'>";
      cur.steps.forEach(function (s, i) {
        var st = i < k ? "opacity:.55" : i === k ? "" : "display:none";
        h += "<li style='" + st + ";margin:.35rem 0'>" + s[0] + "<div style='font-family:var(--mono);font-size:.86rem;margin-top:.2rem;padding:.3rem .5rem;border-radius:6px;background:color-mix(in srgb, var(--digital) 8%, transparent);white-space:pre-wrap'>" + s[1].replace(/<u>/g, "<b style='color:var(--digital);text-decoration:underline'>").replace(/<\/u>/g, "</b>") + "</div></li>";
      });
      stepsBox.innerHTML = h + "</ol>";
      var vs = Object.keys(cur.vars);
      varsBox.innerHTML = "<span>Variables:</span>" + (vs.length ? vs.map(function (n) { return "<span><b>" + esc(n) + "</b> = " + esc(cur.vars[n]) + "</span>"; }).join("") : "<span>(none)</span>") +
        "<span>Step <b>" + (k + 1) + "</b> of " + cur.steps.length + "</span>";
      outBox.textContent = k === cur.steps.length - 1 ? (cur.out === "" ? "(no output)" : "% " + cur.out.replace(/\n/g, "\n% ")) : "…";
      prev.disabled = k === 0; next.disabled = k === cur.steps.length - 1;
    }

    var sel = el("select", { class: "btn small" });
    P.forEach(function (p) { sel.appendChild(el("option", { value: p.id, text: p.name })); });
    sel.addEventListener("change", function () { cur = P.filter(function (p) { return p.id === sel.value; })[0]; k = 0; draw(); });

    root.appendChild(el("div", { class: "simbar" }, [el("label", {}, ["Example ", sel]), prev, next]));
    root.appendChild(el("div", { class: "twocol" }, [
      el("div", {}, [el("h4", { text: "Script" }), scriptBox, el("h4", { text: "tclsh output" }), outBox]),
      el("div", {}, [el("h4", { text: "What Tcl does with the highlighted line" }), stepsBox])]));
    root.appendChild(varsBox);
    draw();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="tclsub"]').forEach(init);
  });
})();
