/* Python code cells and the small code editor shared with the Arcade. Needs runtime.js.

   <div class="pyc" [data-stdin="Ada\n21"] [data-predict='["option A","option B"]' data-answer="0"] [data-title="hello.py"]>
     <textarea>print("hello")</textarea>
   </div>

   data-stdin    shows an input box: each line is one answer typed at an input() prompt
   data-files    JSON {"name": "text"}: the files in the program's own folder when it starts (P11). They are shown under the
                 cell, and again after each run, with new and changed files marked
   data-argv     a command line for the program (P15), in a box that the learner can change; the exit code is shown after the run.
                 data-cmds is a JSON list of other command lines to try. Needs proc.js
   data-proc     subprocess.run works, for Python scripts (P15). Needs proc.js
   data-predict  the learner picks what the code prints before it runs; data-answer is the right option
   PyEd.make(textarea) -> { get(), set(text), mark(line|null), focus(), onrun }  (Ctrl+Enter runs) */
(function () {
  "use strict";

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // ---------- editor: a textarea with line numbers, Tab = 4 spaces, auto-indent after ':' ----------
  function makeEditor(ta, opt) {
    opt = opt || {};
    var wrap = el("div", "pyed"), gut = el("div", "pyed-gut");
    ta.parentNode.insertBefore(wrap, ta);
    wrap.appendChild(gut); wrap.appendChild(ta);
    ta.spellcheck = false; ta.setAttribute("autocapitalize", "off"); ta.setAttribute("autocomplete", "off"); ta.setAttribute("wrap", "off");
    ta.className = "pyed-ta";
    ta.value = ta.value.replace(/^\n/, "").replace(/\s+$/, "");
    var marked = null, ed = { onrun: null };
    function lines() { return ta.value.split("\n").length; }
    function render() {
      var n = Math.max(lines(), opt.minLines || 1), h = "";
      for (var i = 1; i <= n; i++) h += '<span' + (i === marked ? ' class="bad"' : "") + ">" + i + "</span>";
      gut.innerHTML = h;
      ta.rows = n;
    }
    ta.addEventListener("input", function () { if (marked) { marked = null; } render(); });
    ta.addEventListener("scroll", function () { gut.scrollTop = ta.scrollTop; });
    ta.addEventListener("keydown", function (e) {
      var s = ta.selectionStart, t = ta.selectionEnd, v = ta.value;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); if (ed.onrun) ed.onrun(); return; }
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        if (s === t) { ins("    "); return; }
        var a = v.lastIndexOf("\n", s - 1) + 1, block = v.slice(a, t).replace(/^/gm, "    ");
        ta.setRangeText(block, a, t, "select"); render(); return;
      }
      if (e.key === "Tab" && e.shiftKey) {
        e.preventDefault();
        var a2 = v.lastIndexOf("\n", s - 1) + 1, b2 = v.slice(a2, t).replace(/^ {1,4}/gm, "");
        ta.setRangeText(b2, a2, t, "select"); render(); return;
      }
      if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey) {
        var ls = v.lastIndexOf("\n", s - 1) + 1, cur = v.slice(ls, s), ind = cur.match(/^ */)[0];
        if (/:\s*(#.*)?$/.test(cur)) ind += "    ";
        e.preventDefault(); ins("\n" + ind);
      }
      if (e.key === "Backspace" && s === t && s > 0) {
        var ls2 = v.lastIndexOf("\n", s - 1) + 1, before = v.slice(ls2, s);
        if (before.length && /^ +$/.test(before) && before.length % 4 === 0) { e.preventDefault(); ta.setRangeText("", s - 4, s, "end"); render(); }
      }
    });
    function ins(txt) { ta.setRangeText(txt, ta.selectionStart, ta.selectionEnd, "end"); render(); }
    ed.get = function () { return ta.value; };
    ed.set = function (v) { ta.value = v.replace(/\s+$/, ""); marked = null; render(); };
    ed.mark = function (line) { marked = line || null; render(); };
    ed.focus = function () { ta.focus(); };
    ed.el = wrap;
    render();
    return ed;
  }

  // ---------- rendering run results like a terminal ----------
  function showResult(box, r, opt) {
    box.innerHTML = "";
    (r.events || []).forEach(function (ev) {
      if (ev[0] === "img") { var im = box.appendChild(el("img", "o-img")); im.alt = "The plot that the program drew"; im.src = "data:image/png;base64," + ev[1]; }
      if (ev[0] === "out" || ev[0] === "err" || ev[0] === "in") box.appendChild(el("span", "o-" + ev[0], ev[1]));
    });
    if (r.error) box.appendChild(el("span", "o-tb", (box.textContent && !/\n$/.test(box.textContent) ? "\n" : "") + r.error.text));
    if (!box.textContent && !box.querySelector("img")) box.appendChild(el("span", "o-none", opt && opt.empty || "(the program ran and printed nothing)"));
  }

  // ---------- files for a cell (P11): a fresh folder before each run, and a look at it afterwards ----------
  var DIR = "/home/pyodide/cell";
  function putFiles(files) {
    return ["import os as _os, shutil as _sh, json as _js", "_os.chdir('/')", "_sh.rmtree('" + DIR + "', ignore_errors=True)", "_os.makedirs('" + DIR + "')", "_os.chdir('" + DIR + "')",
      "import sys as _sy, importlib as _il", "_sy.dont_write_bytecode = True", "if '" + DIR + "' not in _sy.path: _sy.path.insert(0, '" + DIR + "')",   // the cell's own modules can be imported, afresh each time
      "for _n in [k for k, m in _sy.modules.items() if str(getattr(m, '__file__', '')).startswith('" + DIR + "')]: del _sy.modules[_n]", "_il.invalidate_caches()",
      "for _n, _t in _js.loads(" + JSON.stringify(JSON.stringify(files)) + ").items():",
      "    _os.makedirs(_os.path.dirname(_n) or '.', exist_ok=True)",
      "    with open(_n, 'w', encoding='utf-8', newline='') as _f: _f.write(_t)"].join("\n");
  }
  var LIST = ["import os", "for d, ds, fs in os.walk('" + DIR + "'):", "    for n in fs:", "        p = os.path.join(d, n)",
    "        with open(p, encoding='utf-8', errors='replace', newline='') as f: t = f.read(4001)",
    "        _emit('file', os.path.relpath(p, '" + DIR + "'), t)"].join("\n");
  function showFiles(box, given, now) {
    box.innerHTML = "";
    var all = now || given, names = Object.keys(all).sort();
    box.appendChild(el("div", "pyc-fh", now ? "Files after the run" : "Files in the folder"));
    if (!names.length) box.appendChild(el("span", "pyc-fnone", "(none)"));
    names.forEach(function (n) {
      var d = el("div", "pyc-f"), h = el("div", "pyc-fn", n), tag = !now ? "" : !(n in given) ? "new" : given[n] !== now[n] ? "changed" : "";
      if (tag) h.appendChild(el("em", tag, tag));
      d.appendChild(h);
      var t = all[n]; d.appendChild(el("pre", null, t === "" ? "(empty)" : t.length > 4000 ? t.slice(0, 4000) + "…" : t));
      box.appendChild(d);
    });
    if (now) Object.keys(given).forEach(function (n) { if (!(n in now)) { var d = el("div", "pyc-f gone"), h = el("div", "pyc-fn", n); h.appendChild(el("em", "gone", "gone")); d.appendChild(h); box.appendChild(d); } });
  }

  // ---------- one cell ----------
  function cell(root) {
    var ta = root.querySelector("textarea");
    if (!ta) return;
    var original = ta.value.replace(/^\n/, "").replace(/\s+$/, "");
    var head = el("div", "pyc-head");
    head.appendChild(el("span", "pyc-file", root.dataset.title || "main.py"));
    var runB = el("button", "btn small primary", "▶ Run"), resetB = el("button", "btn small", "Reset");
    runB.type = resetB.type = "button";
    runB.title = "Run (Ctrl+Enter)";
    var st = el("span", "pyc-state");
    head.appendChild(st); head.appendChild(resetB); head.appendChild(runB);
    root.insertBefore(head, ta);
    var ed = makeEditor(ta);
    var stdin = null;
    if (root.dataset.stdin != null) {
      var sw = el("div", "pyc-stdin");
      sw.appendChild(el("label", null, "Typed at the keyboard, one line per input():"));
      stdin = el("textarea"); stdin.rows = Math.max(1, root.dataset.stdin.split("\n").length); stdin.value = root.dataset.stdin.replace(/\\n/g, "\n");
      stdin.rows = stdin.value.split("\n").length;
      sw.appendChild(stdin); root.appendChild(sw);
    }
    var argv = null;
    if (root.dataset.argv != null) {
      var aw = el("div", "pyc-argv"), al = el("label");
      al.appendChild(el("code", null, "$ python3 " + (root.dataset.title || "main.py")));
      argv = el("input"); argv.value = root.dataset.argv; argv.spellcheck = false; argv.setAttribute("autocapitalize", "off"); argv.setAttribute("aria-label", "the command line");
      argv.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); run(); } });
      al.appendChild(argv); aw.appendChild(al);
      JSON.parse(root.dataset.cmds || "[]").forEach(function (c) {
        var b = el("button", "pyc-cmd", c || "(nothing)"); b.type = "button";
        b.onclick = function () { argv.value = c; run(); };
        aw.appendChild(b);
      });
      root.appendChild(aw);
    }
    var out = el("pre", "pyc-out"); out.hidden = true;
    root.appendChild(out);
    var files = root.dataset.files == null ? null : JSON.parse(root.dataset.files), fbox = null;
    if (files) { fbox = el("div", "pyc-files"); showFiles(fbox, files, null); root.appendChild(fbox); }

    // predict-before-run
    var predicted = root.dataset.predict == null, choice = -1, pbox = null;
    if (!predicted) {
      var opts = JSON.parse(root.dataset.predict), ans = +root.dataset.answer;
      pbox = el("div", "pyc-predict");
      pbox.appendChild(el("b", null, root.dataset.q || "Predict first: what will it print?"));
      var row = el("div", "pyc-opts");
      opts.forEach(function (o, i) {
        var b = el("button", "pyc-opt"); b.type = "button";
        b.appendChild(el("code", null, o));
        b.onclick = function () {
          if (choice >= 0) return;
          choice = i; predicted = true;
          [].forEach.call(row.children, function (c, j) { c.classList.add(j === ans ? "right" : (j === i ? "wrong" : "dim")); });
          var msg = el("span", "pyc-verdict " + (i === ans ? "ok" : "no"), i === ans ? "Right. Now run it to see." : "Not quite. Run it and compare.");
          pbox.appendChild(msg);
          run();
        };
        row.appendChild(b);
      });
      pbox.appendChild(row);
      var skip = el("button", "pyc-skip", "skip the prediction"); skip.type = "button";
      skip.onclick = function () { predicted = true; pbox.classList.add("skipped"); skip.remove(); run(); };
      pbox.appendChild(skip);
      root.insertBefore(pbox, head);
    }

    // Python to run before the program: its files, its command line, and what a browser lacks
    function before() {
      var s = files ? [putFiles(files)] : [];
      if (root.dataset.proc != null) s.push(PyProc.sub);
      if (argv) s.push(PyProc.argv(root.dataset.title || "main.py", argv.value));
      if (window.PyProc && /\blogging\b/.test(ed.get())) s.push(PyProc.logs);
      return s.join("\n");
    }
    function run() {
      if (!predicted) { pbox.classList.add("nudge"); setTimeout(function () { pbox.classList.remove("nudge"); }, 600); return; }
      runB.disabled = true;
      st.textContent = PyRT.state() === "ready" ? "running…" : "starting Python…";
      PyRT.run(ed.get(), { stdin: stdin ? stdin.value : "", timeout: +root.dataset.timeout || 5000, file: root.dataset.title || "main.py", setup: before(),
        onpkg: function (names) { st.textContent = "fetching " + names + ", once…"; } }).then(function (r) {
        runB.disabled = false;
        st.textContent = r.error ? (r.error.line ? "error on line " + r.error.line : r.error.type === "Timeout" ? "stopped" : "error") : "done in " + Math.max(1, Math.round(r.ms)) + " ms";
        st.className = "pyc-state " + (r.error ? "bad" : "ok");
        ed.mark(r.error && r.error.line);
        out.hidden = false;
        showResult(out, r);
        if (argv && !r.timedOut) {
          var ex = r.error ? 1 : 0;
          (r.events || []).forEach(function (e) { if (e[0] === "exit") ex = e[1]; });
          out.appendChild(el("span", "o-exit " + (ex ? "bad" : "ok"), (/\n$/.test(out.textContent) ? "" : "\n") + "exit code " + ex));
        }
        if (files && !r.timedOut) PyRT.run(LIST).then(function (q) {
          var now = {};
          q.events.forEach(function (e) { if (e[0] === "file") now[e[1]] = e[2]; });
          showFiles(fbox, files, now);
        });
        root.dispatchEvent(new CustomEvent("pyc:ran", { detail: r, bubbles: true }));
      });
    }
    ed.onrun = run;
    runB.onclick = run;
    resetB.onclick = function () { ed.set(original); out.hidden = true; st.textContent = ""; if (files) showFiles(fbox, files, null); };
    ta.addEventListener("focus", function () { PyRT.warm(); }, { once: true });
  }

  window.PyEd = { make: makeEditor, show: showResult };

  function init() {
    document.addEventListener("pyrt:status", function (e) {
      var badge = document.getElementById("pyrt-badge"), s = e.detail.state;
      if (!badge) return;
      badge.className = "pyrt-badge " + s;
      badge.textContent = s === "ready" ? "Python " + PyRT.version() + " ready" : s === "loading" ? "Loading Python (about 10 MB, once)…" : "Python could not load: check your connection";
    });
    var cells = document.querySelectorAll(".pyc");
    cells.forEach(cell);
    if (!cells.length) return;
    // start loading Python as soon as the first cell comes near the screen
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { PyRT.warm(); io.disconnect(); } }, { rootMargin: "600px" });
    cells.forEach(function (c) { io.observe(c); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
