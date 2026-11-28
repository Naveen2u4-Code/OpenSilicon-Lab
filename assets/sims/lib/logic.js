/* Boolean logic engine shared by the D01 simulations.
   - parse(expr): Boolean expression -> { vars, eval(assignmentObj) }
   - truthTable(parsed): array of 0/1 outputs, row index = minterm (vars[0] is MSB)
   - minimize(n, ones, dcs): Quine-McCluskey + exact cover -> list of implicants
   - sop(imps, vars) / pos(imps, vars): format implicants as SOP / POS text

   Expression syntax
     NOT : A'   ~A   !A   ¬A          (highest precedence)
     AND : A&B  A*B  A.B  A·B  AB      (adjacent single letters multiply)
     XOR : A^B  A⊕B
     OR  : A+B  A|B                    (lowest precedence)
     constants 0 and 1, parentheses.  Variables are single letters A-Z. */
(function (global) {
  "use strict";

  function tokenize(src) {
    var toks = [], i = 0;
    src = src.replace(/\s+/g, "");
    while (i < src.length) {
      var ch = src[i];
      if (/[A-Za-z]/.test(ch)) { toks.push({ t: "var", v: ch.toUpperCase() }); i++; continue; }
      if (ch === "0" || ch === "1") { toks.push({ t: "const", v: +ch }); i++; continue; }
      if ("~!¬".indexOf(ch) !== -1) { toks.push({ t: "not" }); i++; continue; }
      if (ch === "'" || ch === "’") { toks.push({ t: "post" }); i++; continue; }
      if ("&*.·".indexOf(ch) !== -1) { toks.push({ t: "and" }); i++; continue; }
      if ("+|".indexOf(ch) !== -1) { toks.push({ t: "or" }); i++; continue; }
      if ("^⊕".indexOf(ch) !== -1) { toks.push({ t: "xor" }); i++; continue; }
      if (ch === "(" || ch === ")") { toks.push({ t: ch }); i++; continue; }
      throw new Error("Unexpected character '" + ch + "' at position " + (i + 1));
    }
    return toks;
  }

  // Recursive-descent parser producing an AST
  function parse(src) {
    if (!src || !src.trim()) throw new Error("Type an expression, e.g. A'B + AC");
    var toks = tokenize(src), p = 0, vars = {};
    function peek() { return toks[p]; }
    function eat(t) {
      var k = toks[p];
      if (!k || k.t !== t) throw new Error("Expected '" + t + "'" + (k ? " but found '" + (k.v !== undefined ? k.v : k.t) + "'" : " at end"));
      p++; return k;
    }
    function startsPrimary(k) { return k && (k.t === "var" || k.t === "const" || k.t === "(" || k.t === "not"); }

    function orExpr() {
      var n = xorExpr();
      while (peek() && peek().t === "or") { p++; n = { op: "or", a: n, b: xorExpr() }; }
      return n;
    }
    function xorExpr() {
      var n = andExpr();
      while (peek() && peek().t === "xor") { p++; n = { op: "xor", a: n, b: andExpr() }; }
      return n;
    }
    function andExpr() {
      var n = unary();
      for (;;) {
        if (peek() && peek().t === "and") { p++; n = { op: "and", a: n, b: unary() }; }
        else if (startsPrimary(peek())) { n = { op: "and", a: n, b: unary() }; } // implicit AND
        else break;
      }
      return n;
    }
    function unary() {
      if (peek() && peek().t === "not") { p++; return { op: "not", a: unary() }; }
      var n = primary();
      while (peek() && peek().t === "post") { p++; n = { op: "not", a: n }; }
      return n;
    }
    function primary() {
      var k = peek();
      if (!k) throw new Error("Expression ends too early");
      if (k.t === "var") { p++; vars[k.v] = 1; return { op: "var", v: k.v }; }
      if (k.t === "const") { p++; return { op: "const", v: k.v }; }
      if (k.t === "(") { p++; var n = orExpr(); eat(")"); return n; }
      throw new Error("Unexpected '" + (k.v !== undefined ? k.v : k.t) + "'");
    }
    var ast = orExpr();
    if (p < toks.length) throw new Error("Unexpected '" + (toks[p].v !== undefined ? toks[p].v : toks[p].t) + "' — missing operator?");
    var names = Object.keys(vars).sort();
    if (names.length > 6) throw new Error("Use at most 6 variables (found " + names.length + ")");
    return { ast: ast, vars: names, eval: function (env) { return ev(ast, env); } };
  }

  function ev(n, env) {
    switch (n.op) {
      case "var": return env[n.v] ? 1 : 0;
      case "const": return n.v;
      case "not": return ev(n.a, env) ? 0 : 1;
      case "and": return ev(n.a, env) & ev(n.b, env);
      case "or": return ev(n.a, env) | ev(n.b, env);
      case "xor": return ev(n.a, env) ^ ev(n.b, env);
    }
    return 0;
  }

  function envFor(vars, row) {
    var env = {}, n = vars.length;
    for (var i = 0; i < n; i++) env[vars[i]] = (row >> (n - 1 - i)) & 1;
    return env;
  }

  function truthTable(parsed, vars) {
    vars = vars || parsed.vars;
    var out = [];
    for (var r = 0; r < (1 << vars.length); r++) out.push(parsed.eval(envFor(vars, r)));
    return out;
  }

  /* ---------- Quine-McCluskey ---------- */
  // implicant = { v: value bits, m: mask bits (1 = don't care / eliminated) }
  function bitcount(x) { var c = 0; while (x) { c += x & 1; x >>= 1; } return c; }
  function covers(imp, mt) { return (mt & ~imp.m) === (imp.v & ~imp.m); }

  function primes(n, terms) {
    var cur = terms.map(function (t) { return { v: t, m: 0 }; });
    var result = [];
    var seenP = {};
    while (cur.length) {
      var used = new Array(cur.length).fill(false), next = [], seen = {};
      for (var i = 0; i < cur.length; i++) {
        for (var j = i + 1; j < cur.length; j++) {
          var a = cur[i], b = cur[j];
          if (a.m !== b.m) continue;
          var d = (a.v ^ b.v) & ~a.m;
          if (d && !(d & (d - 1))) {
            used[i] = used[j] = true;
            var c = { v: a.v & ~d, m: a.m | d };
            var key = c.v + ":" + c.m;
            if (!seen[key]) { seen[key] = 1; next.push(c); }
          }
        }
      }
      for (var k = 0; k < cur.length; k++) {
        var key2 = (cur[k].v & ~cur[k].m) + ":" + cur[k].m;
        if (!used[k] && !seenP[key2]) { seenP[key2] = 1; result.push({ v: cur[k].v & ~cur[k].m, m: cur[k].m }); }
      }
      cur = next;
    }
    return result;
  }

  function literals(imp, n) { return n - bitcount(imp.m & ((1 << n) - 1)); }

  function minimize(n, ones, dcs) {
    dcs = dcs || [];
    if (!ones.length) return [];
    if (ones.length + dcs.length === (1 << n)) return [{ v: 0, m: (1 << n) - 1 }];
    var pr = primes(n, ones.concat(dcs));
    // essential primes
    var chosen = [], remaining = ones.slice();
    var changed = true;
    while (changed) {
      changed = false;
      for (var r = 0; r < remaining.length; r++) {
        var cov = pr.filter(function (p) { return covers(p, remaining[r]); });
        if (cov.length === 1 && chosen.indexOf(cov[0]) === -1) {
          chosen.push(cov[0]); changed = true;
        }
      }
      remaining = remaining.filter(function (mt) { return !chosen.some(function (c) { return covers(c, mt); }); });
    }
    if (!remaining.length) return chosen;
    // exact cover of the rest: smallest number of terms, then fewest literals
    var cand = pr.filter(function (p) { return chosen.indexOf(p) === -1 && remaining.some(function (mt) { return covers(p, mt); }); });
    var best = null, bestCost = Infinity;
    if (cand.length <= 18) {
      for (var size = 1; size <= cand.length && !best; size++) {
        combos(cand.length, size, function (idx) {
          var set = idx.map(function (i) { return cand[i]; });
          if (remaining.every(function (mt) { return set.some(function (p) { return covers(p, mt); }); })) {
            var cost = set.reduce(function (s, p) { return s + literals(p, n); }, 0);
            if (cost < bestCost) { bestCost = cost; best = set; }
          }
        });
      }
    } else { // greedy fallback (only reachable with 6 variables)
      best = [];
      var left = remaining.slice();
      while (left.length) {
        cand.sort(function (a, b) {
          var ca = left.filter(function (mt) { return covers(a, mt); }).length;
          var cb = left.filter(function (mt) { return covers(b, mt); }).length;
          return cb - ca || literals(a, n) - literals(b, n);
        });
        best.push(cand[0]);
        left = left.filter(function (mt) { return !covers(cand[0], mt); });
      }
    }
    return chosen.concat(best);
  }

  function combos(n, k, fn) {
    var idx = [];
    (function rec(start) {
      if (idx.length === k) { fn(idx.slice()); return; }
      for (var i = start; i < n; i++) { idx.push(i); rec(i + 1); idx.pop(); }
    })(0);
  }

  function termText(imp, vars, pos) {
    var n = vars.length, parts = [];
    for (var i = 0; i < n; i++) {
      var bit = n - 1 - i;
      if ((imp.m >> bit) & 1) continue;
      var one = (imp.v >> bit) & 1;
      if (pos) parts.push(one ? vars[i] + "'" : vars[i]);
      else parts.push(one ? vars[i] : vars[i] + "'");
    }
    return parts;
  }
  function sop(imps, vars) {
    if (!imps.length) return "0";
    var t = imps.map(function (p) { var l = termText(p, vars, false); return l.length ? l.join("") : "1"; });
    return t.indexOf("1") !== -1 ? "1" : t.join(" + ");
  }
  function pos(impsOfZeros, vars) {
    if (!impsOfZeros.length) return "1";
    var t = impsOfZeros.map(function (p) {
      var l = termText(p, vars, true);
      if (!l.length) return "0";
      return l.length === 1 ? l[0] : "(" + l.join(" + ") + ")";
    });
    return t.indexOf("0") !== -1 ? "0" : t.join("");
  }

  global.Logic = {
    parse: parse, truthTable: truthTable, envFor: envFor,
    minimize: minimize, covers: covers, sop: sop, pos: pos, literals: literals
  };
})(window);
