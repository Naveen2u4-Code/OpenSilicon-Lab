/* Environment explorer for P15. Mount: <div class="py-env"></div>. Plain JavaScript: a pretended terminal that knows a few
   commands (python3 -m venv, source, deactivate, pip, which, cd, python3 tool.py), and a drawing of the Pythons they change. */
(function () {
  "use strict";
  // two projects that need different versions of one package; the versions are invented, and so is the package
  var NEED = { chipA: "1.8", chipB: "2.1" }, LATEST = "2.1";
  var TASKS = [
    ["make a virtual environment in chipA", function (s) { return !!s.venv.chipA; }],
    ["install wavetool 1.8 in it", function (s) { return s.venv.chipA && s.venv.chipA.wavetool === "1.8"; }],
    ["run chipA's tool.py", function (s) { return s.ran.chipA; }],
    ["do the same for chipB, which needs wavetool 2.1", function (s) { return s.ran.chipB; }],
    ["write down chipA's packages in requirements.txt", function (s) { return s.req.chipA; }]
  ];
  var TRY = ["pwd", "which python3", "python3 tool.py", "python3 -m venv .venv", "source .venv/bin/activate", "pip install wavetool==1.8", "pip list", "pip freeze > requirements.txt", "deactivate", "cd ../chipB"];
  function esc(t) { return String(t).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

  function mount(root) {
    var S, hist = [], hi = 0;
    root.innerHTML =
      '<div class="ev-cols"><div><pre class="ev-term" aria-live="polite"></pre><form class="ev-line"><code class="ev-prompt"></code><input spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="a command"></form>' +
      '<div class="hp-ctl ev-try">' + TRY.map(function (t) { return '<button type="button" class="btn small" data-t="' + t + '">' + esc(t) + "</button>"; }).join("") + '<button type="button" class="btn small" data-reset="1">start again</button></div></div>' +
      '<div><div class="ev-map"></div><ol class="ev-tasks"></ol></div></div>';
    var $ = function (q) { return root.querySelector(q); }, term = $(".ev-term"), inp = $(".ev-line input");
    function reset() { S = { at: "chipA", active: null, venv: {}, ran: {}, req: {} }; hist = []; term.innerHTML = '<span class="dim">Two projects, chipA and chipB. Each has a program tool.py that uses a package, wavetool:\nchipA needs version 1.8, and chipB needs 2.1.</span>\n'; draw(); }
    function prompt() { return (S.active ? "(.venv) " : "") + "~/" + S.at + "$ "; }
    function say(t, cls) { if (t) term.innerHTML += '<span class="' + (cls || "") + '">' + esc(t) + "</span>\n"; }
    function packs() { return S.active ? S.venv[S.active] : {}; }
    function python() { return S.active ? "/home/you/" + S.active + "/.venv/bin/python3" : "/usr/bin/python3"; }
    function pip(w) {
      var p = packs(), m;
      if (w[0] === "list") { say("Package    Version"); say("---------- -------"); say("pip        24.0"); if (p.wavetool) say("wavetool   " + p.wavetool); return; }
      if (w[0] === "freeze") { var txt = p.wavetool ? "wavetool==" + p.wavetool : ""; if (w[1] === ">" && w[2]) { if (w[2] === "requirements.txt" && txt) S.req[S.at] = p.wavetool; return; } return say(txt); }
      if (w[0] === "install" && !S.active && w.length > 1) return say("error: externally-managed-environment\nThis Python belongs to the operating system. Make a virtual environment.", "bad");
      if (w[0] === "install" && w[1] === "-r") {
        if (w[2] !== "requirements.txt" || !S.req[S.at]) return say("ERROR: Could not open requirements file: No such file or directory: '" + (w[2] || "") + "'", "bad");
        p.wavetool = S.req[S.at]; return say("Successfully installed wavetool-" + p.wavetool);
      }
      if (w[0] === "install" && (m = /^wavetool(?:==(\S+))?$/.exec((w[1] || "").replace(/["']/g, "")))) {
        var v = m[1] || LATEST;
        if (v !== "1.8" && v !== "2.1") return say("ERROR: Could not find a version that satisfies the requirement wavetool==" + v + " (from versions: 1.8, 2.1)", "bad");
        if (p.wavetool === v) return say("Requirement already satisfied: wavetool in ./.venv/lib/python3.12/site-packages (" + v + ")");
        var old = p.wavetool; p.wavetool = v;
        return say((old ? "Uninstalling wavetool-" + old + "\n" : "") + "Successfully installed wavetool-" + v);
      }
      if (w[0] === "install") return say("This pretended pip knows only the package wavetool.", "dim");
      if (w[0] === "uninstall") { delete p.wavetool; return say("Successfully uninstalled wavetool"); }
      say("This pretended pip knows install, uninstall, list and freeze.", "dim");
    }
    function exec(line) {
      var w = line.trim().split(/\s+/), c = w[0], m;
      if (c === "pwd") return say("/home/you/" + S.at);
      if (c === "ls") return say(["tool.py", S.req[S.at] ? "requirements.txt" : ""].filter(Boolean).join("  ") + (w[1] === "-a" && S.venv[S.at] ? "  .venv" : ""));
      if (c === "which") return say(w[1] === "pip" ? python().replace("python3", "pip") : python());
      if (c === "cd") { m = /(?:^|\/)(chip[AB])\/?$/.exec(w[1] || ""); if (!m) return say("cd: " + (w[1] || "") + ": there are only ../chipA and ../chipB here", "bad"); S.at = m[1]; return; }
      if (c === "deactivate") { if (!S.active) return say("deactivate: command not found", "bad"); S.active = null; return; }
      if (c === "source" || c === ".") {
        if (w[1] !== ".venv/bin/activate" || !S.venv[S.at]) return say("bash: " + (w[1] || "") + ": No such file or directory", "bad");
        S.active = S.at; return;
      }
      if (c === "rm" && w[1] === "-rf" && /^\.venv\/?$/.test(w[2] || "")) { delete S.venv[S.at]; if (S.active === S.at) S.active = null; return; }
      if (c === "cat" && w[1] === "requirements.txt" && S.req[S.at]) return say("wavetool==" + S.req[S.at]);
      if (c === "pip" || c === "pip3") return pip(w.slice(1));
      if (c === "python3" || c === "python") {
        if (w[1] === "-m" && w[2] === "pip") return pip(w.slice(3));
        if (w[1] === "-m" && w[2] === "venv") { if (w[3] !== ".venv") return say("Call it .venv here, please.", "dim"); S.venv[S.at] = S.venv[S.at] || {}; return; }
        if (w[1] === "tool.py") {
          var v = packs().wavetool;
          if (!v) return say("Traceback (most recent call last):\n  File \"tool.py\", line 1, in <module>\n    import wavetool\nModuleNotFoundError: No module named 'wavetool'", "bad");
          if (v !== NEED[S.at]) return say("Traceback (most recent call last):\n  File \"tool.py\", line 3, in <module>\n    wavetool." + (S.at === "chipA" ? "open_vcd" : "load") + "(\"run.vcd\")\nAttributeError: module 'wavetool' has no attribute '" + (S.at === "chipA" ? "open_vcd" : "load") + "'", "bad");
          S.ran[S.at] = true; return say("run.vcd: 1204 signals, no glitches. (wavetool " + v + ")", "good");
        }
      }
      if (c === "clear") { term.innerHTML = ""; return; }
      say(c + ": this pretended terminal knows only the commands on the buttons, and a few more", "dim");
    }
    function box(title, sub, p, on, note) { return '<div class="ev-box' + (on ? " on" : "") + '"><b>' + title + "</b><small>" + sub + '</small><div class="ev-p">' + (p.wavetool ? '<span class="px-i out">wavetool ' + p.wavetool + "</span>" : '<span class="px-none">' + (note || "no packages") + "</span>") + "</div></div>"; }
    function draw() {
      $(".ev-prompt").textContent = prompt();
      $(".ev-map").innerHTML = box("the system's Python", "/usr/bin/python3", {}, !S.active, "pip may not install here") + ["chipA", "chipB"].map(function (n) {
        return S.venv[n] ? box(n + "/.venv", "for " + n + ", which needs " + NEED[n], S.venv[n], S.active === n) : '<div class="ev-box none"><b>' + n + "</b><small>needs wavetool " + NEED[n] + "; no environment yet</small></div>";
      }).join("") + '<p class="ev-cap">The framed one is the Python that <code>python3</code> means now.</p>';
      $(".ev-tasks").innerHTML = TASKS.map(function (t) { return '<li class="' + (t[1](S) ? "done" : "") + '">' + t[0] + (t[1](S) ? " ✓" : "") + "</li>"; }).join("");
      term.scrollTop = term.scrollHeight;
    }
    function enter(line) {
      if (!line.trim()) return;
      hist.push(line); hi = hist.length;
      term.innerHTML += '<span class="cmd">' + esc(prompt() + line) + "</span>\n";
      exec(line); draw();
    }
    $(".ev-line").onsubmit = function (e) { e.preventDefault(); enter(inp.value); inp.value = ""; };
    inp.addEventListener("keydown", function (e) {
      if (e.key === "ArrowUp" && hi > 0) { e.preventDefault(); inp.value = hist[--hi]; }
      if (e.key === "ArrowDown" && hi < hist.length) { e.preventDefault(); inp.value = hist[++hi] || ""; }
    });
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-t]");
      if (b) { var t = b.dataset.t; if (/^cd/.test(t)) t = "cd ../" + (S.at === "chipA" ? "chipB" : "chipA"); enter(t); }
      if (e.target.closest("[data-reset]")) reset();
    });
    reset();
  }
  function init() { [].forEach.call(document.querySelectorAll(".py-env"), mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
