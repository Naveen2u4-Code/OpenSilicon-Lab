/* Small DOM helpers shared by the simulations. */
(function (global) {
  "use strict";
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (k === "class") e.className = v;
      else if (k === "html") e.innerHTML = v;
      else if (k === "text") e.textContent = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
    });
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }

  /* A 0/1 toggle. opts: { label, value, onchange(v), key (keyboard letter) } */
  function bit(opts) {
    var v = opts.value ? 1 : 0;
    var b = el("button", { type: "button", class: "bitbtn", "aria-pressed": String(!!v), title: opts.key ? "Key: " + opts.key.toUpperCase() : "" });
    var lab = el("span", { class: "bitlab", text: opts.label || "" });
    var val = el("span", { class: "bitval", text: String(v) });
    b.appendChild(val);
    if (opts.label) b.appendChild(lab);
    function set(nv, silent) {
      v = nv ? 1 : 0; val.textContent = v; b.setAttribute("aria-pressed", String(!!v));
      if (!silent && opts.onchange) opts.onchange(v);
    }
    b.addEventListener("click", function () { set(!v); });
    b.set = set;
    b.get = function () { return v; };
    return b;
  }

  /* LED indicator. led.set(0|1|'x') */
  function led(label) {
    var dot = el("span", { class: "led" });
    var wrap = el("span", { class: "ledwrap" }, [dot, label ? el("span", { class: "ledlab", text: label }) : null]);
    wrap.set = function (v) {
      dot.className = "led" + (v === 1 || v === true ? " on" : v === "x" ? " bad" : "");
    };
    return wrap;
  }

  /* Segmented control. items: [[value, label]], onchange(value) */
  function seg(items, value, onchange) {
    var box = el("div", { class: "seg", role: "group" });
    items.forEach(function (it) {
      var b = el("button", { type: "button", "aria-pressed": String(it[0] === value), text: it[1] });
      b.addEventListener("click", function () {
        box.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        onchange(it[0]);
      });
      box.appendChild(b);
    });
    return box;
  }

  function slider(label, min, max, step, value, fmt, oninput) {
    var out = el("output");
    var inp = el("input", { type: "range", min: min, max: max, step: step, value: value });
    function upd() { out.textContent = fmt(+inp.value); }
    inp.addEventListener("input", function () { upd(); oninput(+inp.value); });
    upd();
    var l = el("label", {}, [label + " ", out, inp]);
    l.input = inp;
    l.refresh = upd;
    return l;
  }

  /* Keyboard shortcuts that only fire while the sim box is on screen and no text field has focus. */
  function keys(root, map) {
    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target.tagName;
      if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT") return;
      var r = root.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var fn = map[e.key.toLowerCase()];
      if (fn) { e.preventDefault(); fn(); }
    });
  }

  function onVisible(root, fn) { // run fn(visible) as the element scrolls in/out
    if (!("IntersectionObserver" in window)) { fn(true); return; }
    new IntersectionObserver(function (es) { fn(es[0].isIntersecting); }).observe(root);
  }

  global.UI = { el: el, bit: bit, led: led, seg: seg, slider: slider, keys: keys, onVisible: onVisible };
})(window);
