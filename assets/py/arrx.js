/* Array explorer for P16. Mount: <div class="py-arr"></div>. Needs runtime.js. The learner types an expression; real NumPy works it
   out, and the cells that were picked, the direction of a sum, or the stretching of a smaller array (broadcasting) are drawn. */
(function () {
  "use strict";
  var TRY = [["pick", ["A[1]", "A[:, 2]", "A[1, 2]", "A[1:3, ::2]", "A[-1, ::-1]", "A[A > 50]"]],
    ["add up", ["A.sum()", "A.sum(axis=0)", "A.sum(axis=1)", "A.max(axis=1)"]],
    ["broadcast", ["A * 10", "A + r", "A + c", "r + c", "A + A[:, 0]"]],
    ["reshape", ["A.T", "A.reshape(2, 12)", "A @ r", "A > 50"]]];
  var PY = [
    "import numpy as np, ast",
    "A = np.array([[12, 55, 31, 8, 70, 24], [43, 19, 62, 5, 38, 91], [27, 84, 16, 59, 3, 47], [66, 2, 35, 78, 50, 14]])",
    "r = np.array([1, 2, 3, 4, 5, 6])",
    "c = np.array([[100], [200], [300], [400]])",
    "_I = np.arange(24).reshape(4, 6)",
    "def _txt(x): return 'True' if x is True else 'False' if x is False else f'{x:.4g}' if isinstance(x, float) else str(x)",
    "def _box(x, shape=None):",
    "    x = np.asarray(x)",
    "    own = (1,) * (2 - x.ndim) + x.shape",
    "    full = np.atleast_2d(np.broadcast_to(x, shape) if shape is not None else x)",
    "    return {'rows': [[_txt(v) for v in w] for w in full.tolist()], 'own': own, 'shape': str(x.shape), 'dtype': str(x.dtype)}",
    "_o = {}",
    "try:",
    "    _t = ast.parse(_e, mode='eval').body",
    "    _v = eval(_e)",
    "    _n = np.asarray(_v)",
    "    if _n.ndim > 2 or _n.size > 60: raise ValueError('that result is too big to draw')",
    "    if _n.dtype == object: raise ValueError('that is not an array')",
    "    _o['res'] = _box(_v)",
    "    _o['scalar'] = _n.ndim == 0",
    "    if isinstance(_t, ast.Subscript) and isinstance(_t.value, ast.Name) and _t.value.id == 'A':",
    "        _t.value.id = '_I'",
    "        _o['pick'] = np.asarray(eval(ast.unparse(_t))).ravel().tolist()",
    "    elif isinstance(_t, ast.Call) and isinstance(_t.func, ast.Attribute) and isinstance(_t.func.value, ast.Name) and _t.func.value.id == 'A':",
    "        for _k in _t.keywords:",
    "            if _k.arg == 'axis' and isinstance(_k.value, ast.Constant): _o['axis'] = _k.value.value",
    "    elif isinstance(_t, ast.BinOp) and not isinstance(_t.op, ast.MatMult):",
    "        _l, _r = eval(ast.unparse(_t.left)), eval(ast.unparse(_t.right))",
    "        if np.ndim(_l) + np.ndim(_r) and np.shape(_l) != np.shape(_r): _o['ops'] = [_box(_l, _n.shape), _box(_r, _n.shape), ast.unparse(_t.left), ast.unparse(_t.right)]",
    "except Exception as x:",
    "    _o['err'] = type(x).__name__ + ': ' + str(x)",
    "_emit('arr', _o)"
  ].join("\n");
  var A0 = [[12, 55, 31, 8, 70, 24], [43, 19, 62, 5, 38, 91], [27, 84, 16, 59, 3, 47], [66, 2, 35, 78, 50, 14]];
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function grid(name, rows, sub, cls) {
    return '<figure class="ax-f"><figcaption><code>' + esc(name) + "</code> <small>" + esc(sub) + '</small></figcaption><div class="ax-scroll"><table class="ax-g">' + rows.map(function (w, i) {
      return "<tr>" + w.map(function (v, j) { return '<td class="' + (cls ? cls(i, j) : "") + '">' + esc(v) + "</td>"; }).join("") + "</tr>";
    }).join("") + "</table></div></figure>";
  }
  function mount(root) {
    var tok = 0;
    root.innerHTML = '<form class="ax-line"><label>Expression <input spellcheck="false" autocapitalize="off" autocomplete="off" value="A[1:3, ::2]"></label><button class="btn small primary">Work it out</button></form>' +
      TRY.map(function (g) { return '<div class="ax-try"><span>' + g[0] + "</span>" + g[1].map(function (t) { return '<button type="button" class="pyc-cmd" data-e="' + esc(t) + '">' + esc(t) + "</button>"; }).join("") + "</div>"; }).join("") +
      '<div class="ax-out" aria-live="polite">' + grid("A", A0, "shape (4, 6)") + "</div>";
    var inp = root.querySelector("input"), out = root.querySelector(".ax-out");
    function plain(note) { return grid("A", A0, "shape (4, 6)") + '<p class="ax-note">' + note + "</p>"; }
    function go() {
      var e = inp.value.trim(), t = ++tok;
      if (!e) return;
      out.classList.add("wait");
      if (PyRT.state() !== "ready") out.innerHTML = plain("Starting Python…");
      PyRT.run("", { setup: "_e = " + JSON.stringify(e) + "\n" + PY, onpkg: function () { if (t === tok) out.innerHTML = plain("Fetching NumPy (once)…"); } }).then(function (r) {
        if (t !== tok) return;
        out.classList.remove("wait");
        var o = (r.events.filter(function (x) { return x[0] === "arr"; })[0] || [])[1] || { err: r.error ? r.error.msg : "no answer" };
        if (o.err) { out.innerHTML = grid("A", A0, "shape (4, 6)") + '<p class="ax-note bad">' + esc(o.err) + "</p>"; return; }
        var h;
        if (o.ops) {
          var ghost = function (b) { return function (i, j) { return (b.own[0] === 1 && i > 0) || (b.own[1] === 1 && j > 0) ? "ghost" : "own"; }; };
          h = grid(o.ops[2], o.ops[0].rows, "shape " + o.ops[0].shape, ghost(o.ops[0])) + grid(o.ops[3], o.ops[1].rows, "shape " + o.ops[1].shape, ghost(o.ops[1]));
          h += '<p class="ax-note">Pale cells are not stored: NumPy repeats the smaller array so that the shapes agree.</p>';
        } else {
          var picked = {}; (o.pick || []).forEach(function (k) { picked[k] = 1; });
          h = grid("A", A0, "shape (4, 6)", function (i, j) { return o.pick ? (picked[i * 6 + j] ? "pick" : "") : o.axis === 0 ? "b" + j % 2 : o.axis === 1 || o.axis === -1 ? "b" + i % 2 : ""; });
          if (o.axis === 0) h += '<p class="ax-note">axis=0: down each column, so the 4 rows disappear and 6 numbers are left.</p>';
          if (o.axis === 1 || o.axis === -1) h += '<p class="ax-note">axis=1: along each row, so the 6 columns disappear and 4 numbers are left.</p>';
        }
        out.innerHTML = h + grid("result", o.res.rows, (o.scalar ? "one number" : "shape " + o.res.shape) + ", " + o.res.dtype, function () { return "res"; });
      });
    }
    root.querySelector("form").onsubmit = function (e) { e.preventDefault(); go(); };
    root.addEventListener("click", function (e) { var b = e.target.closest("[data-e]"); if (b) { inp.value = b.dataset.e; go(); } });
  }
  function init() { [].forEach.call(document.querySelectorAll(".py-arr"), mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
