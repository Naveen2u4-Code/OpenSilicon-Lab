/* PyRT: real CPython in the browser (Pyodide, WebAssembly), run in a Web Worker so that an
   endless loop can be stopped. Shared by the Python lesson cells (cells.js) and the Arcade (arcade.js).

   PyRT.run(src, { stdin: "line1\nline2", setup: "python run before src", teardown: "python run after it", file: "main.py", timeout: 5000 })
     -> Promise<{ events: [[kind, ...]], error: null | {type, msg, line, text}, timedOut, ms }>
   events: ["out", text] stdout, ["err", text] stderr, ["in", text] a line read by input(),
           ["img", base64] a Matplotlib figure, as PNG,
           plus anything the setup code emits with _emit(kind, ...).
   A program that imports numpy, scipy, matplotlib or pandas (P16) has them fetched first, which does not count towards the time
   limit; opt.onpkg("NumPy") is called meanwhile.
   PyRT.warm() starts loading; PyRT.onstatus = function (state, detail) {} ("loading" | "ready" | "error"). */
(function () {
  "use strict";
  var CDN = "https://cdn.jsdelivr.net/pyodide/v0.29.5/full/";

  // Python side: runs the learner's code as main.py and reports output and errors like a terminal would.
  var RUNNER = [
    "import sys, json, builtins, traceback, linecache",
    "_EV = []",
    "_LIMIT = [0]",
    "class _Stream:",
    "    def __init__(self, kind): self.kind = kind",
    "    def write(self, text):",
    "        text = str(text)",
    "        _LIMIT[0] += len(text)",
    "        if _LIMIT[0] > 200000:",
    "            raise RuntimeError('too much output: more than 200 000 characters (is a loop printing forever?)')",
    "        if text:",
    "            if _EV and _EV[-1][0] == self.kind and len(_EV[-1]) == 2: _EV[-1][1] += text",
    "            else: _EV.append([self.kind, text])",
    "        return len(text)",
    "    def flush(self): pass",
    "def _emit(*a):",
    "    _EV.append(list(a))",
    "def _figs(*a, **k):",
    "    m = sys.modules.get('matplotlib.pyplot')",
    "    if m is None: return",
    "    import io, base64",
    "    for n in m.get_fignums():",
    "        b = io.BytesIO()",
    "        m.figure(n).savefig(b, format='png', dpi=110)",
    "        _EV.append(['img', base64.b64encode(b.getvalue()).decode()])",
    "    m.close('all')",
    "def _run(src, stdin, setup, fname='main.py', teardown=''):",
    "    global _EV",
    "    _EV = []; _LIMIT[0] = 0",
    "    lines = stdin.split('\\n') if stdin else []",
    "    if lines and lines[-1] == '': lines.pop()",
    "    pos = [0]",
    "    def _input(prompt=''):",
    "        sys.stdout.write(str(prompt))",
    "        if pos[0] >= len(lines):",
    "            raise EOFError('EOF when reading a line (the program asked for more input than was given)')",
    "        v = lines[pos[0]]; pos[0] += 1",
    "        _EV.append(['in', v + '\\n'])",
    "        return v",
    "    ns = {'__name__': '__main__', '__builtins__': builtins, 'input': _input, '_emit': _emit}",
    "    linecache.cache[fname] = (len(src), None, src.splitlines(True), fname)",
    "    _m = sys.modules.get('matplotlib.pyplot')",
    "    if _m is not None:",
    "        _m.close('all'); _m.rcdefaults(); _m.show = _figs",
    "    old = sys.stdout, sys.stderr",
    "    sys.stdout, sys.stderr = _Stream('out'), _Stream('err')",
    "    err = None",
    "    try:",
    "        if setup: exec(compile(setup, '<arcade>', 'exec'), ns)",
    "        exec(compile(src, fname, 'exec'), ns)",
    "        if teardown: exec(compile(teardown, '<arcade>', 'exec'), ns)",
    "        _figs()",
    "    except SystemExit:",
    "        pass",
    "    except BaseException as e:",
    "        te = traceback.TracebackException.from_exception(e)",
    "        te.stack = traceback.StackSummary.from_list([f for f in te.stack if f.filename == fname])",
    "        line = te.stack[-1].lineno if te.stack else (e.lineno if isinstance(e, SyntaxError) else None)",
    "        err = {'type': type(e).__name__, 'msg': str(e), 'line': line, 'text': ''.join(te.format())}",
    "    finally:",
    "        sys.settrace(None)",
    "        sys.stdout, sys.stderr = old",
    "    return json.dumps({'events': _EV, 'error': err})"
  ].join("\n");

  var WORKER = [
    'importScripts("' + CDN + 'pyodide.js");',
    "var py = null;",
    "var ready = loadPyodide({ indexURL: '" + CDN + "' }).then(function (p) { py = p; py.runPython(self.RUNNER); postMessage({ type: 'ready', version: py.runPython('import sys; sys.version.split()[0]') }); })",
    "  .catch(function (e) { postMessage({ type: 'fatal', error: String(e) }); });",
    // packages, and the Python that imports them in advance: the first import is slow, and should not eat up the time limit
    "var PKG = { numpy: 'import numpy', scipy: 'import scipy.stats, scipy.optimize, scipy.signal', matplotlib: \"import matplotlib; matplotlib.use('agg'); import matplotlib.pyplot\", pandas: 'import pandas' }, have = {};",
    "function fetchFor(d) {",
    "  var t = [d.src, d.setup, d.teardown].join('\\n'), want = Object.keys(PKG).filter(function (p) { return !have[p] && (p === 'matplotlib' && /pandas/.test(t) && /[.](plot|hist|boxplot)[.(]/.test(t) || new RegExp('^[ \\\\t]*(import|from)[ \\\\t][^\\\\n]*\\\\b' + p + '\\\\b', 'm').test(t)); });",
    "  if (!want.length) return Promise.resolve();",
    "  postMessage({ type: 'pkg', id: d.id, names: want });",
    "  return py.loadPackage(want, { messageCallback: function () {} }).then(function () { want.forEach(function (p) { py.runPython(PKG[p]); have[p] = 1; }); });",
    "}",
    "onmessage = function (ev) {",
    "  var d = ev.data;",
    "  if (d.type === 'init') { self.RUNNER = d.runner; return; }",
    // one after another: a run waits for the packages of the one before it
    "  ready = ready.then(function () { return fetchFor(d); }).then(function () {",
    "    postMessage({ type: 'start', id: d.id });",
    "    var t0 = performance.now(), r;",
    "    try { r = JSON.parse(py.globals.get('_run')(d.src, d.stdin || '', d.setup || '', d.file || 'main.py', d.teardown || '')); }",
    "    catch (e) { r = { events: [], error: { type: 'InternalError', msg: String(e), line: null, text: String(e) } }; }",
    "    r.ms = performance.now() - t0; r.id = d.id;",
    "    postMessage({ type: 'result', result: r });",
    "  }).catch(function (e) {",
    "    postMessage({ type: 'result', result: { id: d.id, ms: 0, events: [], error: { type: 'LoadError', msg: 'a package could not be loaded', line: null, text: 'A package could not be loaded. Check your internet connection and run again.\\n(' + e + ')' } } });",
    "  });",
    "};"
  ].join("\n");

  var worker = null, state = "idle", version = "", waiting = {}, queue = [], seq = 0, readyWaiters = [];
  var api = { onstatus: null };
  function status(s, d) { state = s; if (api.onstatus) api.onstatus(s, d); document.dispatchEvent(new CustomEvent("pyrt:status", { detail: { state: s, detail: d } })); }

  function start() {
    if (worker) return;
    status("loading");
    var url = URL.createObjectURL(new Blob(["self.RUNNER=" + JSON.stringify(RUNNER) + ";\n" + WORKER], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.onmessage = function (ev) {
      var m = ev.data;
      if (m.type === "ready") { version = m.version; status("ready", "Python " + version); readyWaiters.splice(0).forEach(function (f) { f(); }); }
      else if (m.type === "fatal") { status("error", m.error); fail(m.error); }
      else if (m.type === "pkg") { var q = waiting[m.id]; if (q && q.onpkg) q.onpkg(m.names.map(function (n) { return { numpy: "NumPy", scipy: "SciPy", matplotlib: "Matplotlib" }[n] || n; }).join(" and ")); }
      else if (m.type === "start") { if (waiting[m.id]) waiting[m.id].arm(); }
      else if (m.type === "result") {
        var w = waiting[m.result.id];
        // the interpreter itself died (a very deep recursion inside Python, or no memory left): it can never run again, so start a new one
        var dead = m.result.error && m.result.error.type === "InternalError";
        if (dead) {
          m.result.error = { type: "Crash", msg: "Python crashed in the browser", line: null,
            text: "This program crashed Python in your browser: it recursed too deeply, or ran out of memory.\nPython is starting again. Deleting a very long linked list can do this; a shorter one works." };
          restart();
        }
        if (w) { clearTimeout(w.timer); delete waiting[m.result.id]; w.resolve(m.result); }
      }
    };
    worker.onerror = function (e) { status("error", e.message || "the Python worker failed to start"); fail(e.message); };
  }
  function fail(msg) {
    Object.keys(waiting).forEach(function (id) {
      clearTimeout(waiting[id].timer);
      waiting[id].resolve({ events: [], error: { type: "LoadError", msg: "Python could not be loaded: " + msg, line: null, text: "Python could not be loaded. Check your internet connection and reload the page.\n(" + msg + ")" } });
      delete waiting[id];
    });
    if (worker) { worker.terminate(); worker = null; }
  }
  function restart() { if (worker) worker.terminate(); worker = null; start(); }

  api.warm = function () { start(); };
  api.state = function () { return state; };
  api.version = function () { return version; };
  api.whenReady = function () { start(); return state === "ready" ? Promise.resolve() : new Promise(function (r) { readyWaiters.push(r); }); };
  api.run = function (src, opt) {
    opt = opt || {};
    start();
    var id = ++seq;
    return new Promise(function (resolve) {
      var limit = opt.timeout || 5000, armed = false;
      var w = waiting[id] = { resolve: resolve, timer: null, onpkg: opt.onpkg };
      // the time limit counts from when the program starts, not from when Python or a package began to download
      w.arm = function () {
        if (!waiting[id] || armed) return;
        armed = true;
        w.timer = setTimeout(function () {
          if (!waiting[id]) return;
          delete waiting[id];
          resolve({ events: [], timedOut: true, error: { type: "Timeout", msg: "stopped after " + limit / 1000 + " s", line: null,
            text: "Stopped: the program was still running after " + limit / 1000 + " seconds.\nIs there a loop that never ends?" } });
          restart();
        }, limit);
      };
      worker.postMessage({ id: id, src: src, stdin: opt.stdin || "", setup: opt.setup || "", file: opt.file || "main.py", teardown: opt.teardown || "" });
    });
  };
  window.PyRT = api;
})();
