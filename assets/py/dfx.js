/* Table explorer for P17. Mount: <div class="py-df"></div>. Needs runtime.js. The learner types an expression about the table df;
   real pandas works it out, and the rows and columns that it kept, or the groups that it made, are marked in the table. */
(function () {
  "use strict";
  var TRY = [["columns", ['df["idd"]', 'df[["wafer", "idd"]]', 'df["idd"].mean()', 'df["fmax"] - 900']],
    ["rows", ['df["idd"] > 45', 'df[df["idd"] > 45]', 'df[(df["wafer"] == "W2") & df["ok"]]', 'df.loc[2:4, "site":"fmax"]', "df.iloc[-2:]"]],
    ["order", ['df.sort_values("fmax")', 'df.nlargest(3, "idd")', 'df["site"].value_counts()']],
    ["missing", ["df.isna().sum()", "df.dropna()", 'df["fmax"].fillna(0)']],
    ["groups", ['df.groupby("wafer")["idd"].mean()', 'df.groupby("site")["ok"].mean()', 'df.groupby(["wafer", "site"]).size()', 'df.pivot_table(index="wafer", columns="site", values="idd")']]];
  var COLS = ["wafer", "site", "idd", "fmax", "ok"];
  var ROWS = [["W1", "S1", 41, 910, "True"], ["W1", "S2", 52, 905, "False"], ["W1", "S1", 39, "NaN", "False"], ["W2", "S1", 44, 898, "True"], ["W2", "S2", 48, 921, "True"],
    ["W2", "S2", 55, 880, "False"], ["W3", "S1", 40, 934, "True"], ["W3", "S2", 47, 915, "True"], ["W3", "S1", 43, "NaN", "False"], ["W3", "S2", 46, 902, "True"]];
  var PY = [
    "import pandas as pd, numpy as np, ast",
    "df = pd.DataFrame({'wafer': " + JSON.stringify(ROWS.map(function (r) { return r[0]; })) + ", 'site': " + JSON.stringify(ROWS.map(function (r) { return r[1]; })) +
      ", 'idd': " + JSON.stringify(ROWS.map(function (r) { return r[2]; })) + ", 'fmax': [" + ROWS.map(function (r) { return r[3] === "NaN" ? "None" : r[3]; }).join(", ") + "], 'ok': [" + ROWS.map(function (r) { return r[4]; }).join(", ") + "]})",
    "_o = {}",
    "def _s(x):",
    "    if isinstance(x, (tuple, list)): return ', '.join(map(_s, x))",
    "    if isinstance(x, (float, np.floating)): return 'NaN' if x != x else f'{x:.6g}'",
    "    return str(x)",
    "try:",
    "    _t = ast.parse(_e, mode='eval')",
    "    for _n in ast.walk(_t):",
    "        if isinstance(_n, ast.Call) and isinstance(_n.func, ast.Attribute) and isinstance(_n.func.value, ast.Name) and _n.func.value.id == 'df':",
    "            try:",
    "                if _n.func.attr == 'groupby' and _n.args: _k = ast.literal_eval(_n.args[0])",
    "                elif _n.func.attr == 'pivot_table': _k = [ast.literal_eval(w.value) for w in _n.keywords if w.arg in ('index', 'columns')]",
    "                else: continue",
    "                _o['keys'] = [_k] if isinstance(_k, str) else _k",
    "                _o['groups'] = df.groupby(_o['keys']).ngroup().tolist()",
    "            except Exception: pass",
    "    _v = eval(_e)",
    "    if hasattr(_v, 'ngroups') and hasattr(_v, 'agg'): _o['note'] = f'{_v.ngroups} groups, and nothing worked out yet: say what you want of each, such as .mean() or .size()'",
    "    elif isinstance(_v, (pd.Series, pd.DataFrame)):",
    "        _ix = _v.index.tolist()",
    "        if 'groups' not in _o and _ix and all(type(i) is int and 0 <= i < len(df) for i in _ix) and len(set(_ix)) == len(_ix):",
    "            _o['rows'] = _ix",
    "            _o['cols'] = [str(c) for c in _v.columns] if isinstance(_v, pd.DataFrame) else [str(_v.name)]",
    "            if isinstance(_v, pd.Series) and _v.dtype == bool and len(_v) == len(df) and _v.name != 'ok': _o['rows'] = [i for i in _ix if _v[i]]; _o['mask'] = True",
    "        _f = _v.to_frame('' if _v.name is None else _v.name) if isinstance(_v, pd.Series) else _v",
    "        _o['type'] = type(_v).__name__",
    "        _o['head'] = [_s(c) for c in _f.columns]",
    "        _o['body'] = [[_s(i)] + [_s(x) for x in r] for i, r in zip(_f.index.tolist()[:40], _f.astype(object).values.tolist()[:40])]",
    "    else:",
    "        _o['one'] = _s(_v.item() if isinstance(_v, np.generic) else _v)[:400]",
    "except Exception as x:",
    "    _o['err'] = type(x).__name__ + ': ' + str(x)[:300]",
    "_emit('df', _o)"
  ].join("\n");
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function table(head, body, cls) {
    return '<div class="ax-scroll"><table class="dx-t"><tr><th></th>' + head.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr>" + body.map(function (r, i) {
      return "<tr>" + r.map(function (v, j) { return j ? '<td class="' + (cls ? cls(i, j - 1) : "") + (v === "NaN" ? " nan" : "") + '">' + esc(v) + "</td>" : "<th>" + esc(v) + "</th>"; }).join("") + "</tr>";
    }).join("") + "</table></div>";
  }
  function source(cls, extra) {
    return '<figure class="ax-f"><figcaption><code>df</code> <small>10 rows, 5 columns</small></figcaption>' + table(COLS.concat(extra ? ["group"] : []), ROWS.map(function (r, i) { return [i].concat(r, extra ? [extra[i]] : []); }), cls) + "</figure>";
  }
  function mount(root) {
    var tok = 0;
    root.innerHTML = '<form class="ax-line"><label>Expression <input spellcheck="false" autocapitalize="off" autocomplete="off"></label><button class="btn small primary">Work it out</button></form>' +
      TRY.map(function (g) { return '<div class="ax-try"><span>' + g[0] + "</span>" + g[1].map(function (t) { return '<button type="button" class="pyc-cmd" data-e="' + esc(t) + '">' + esc(t) + "</button>"; }).join("") + "</div>"; }).join("") +
      '<div class="ax-out" aria-live="polite">' + source() + "</div>";
    var inp = root.querySelector("input"), out = root.querySelector(".ax-out");
    inp.value = TRY[1][1][1];
    function wait(t) { out.innerHTML = source() + '<p class="ax-note">' + t + "</p>"; }
    function go() {
      var e = inp.value.trim(), t = ++tok;
      if (!e) return;
      out.classList.add("wait");
      if (PyRT.state() !== "ready") wait("Starting Python…");
      PyRT.run("", { setup: "_e = " + JSON.stringify(e) + "\n" + PY, onpkg: function () { if (t === tok) wait("Fetching pandas (once)…"); } }).then(function (r) {
        if (t !== tok) return;
        out.classList.remove("wait");
        var o = (r.events.filter(function (x) { return x[0] === "df"; })[0] || [])[1] || { err: r.error ? r.error.msg : "no answer" };
        if (o.err) { out.innerHTML = source() + '<p class="ax-note bad">' + esc(o.err) + "</p>"; return; }
        var g = o.groups, h = source(function (i, j) {
          if (g) return "g" + g[i] % 6 + (j < 5 && o.keys.indexOf(COLS[j]) >= 0 ? " key" : "");
          if (!o.rows) return "";
          var col = o.mask || o.cols.every(function (c) { return COLS.indexOf(c) < 0; }) || o.cols.indexOf(COLS[j]) >= 0;
          return o.rows.indexOf(i) >= 0 && col ? "keep" : "drop";
        }, g && g.map(function (k) { return k + 1; }));
        if (o.head) h += '<figure class="ax-f"><figcaption><code>result</code> <small>' + o.type + ", " + o.body.length + " rows</small></figcaption>" + table(o.head, o.body, g && o.body.length === Math.max.apply(null, g) + 1 ? function (i) { return "g" + i % 6; } : null) + "</figure>";
        if (o.one != null) h += '<figure class="ax-f"><figcaption><code>result</code> <small>one value</small></figcaption><code class="dx-one">' + esc(o.one) + "</code></figure>";
        out.innerHTML = h + (o.note ? '<p class="ax-note">' + esc(o.note) + "</p>" : o.mask ? '<p class="ax-note">True or False for each row. Put it inside df[ ] to keep the rows with True.</p>' : "");
      });
    }
    root.querySelector("form").onsubmit = function (e) { e.preventDefault(); go(); };
    root.addEventListener("click", function (e) { var b = e.target.closest("[data-e]"); if (b) { inp.value = b.dataset.e; go(); } });
  }
  function init() { [].forEach.call(document.querySelectorAll(".py-df"), mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
