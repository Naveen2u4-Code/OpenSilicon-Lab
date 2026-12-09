/* Regex explorer for P14. Mount: <div class="py-regx"></div>. Needs runtime.js: the matching is done by Python's own re
   module, as you type. A challenge gives a text and the pieces that the pattern must find, all of them and no others. */
(function () {
  "use strict";
  var CH = [
    { name: "free play", text: "0 INFO reset released\n340 ERROR fifo overflow\n910 ERROR bad parity on byte 7\n1300 INFO done\n", pat: "\\d+ ERROR" },
    { name: "1 numbers", ask: "Find every whole number, however long.", text: "lot 7, wafer 12, die 1044", want: ["7", "12", "1044"], pat: "\\d" },
    { name: "2 whole words", ask: "Find the signal clk, but not clk_en or pclk.", text: "assign clk = clk_en & pclk;\nalways @(posedge clk)", want: ["clk", "clk"], pat: "clk" },
    { name: "3 hex", ask: "Find the hexadecimal numbers: 0x, then digits and the letters a to f, small or capital.", text: "addr 0x1F data 0xbeef, not x10 or 0xyz", want: ["0x1F", "0xbeef"], pat: "0x\\w+" },
    { name: "4 decimals", ask: "Find the numbers with a decimal point, with their minus signs.", text: "slack -0.806 wns -1.1 tns 12.50 paths 11 v1x3", want: ["-0.806", "-1.1", "12.50"], pat: "-.+" },
    { name: "5 in quotes", ask: "Find each piece of text in quotes, with its quotes.", text: '$display("start"); $display("a=%d", a);', want: ['"start"', '"a=%d"'], pat: '".*"' },
    { name: "6 a group", ask: "Find the bit number after acc, with the brackets outside a group and the number inside it: group 1 must be 3, then 18.", text: "acc[3] b[7] acc[18] acc", want: ["acc[3]", "acc[18]"], groups: ["3", "18"], pat: "acc[3]" },
    { name: "7 line starts", ask: "Find ERROR only at the start of a line. (Tick m.)", text: "ERROR at 340\nno ERROR here\nERROR at 910", want: ["ERROR", "ERROR"], pat: "ERROR" }
  ];
  var FLAGS = [["I", "i: ignore capitals"], ["M", "m: ^ and $ at every line"], ["S", "s: . matches newline too"], ["X", "x: verbose"]];
  // the pattern's pieces in words: [a regex for the piece, what it means]
  var WORDS = [
    [/^\\d/, "a digit"], [/^\\D/, "anything but a digit"], [/^\\w/, "a letter, digit or _"], [/^\\W/, "anything but a letter, digit or _"],
    [/^\\s/, "white space"], [/^\\S/, "anything but white space"], [/^\\b/, "the edge of a word"], [/^\\B/, "not the edge of a word"], [/^\\[1-9]/, "the same text as that group"], [/^\\n/, "a newline"], [/^\\./, "this character itself"],
    [/^\(\?P<\w+>/, "start of a named group"], [/^\(\?:/, "start of a group that is not kept"], [/^\(\?=/, "followed by …"], [/^\(\?!/, "not followed by …"], [/^\(\?<=/, "preceded by …"], [/^\(\?<!/, "not preceded by …"], [/^\(/, "start of a group"], [/^\)/, "end of the group"],
    [/^\[\^\]?[^\]]*\]/, "one character that is not in the list"], [/^\[\]?(?:\\.|[^\]\\])*\]/, "one character of the list"],
    [/^\*\?/, "any number of times, as few as possible"], [/^\+\?/, "one or more times, as few as possible"], [/^\?\?/, "perhaps, better not"],
    [/^\*/, "any number of times, or none"], [/^\+/, "one or more times"], [/^\?/, "once or not at all"], [/^\{\d*,?\d*\}/, "this many times"],
    [/^\./, "any character"], [/^\^/, "the start"], [/^\$/, "the end"], [/^\|/, "or"], [/^[A-Za-z0-9_ ]+(?![*+?{])|^[^\\()[\]{}*+?.^$|]/, "exactly this"]
  ];
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function explain(p) {
    var out = [];
    while (p && out.length < 40) {
      var hit = null;
      for (var i = 0; i < WORDS.length && !hit; i++) { var m = WORDS[i][0].exec(p); if (m && m[0]) hit = [m[0], WORDS[i][1]]; }
      if (!hit) hit = [p.charAt(0), ""];
      p = p.slice(hit[0].length); out.push(hit);
    }
    return out.map(function (h) { return '<span class="rx-w"><code>' + esc(h[0]).replace(/ /g, "␣") + "</code><small>" + h[1] + "</small></span>"; }).join("");
  }

  function mount(root) {
    var ch = CH[0], on = {}, timer = null, seq = 0, solved = {};
    root.innerHTML =
      '<div class="hp-ctl rx-ch">' + CH.map(function (c, i) { return '<button type="button" class="btn small" data-c="' + i + '">' + c.name + "</button>"; }).join("") + "</div>" +
      '<p class="rx-ask"></p>' +
      '<label class="rx-lab">Pattern<span class="rx-in"><code>r"</code><input class="rx-pat" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="the pattern"><code>"</code></span></label>' +
      '<div class="hp-ctl rx-fl">' + FLAGS.map(function (f) { return '<label><input type="checkbox" data-f="' + f[0] + '"> ' + f[1] + "</label>"; }).join("") + "</div>" +
      '<div class="rx-words"></div><label class="rx-lab">Text<textarea class="rx-text" spellcheck="false" rows="4"></textarea></label>' +
      '<pre class="rx-show" aria-label="the text with the matches marked"></pre><p class="hp-note rx-note" aria-live="polite"></p><div class="rx-tab"></div>';
    var $ = function (s) { return root.querySelector(s); };
    function soon() { clearTimeout(timer); timer = setTimeout(go, 250); $(".rx-words").innerHTML = explain($(".rx-pat").value); }
    function go() {
      var my = ++seq, pat = $(".rx-pat").value, text = $(".rx-text").value, fl = Object.keys(on).filter(function (k) { return on[k]; });
      var code = ["import re, json", "pat, text, fl = json.loads(" + JSON.stringify(JSON.stringify([pat, text, fl])) + ")", "f = 0", "for x in fl: f |= getattr(re, x)",
        "try: rx = re.compile(pat, f)", "except re.error as e: _emit('bad', str(e))", "else:",
        "    names = {v: k for k, v in rx.groupindex.items()}", "    _emit('names', [names.get(i, str(i)) for i in range(1, rx.groups + 1)])",
        "    for k, m in enumerate(rx.finditer(text)):", "        if k == 200: break", "        _emit('m', m.start(), m.end(), list(m.groups()))"].join("\n");
      if (PyRT.state() !== "ready") $(".rx-note").textContent = "Starting Python…";
      PyRT.run(code, { timeout: 3000 }).then(function (r) { if (my === seq) show(r, text); });
    }
    function show(r, text) {
      var ms = [], names = [], bad = null, h = "", at = 0;
      (r.events || []).forEach(function (e) { if (e[0] === "m") ms.push(e); if (e[0] === "names") names = e[1]; if (e[0] === "bad") bad = e[1]; });
      var chars = Array.from(text);    // Python counts characters, JavaScript counts halves of some
      ms.forEach(function (m, i) {
        h += esc(chars.slice(at, m[1]).join(""));
        h += '<mark class="' + (i % 2 ? "b" : "a") + '">' + (m[1] === m[2] ? "" : esc(chars.slice(m[1], m[2]).join(""))) + "</mark>"; at = m[2];
      });
      $(".rx-show").innerHTML = h + esc(chars.slice(at).join(""));
      var found = ms.map(function (m) { return chars.slice(m[1], m[2]).join(""); }), note;
      if (bad) note = "<b>Python cannot read this pattern:</b> " + esc(bad) + ".";
      else if (r.error) note = r.timedOut ? "<b>Stopped after 3 seconds.</b> The pattern has too many ways to fail: section 8 explains." : esc(r.error.text);
      else {
        note = "<b>" + ms.length + (ms.length === 1 ? " match" : " matches") + (ms.length === 200 ? " (or more)" : "") + ".</b> ";
        if (ch.want && text === ch.text) {
          var miss = ch.want.slice(), extra = [];
          found.forEach(function (f) { var i = miss.indexOf(f); if (i >= 0) miss.splice(i, 1); else extra.push(f); });
          var g = ch.groups && ms.map(function (m) { return m[3][0]; }).join("|") !== ch.groups.join("|");
          if (!miss.length && !extra.length && !g) { solved[ch.name] = 1; note += '<b class="rx-ok">Exactly right.</b>'; }
          else note += (miss.length ? "Still to find: <code>" + miss.map(esc).join("</code>, <code>") + "</code>. " : "") + (extra.length ? "Should not be found: <code>" + extra.slice(0, 6).map(function (x) { return esc(x) || "(nothing)"; }).join("</code>, <code>") + "</code>. " : "") + (g && !miss.length && !extra.length ? "Now put the number in a group." : "");
        }
      }
      $(".rx-note").innerHTML = note;
      $(".rx-tab").innerHTML = ms.length && names.length ? '<div class="table-scroll"><table><tr><th>match</th>' + names.map(function (n) { return "<th>group " + esc(n) + "</th>"; }).join("") + "</tr>" +
        ms.slice(0, 8).map(function (m, i) { return "<tr><td><code>" + esc(found[i]) + "</code></td>" + m[3].map(function (x) { return "<td>" + (x == null ? "None" : "<code>" + esc(x) + "</code>") + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>" : "";
      buttons();
    }
    function buttons() { [].forEach.call(root.querySelectorAll("[data-c]"), function (b) { var c = CH[+b.dataset.c]; b.classList.toggle("on", c === ch); b.textContent = c.name + (solved[c.name] ? " ✓" : ""); }); }
    function pick(c, run) {
      ch = c; on = {};
      [].forEach.call(root.querySelectorAll("[data-f]"), function (b) { b.checked = false; });
      $(".rx-ask").innerHTML = esc(c.ask || "Change the pattern or the text, and watch what is found.");
      $(".rx-pat").value = c.pat; $(".rx-text").value = c.text; $(".rx-text").rows = Math.max(2, c.text.split("\n").length);
      $(".rx-show").textContent = c.text; $(".rx-tab").innerHTML = ""; $(".rx-words").innerHTML = explain(c.pat); buttons();
      if (run) go();
    }
    root.addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (b) pick(CH[+b.dataset.c], true); });
    root.addEventListener("change", function (e) { if (e.target.dataset.f) { on[e.target.dataset.f] = e.target.checked; go(); } });
    $(".rx-pat").oninput = $(".rx-text").oninput = soon;
    pick(CH[0], false);
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); go(); } }, { rootMargin: "200px" });
      io.observe(root);
    } else go();
  }
  function init() { [].forEach.call(document.querySelectorAll(".py-regx"), mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
