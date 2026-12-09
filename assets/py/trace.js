/* Loop tracer for P04 (and later lessons): runs real Python with sys.settrace and replays it line by line.
   Mount: <div class="py-trace" data-presets='{"name": "code", ...}'><textarea>code</textarea></div>
   data-mode="heap" (P06 on): instead of a table of values, draw names, the list, tuple, dict and set objects they
   refer to (from P10 on also objects of the learner's own classes, such as linked-list nodes), and arrows between them, so that aliasing (two names, one list) and copying can be seen.
   Needs runtime.js and cells.js (PyEd). Each step is "about to run line N", with the variables at that moment. */
(function () {
  "use strict";
  var LIMIT = 500;

  // Python run before the learner's code: records every line of main.py and the variables before it runs
  var SETUP = [
    "import sys as _sys, re as _re",
    "from dis import opmap as _ops",
    "_SKIP = ('module', 'function', 'builtin_function_or_method', 'type')",
    "_N = [0]",
    "def _mine(v):",        // an object of a class written in the learner's program, such as Node
    "    return type(v).__module__ == '__main__' and hasattr(v, '__dict__') and not isinstance(v, (type, list, dict, tuple, set))",
    "def _show(v):",        // <__main__.Node object at 0x1a2b3c> means little to a beginner
    "    if _mine(v) and type(v).__repr__ is object.__repr__: return 'a ' + type(v).__name__",
    "    return 'a generator' if type(v).__name__ == 'generator' else _re.sub(r'^<(function )?(.*?)( object)? at 0x[0-9a-fA-F]+>$', r'<\\1\\2>', repr(v))",
    "def _vars(d):",
    "    out = {}",
    "    for k, v in d.items():",
    "        if k.startswith(('_', '.')) or k == 'input' or type(v).__name__ in _SKIP: continue",
    "        r = _show(v)",
    "        out[k] = r if len(r) <= 60 else r[:57] + '...'",
    "    return out",
    "def _tr(frame, event, arg):",
    "    if frame.f_code.co_filename != 'main.py': return None",
    "    if frame.f_code.co_name == '__init__' or frame.f_code.co_name != '<module>' and not frame.f_code.co_flags & 1: return None",   // making an object is one step, and a class body is not a call
    "    if event == 'return' and frame.f_code.co_name != '<module>':",
    "        depth, f = 0, frame.f_back",
    "        while f is not None:",
    "            depth += f.f_code.co_filename == 'main.py'",
    "            f = f.f_back",
    "        r = _show(arg)",
    "        _emit('step', frame.f_lineno, _vars(frame.f_locals), frame.f_code.co_name, depth, r if len(r) <= 60 else r[:57] + '...', bool(frame.f_code.co_flags & 32) and frame.f_lasti >= 0 and frame.f_code.co_code[frame.f_lasti] in (_ops['YIELD_VALUE'], _ops['RESUME']))",
    "    if event == 'line':",
    "        _N[0] += 1",
    "        if _N[0] > " + LIMIT + ":",
    "            _sys.settrace(None)",
    "            raise RuntimeError('the tracer stops after " + LIMIT + " steps (is the loop ending?)')",
    "        depth, f = 0, frame.f_back",
    "        while f is not None:",
    "            depth += f.f_code.co_filename == 'main.py'",
    "            f = f.f_back",
    "        _emit('step', frame.f_lineno, _vars(frame.f_locals), frame.f_code.co_name, depth)",
    "    return _tr",
    "_sys.settrace(_tr)"
  ].join("\n");
  // heap mode: _vars returns [names, objects]. A name or a list item is ['val', repr] or ['ref', 'o<id>'];
  // an object is [type name, items, length]; a dict's items are [key repr, ref]. Lists, tuples, dicts and sets are
  // drawn as objects (up to 10 items, 4 levels deep); a set's items are shown in the order Python iterates them.
  var HEAP_VARS = [
    "def _short(r):",
    "    return r if len(r) <= 24 else r[:21] + '...'",
    "def _vars(d):",
    "    names, objs = {}, {}",
    "    def ref(v, depth):",
    "        if _mine(v):",
    "            i = 'o' + str(id(v))",
    "            if i not in objs:",
    "                if len(objs) >= 24: return ['val', '...']",
    "                objs[i] = None",
    "                objs[i] = [type(v).__name__, [[k, ref(x, 1)] for k, x in list(vars(v).items())[:10]], len(vars(v)), 'obj']",
    "            return ['ref', i]",
    "        if (type(v) in (list, tuple, dict, set, frozenset) or type(v).__name__ == 'deque') and depth < 4:",
    "            i = 'o' + str(id(v))",
    "            if i not in objs:",
    "                objs[i] = None",
    "                if type(v) is dict:",
    "                    its = [[_short(repr(k)), ref(x, depth + 1)] for k, x in list(v.items())[:10]]",
    "                else:",
    "                    its = [ref(x, depth + 1) for x in list(v)[:10]]",
    "                objs[i] = [type(v).__name__, its, len(v)]",
    "            return ['ref', i]",
    "        return ['val', _short(repr(v))]",
    "    for k, v in d.items():",
    "        if k.startswith('_') or k == 'input' or type(v).__name__ in _SKIP: continue",
    "        names[k] = ref(v, 0)",
    "    return [names, objs]"
  ].join("\n");
  var TEARDOWN = "_sys.settrace(None)\n_emit('step', 0, _vars(globals()))";

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function mount(root) {
    var heap = root.dataset.mode === "heap", setupCode = heap ? SETUP + "\n" + HEAP_VARS : SETUP;
    var ta = root.querySelector("textarea"), presets = {};
    try { presets = JSON.parse(root.dataset.presets || "{}"); } catch (e) { /* no presets */ }
    var bar = el("div", "pt-bar");
    Object.keys(presets).forEach(function (name, i) {
      var b = el("button", "btn small" + (i === 0 ? " on" : ""), name); b.type = "button";
      b.onclick = function () {
        [].forEach.call(bar.querySelectorAll(".btn"), function (x) { x.classList.remove("on"); });
        b.classList.add("on"); ed.set(presets[name]); trace();
      };
      bar.appendChild(b);
    });
    root.insertBefore(bar, ta);
    if (!ta.value.trim() && Object.keys(presets).length) ta.value = presets[Object.keys(presets)[0]];
    var ed = PyEd.make(ta, { minLines: 3 }), edWrap = ta.parentNode;
    var go = el("button", "btn primary small", "▶ Trace it"); go.type = "button";
    var tip = el("span", "pt-tip", "Write or change the code, then trace it (Ctrl+Enter).");
    var edbar = el("div", "pt-edbar"); edbar.appendChild(go); edbar.appendChild(tip);
    root.appendChild(edbar);
    // the editor and the step view take turns: while stepping, the code is shown in the step view
    var editing = true;
    function editMode(on) {
      editing = on; edWrap.hidden = !on; view.hidden = on;
      go.textContent = on ? "▶ Trace it" : "✎ Edit the code";
      tip.textContent = on ? "Write or change the code, then trace it (Ctrl+Enter)." : "Step with the buttons, the slider or the ← → keys.";
      if (on) ed.focus();
    }

    var view = el("div", "pt-view"); view.hidden = true;
    view.innerHTML =
      '<div class="pt-left"><div class="pt-code"></div></div>' +
      '<div class="pt-right">' +
      '<div class="pt-ctl"><button type="button" class="btn small" data-d="first" title="first step">⏮</button>' +
      '<button type="button" class="btn small" data-d="-1" title="previous step (←)">◀</button>' +
      '<button type="button" class="btn small" data-d="1" title="next step (→)">▶</button>' +
      '<button type="button" class="btn small" data-d="last" title="last step">⏭</button>' +
      '<input type="range" class="pt-slider" min="0" value="0" aria-label="step"></div>' +
      '<div class="pt-where"></div>' +
      (heap ? '<div class="ph-heap"><div class="ph-cols"><div class="ph-names"></div><div class="ph-objs"></div></div><svg class="ph-svg"></svg></div>' : "") +
      '<table class="pt-vars"' + (heap ? " hidden" : "") + '><thead><tr><th>variable</th><th>value</th></tr></thead><tbody></tbody></table>' +
      '<div class="pt-outlab">printed so far</div><pre class="pt-out"></pre></div>';
    root.appendChild(view);
    var codeBox = view.querySelector(".pt-code"), slider = view.querySelector(".pt-slider"), where = view.querySelector(".pt-where"),
      tbody = view.querySelector("tbody"), out = view.querySelector(".pt-out");
    var steps = [], err = null, src = "", k = 0, objNo = {};

    function trace() {
      src = ed.get();
      go.disabled = true; go.textContent = PyRT.state() === "ready" ? "Tracing…" : "Starting Python…";
      PyRT.run(src, { setup: setupCode, teardown: TEARDOWN, timeout: 6000 }).then(function (r) {
        go.disabled = false;
        // turn the event list into steps, each with the output printed before it
        steps = []; var printed = "";
        (r.events || []).forEach(function (e) {
          if (e[0] === "out" || e[0] === "err" || e[0] === "in") printed += e[1];
          if (e[0] === "step") steps.push({ line: e[1], vars: e[2], fn: e[3], depth: e[4] || 0, ret: e.length > 5 ? e[5] : null, yields: !!e[6], out: printed });
        });
        err = r.error;
        if (err) steps.push({ line: -1, vars: steps.length ? steps[steps.length - 1].vars : (heap ? [{}, {}] : {}), out: printed, errLine: err.line });
        // heap mode: number the objects in order of first appearance, so "list 1" keeps its name for the whole trace
        objNo = {}; var nObj = 0;
        if (heap) steps.forEach(function (st) { Object.keys(st.vars[1] || {}).forEach(function (o) { if (!objNo[o]) objNo[o] = ++nObj; }); });
        else if (steps.length) steps[steps.length - 1].out = printed;
        var lines = src.split("\n");
        codeBox.innerHTML = "";
        lines.forEach(function (t, i) {
          var row = el("div", "pt-line"); row.dataset.n = i + 1;
          row.appendChild(el("span", "pt-n", String(i + 1)));
          row.appendChild(el("span", "pt-t", t || " "));
          row.appendChild(el("span", "pt-count"));
          codeBox.appendChild(row);
        });
        editMode(false);
        slider.max = Math.max(steps.length - 1, 0);
        show(0);
      });
    }
    function show(i) {
      if (!steps.length) { where.textContent = "Nothing to trace: the program has no lines that run."; return; }
      k = Math.max(0, Math.min(i, steps.length - 1)); slider.value = k;
      var s = steps[k], prev = k ? steps[k - 1].vars : {};
      // how many times each line has run up to and including this step
      var runs = {};
      for (var j = 0; j <= k; j++) if (steps[j].line > 0 && steps[j].ret == null) runs[steps[j].line] = (runs[steps[j].line] || 0) + 1;
      [].forEach.call(codeBox.children, function (row) {
        var n = +row.dataset.n;
        row.classList.toggle("cur", n === s.line && s.ret == null);
        row.classList.toggle("ret", n === s.line && s.ret != null);
        row.classList.toggle("bad", s.line === -1 && n === s.errLine);
        row.querySelector(".pt-count").textContent = runs[n] ? "×" + runs[n] : "";
      });
      // inside a function: say which one, and how many calls deep (for recursion)
      var inFn = s.fn && s.fn !== "<module>" ? ', inside <code>' + escapeHtml(s.fn) + "()</code>" + (s.depth > 1 ? ", " + s.depth + " calls deep" : "") : "";
      if (s.line > 0 && s.ret != null) where.innerHTML = "Step <b>" + (k + 1) + "</b> of " + steps.length + ': <code>' + escapeHtml(s.fn) + "()</code> " + (s.depth > 1 ? "(" + s.depth + " calls deep) " : "") + (s.yields ? 'yields <b class="pt-ret">' + escapeHtml(s.ret) + "</b> and pauses on line " : 'returns <b class="pt-ret">' + escapeHtml(s.ret) + "</b> from line ") + s.line;
      else if (s.line > 0) where.innerHTML = "Step <b>" + (k + 1) + "</b> of " + steps.length + ": about to run <b>line " + s.line + "</b>" + inFn;
      else if (s.line === 0) where.innerHTML = "Step <b>" + (k + 1) + "</b> of " + steps.length + ": <b>the program has finished</b>";
      else where.innerHTML = 'Step <b>' + (k + 1) + "</b> of " + steps.length + ': <span class="pt-err">' + err.type + (err.line ? " on line " + err.line : "") + ": " + escapeHtml(err.msg) + "</span>";
      view.querySelector(".pt-vars th").textContent = inFn && s.line > 0 ? "local variable of " + s.fn + "()" : "variable";
      if (heap) { drawHeap(s.vars, k ? steps[k - 1].vars : [{}, {}], s.line === 0); out.textContent = s.out || ""; out.classList.toggle("empty", !s.out); return; }
      var names = Object.keys(s.vars);
      tbody.innerHTML = names.length ? "" : '<tr><td colspan="2" class="pt-none">' + (s.line === 0 ? "no variables" : "no variables yet") + "</td></tr>";
      names.forEach(function (n) {
        var tr = el("tr", prev[n] === undefined ? "new" : prev[n] !== s.vars[n] ? "changed" : "");
        tr.appendChild(el("td", null, n)); tr.appendChild(el("td", null, s.vars[n]));
        tbody.appendChild(tr);
      });
      out.textContent = s.out || "";
      out.classList.toggle("empty", !s.out);
    }
    // names on the left, objects on the right, an arrow from each reference to the object it refers to
    function drawHeap(snap, prevSnap, finished) {
      var names = snap[0] || {}, objs = snap[1] || {}, pn = prevSnap[0] || {}, po = prevSnap[1] || {};
      var hp = view.querySelector(".ph-heap"), nb = hp.querySelector(".ph-names"), ob = hp.querySelector(".ph-objs"), svg = hp.querySelector(".ph-svg");
      function cell(r) { return r[0] === "ref" ? '<span class="ph-dot" data-to="' + r[1] + '"></span>' : '<span class="ph-val">' + escapeHtml(r[1]) + "</span>"; }
      var keys = Object.keys(names);
      nb.innerHTML = '<div class="ph-h">names</div>' + (keys.length ? keys.map(function (n) {
        var ch = pn[n] === undefined ? " new" : JSON.stringify(pn[n]) !== JSON.stringify(names[n]) ? " changed" : "";
        return '<div class="ph-name' + ch + '"><span class="ph-nm">' + escapeHtml(n) + '</span><span class="ph-box">' + cell(names[n]) + "</span></div>";
      }).join("") : '<div class="pt-none">' + (finished ? "no variables" : "no variables yet") + "</div>");
      var ids = Object.keys(objs).sort(function (a, b) { return objNo[a] - objNo[b]; });
      ob.innerHTML = '<div class="ph-h">objects</div>' + (ids.length ? ids.map(function (id) {
        var o = objs[id], ch = !po[id] ? " new" : JSON.stringify(po[id]) !== JSON.stringify(o) ? " changed" : "";
        var dict = o[0] === "dict" || o[3] === "obj", unordered = o[0] === "set" || o[0] === "frozenset";
        return '<div class="ph-obj ' + (o[3] === "obj" ? "dict inst" : o[0]) + ch + '" data-id="' + id + '"><div class="ph-oh">' + o[0] + " " + objNo[id] + (o[0] === "tuple" || o[0] === "frozenset" ? " · cannot change" : unordered ? " · no order" : o[0] === "deque" ? " · both ends" : "") + "</div>" +
          '<div class="ph-items">' + (o[1].length ? o[1].map(function (r, i) {
            return '<div class="ph-it">' + (dict ? '<span class="ph-key">' + escapeHtml(r[0]) + "</span>" + cell(r[1]) : unordered ? cell(r) : '<span class="ph-ix">' + i + "</span>" + cell(r)) + "</div>";
          }).join("") : '<span class="ph-empty">empty</span>') +
          (o[2] > o[1].length ? '<div class="ph-it more">… ' + (o[2] - o[1].length) + " more</div>" : "") + "</div></div>";
      }).join("") : '<div class="pt-none">no lists, tuples, dicts or sets</div>');
      // arrows, once the boxes have their positions
      var box = hp.getBoundingClientRect(), d = "";
      svg.setAttribute("width", box.width); svg.setAttribute("height", box.height);
      [].forEach.call(hp.querySelectorAll(".ph-dot"), function (dot) {
        var tgt = ob.querySelector('.ph-obj[data-id="' + dot.dataset.to + '"]');
        if (!tgt) return;
        var a = dot.getBoundingClientRect(), t = tgt.getBoundingClientRect();
        var x1 = a.left + a.width / 2 - box.left, y1 = a.top + a.height / 2 - box.top, inObj = dot.closest(".ph-obj");
        var x2 = t.left - box.left - 2, y2 = t.top + 14 - box.top;
        if (inObj && t.left <= a.left) { x2 = t.left + 18 - box.left; y2 = t.top - box.top - 2; }   // a list inside a list: point at its top
        var from = inObj && inObj.getBoundingClientRect();
        if (from && inObj.classList.contains("inst") && Math.abs(from.top - t.top) < 4 && t.left <= from.left) {   // back to a node in the same row: loop underneath
          x2 = t.left + (tgt === inObj ? 12 : t.width * 0.6) - box.left; y2 = t.bottom - box.top + 2;
          d += '<path d="M' + x1 + " " + y1 + " C" + x1 + " " + (y2 + 28) + " " + x2 + " " + (y2 + 28) + " " + x2 + " " + y2 + '"/><circle cx="' + x2 + '" cy="' + y2 + '" r="3.5"/>';
          return;
        }
        var mx = (x1 + x2) / 2;
        d += '<path d="M' + x1 + " " + y1 + " C" + mx + " " + y1 + " " + mx + " " + y2 + " " + x2 + " " + y2 + '"/>' +
          '<circle cx="' + x2 + '" cy="' + y2 + '" r="3.5"/>';
      });
      svg.innerHTML = d;
    }
    function escapeHtml(t) { return String(t).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

    go.onclick = function () { if (editing) trace(); else editMode(true); };
    ed.onrun = trace;
    slider.addEventListener("input", function () { show(+slider.value); });
    if (heap) window.addEventListener("resize", function () { if (!editing && steps.length) show(k); });
    view.querySelector(".pt-ctl").addEventListener("click", function (e) {
      var d = e.target.dataset && e.target.dataset.d;
      if (!d) return;
      show(d === "first" ? 0 : d === "last" ? steps.length - 1 : k + +d);
    });
    view.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); show(k + (e.key === "ArrowRight" ? 1 : -1)); }
    });
    view.tabIndex = 0;
    // start Python when the tracer comes into view, as the code cells do
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); trace(); } }, { rootMargin: "200px" });
      io.observe(root);
    } else trace();
  }

  function init() { document.querySelectorAll(".py-trace").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
