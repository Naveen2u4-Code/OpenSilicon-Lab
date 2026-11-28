/* D08 · Arbitration: round-robin against fixed priority for four bus masters.
   Round-robin uses the same algorithm as labs/d08/rtl/rr_arbiter.sv: a pointer marks the
   highest-priority master and moves to the one after each winner. */
(function () {
  "use strict";
  var el = UI.el, N = 4;

  function init(root) {
    var s = { mode: "rr", ptr: 0, req: [1, 1, 1, 1], hold: [1, 1, 1, 1], cycle: 0, hist: [], grants: [0, 0, 0, 0], wait: [0, 0, 0, 0], maxw: [0, 0, 0, 0] };
    var reqBox = el("div", { class: "simbar" });
    var tbl = el("div", { class: "table-scroll" });
    var info = el("div", { class: "readout" });
    var note = el("p", { class: "simnote" });

    function grantOf() {
      for (var j = 0; j < N; j++) {
        var k = s.mode === "rr" ? (s.ptr + j) % N : j;
        if (s.req[k]) return k;
      }
      return -1;
    }
    function step() {
      var g = grantOf();
      s.hist.unshift({ c: s.cycle, req: s.req.slice(), g: g, ptr: s.ptr });
      s.hist = s.hist.slice(0, 10);
      for (var i = 0; i < N; i++) {
        if (i === g) { s.grants[i]++; s.wait[i] = 0; }
        else if (s.req[i] && g >= 0) { s.wait[i]++; s.maxw[i] = Math.max(s.maxw[i], s.wait[i]); }
      }
      if (g >= 0) { s.ptr = (g + 1) % N; if (!s.hold[g]) s.req[g] = 0; }
      s.cycle++;
      render();
    }
    function reset() { s.ptr = 0; s.cycle = 0; s.hist = []; s.grants = [0, 0, 0, 0]; s.wait = [0, 0, 0, 0]; s.maxw = [0, 0, 0, 0]; s.req = s.hold.map(function (h) { return h; }); render(); }

    var modeSeg = UI.seg([["rr", "round-robin"], ["fixed", "fixed priority (M0 highest)"]], "rr", function (v) { s.mode = v; reset(); });
    var btns = el("div", { class: "simbar" }, [
      modeSeg,
      el("button", { type: "button", class: "btn", text: "Step", onclick: step }),
      el("button", { type: "button", class: "btn", text: "Run 8", onclick: function () { for (var i = 0; i < 8; i++) step(); } }),
      el("button", { type: "button", class: "btn", text: "Reset", onclick: reset })
    ]);
    root.appendChild(btns); root.appendChild(reqBox); root.appendChild(info); root.appendChild(tbl); root.appendChild(note);

    function render() {
      reqBox.innerHTML = "";
      for (var i = 0; i < N; i++) (function (i) {
        reqBox.appendChild(el("button", { type: "button", class: "bitbtn", "aria-pressed": String(!!s.req[i]), title: "toggle the request of M" + i, text: String(s.req[i]),
          onclick: function () { s.req[i] = s.req[i] ? 0 : 1; render(); } }, []));
        reqBox.lastChild.appendChild(el("span", { class: "bitlab", text: "req M" + i }));
        reqBox.appendChild(el("label", { class: "incheck" }, [el("input", { type: "checkbox", checked: s.hold[i] ? true : null,
          onchange: function (e) { s.hold[i] = e.target.checked ? 1 : 0; } }), " keeps requesting"]));
      })(i);
      var g = grantOf();
      var h = "<table class='tt'><tr><th>cycle</th><th>requests M3..M0</th><th>" + (s.mode === "rr" ? "priority starts at" : "priority") + "</th><th>grant</th></tr>";
      h += "<tr class='cur'><td>" + s.cycle + " (now)</td><td>" + s.req.slice().reverse().join("") + "</td><td>" + (s.mode === "rr" ? "M" + s.ptr : "M0") + "</td><td>" + (g < 0 ? "none" : "M" + g) + "</td></tr>";
      s.hist.forEach(function (r) {
        h += "<tr><td>" + r.c + "</td><td>" + r.req.slice().reverse().join("") + "</td><td>" + (s.mode === "rr" ? "M" + r.ptr : "M0") + "</td><td>" + (r.g < 0 ? "none" : "M" + r.g) + "</td></tr>";
      });
      tbl.innerHTML = h + "</table>";
      info.innerHTML = "<span>grants M0..M3: <b>" + s.grants.join(" / ") + "</b></span><span>longest wait (grants to others): <b>" + s.maxw.join(" / ") + "</b></span>";
      note.innerHTML = s.mode === "rr"
        ? "Round-robin: after each grant the winner drops to the lowest priority. With every master requesting, the grants rotate M0, M1, M2, M3, and nobody waits more than N − 1 = 3 grants. This is the arbiter of the lab."
        : "Fixed priority: M0 always wins. Leave all four requesting and run: M1 to M3 never get the bus (starvation). Fixed priority is still used when one master must have bounded latency, such as a display controller, with the others limited in how often they may request.";
    }
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="arbiter"]').forEach(init);
  });
})();
