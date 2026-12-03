/* D11 · Classes and mailboxes. Top: which code runs when a base-class handle points to a derived
   object (virtual vs non-virtual methods, constraints). Bottom: the generator and the driver as two
   threads joined by a mailbox, cycle by cycle: put() blocks while a bounded mailbox is full, get()
   blocks while it is empty. */
(function () {
  "use strict";
  var el = UI.el;

  function Rng(seed) { this.s = (seed * 2654435761) >>> 0 || 1; }
  Rng.prototype.f = function () { var s = this.s; s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; this.s = s >>> 0; return this.s / 4294967296; };

  /* generator: needs `gcost` cycles to build each transaction, then put()s it.
     driver: get()s one, spends `idle` cycles idle (corner test: 0..3), then drives it for one cycle. */
  function run(o, seed, C) {
    var r = new Rng(seed), q = [], made = 0, gwork = o.gcost, gwait = null, drv = null, didle = 0;
    var occ = [], gblk = [], dwait = [], valid = [], ids = [];
    for (var t = 0; t < C; t++) {
      // generator thread
      var gb = 0;
      if (gwait === null) { if (--gwork <= 0) { gwait = made++; } }
      if (gwait !== null) {
        if (o.bound === 0 || q.length < o.bound) { q.push(gwait); gwait = null; gwork = o.gcost; }
        else gb = 1;
      }
      // driver thread
      var dv = 0, dw = 0, id = "";
      if (drv === null) {
        if (q.length) { drv = q.shift(); didle = o.gaps ? (r.f() < 0.5 ? 1 + Math.floor(r.f() * 3) : 0) : 0; }
        else dw = 1;
      }
      if (drv !== null) {
        if (didle > 0) didle--;
        else { dv = 1; id = "#" + drv; drv = null; }
      }
      occ.push(q.length); gblk.push(gb); dwait.push(dw); valid.push(dv); ids.push(id || "·");
    }
    return { occ: occ, gblk: gblk, dwait: dwait, valid: valid, ids: ids, made: made };
  }

  function init(root) {
    var o = { obj: "corner", virt: 1, gcost: 1, bound: 4, gaps: 1 }, seed = 1, C = 40;
    var p1 = el("div", { class: "simbar" });
    p1.appendChild(UI.seg([["base", "t = new alu_tx"], ["corner", "t = alu_corner_tx'"]], o.obj, function (v) { o.obj = v; render(); }));
    p1.appendChild(UI.seg([[1, "kind() is virtual"], [0, "kind() not virtual"]], o.virt, function (v) { o.virt = v; render(); }));
    var poly = el("pre", { class: "mini" });
    var p2 = el("div", { class: "simbar" });
    p2.appendChild(UI.seg([[1, "mailbox new(1)"], [4, "new(4)"], [0, "new() unbounded"]], o.bound, function (v) { o.bound = v; render(); }));
    p2.appendChild(UI.seg([[1, "idle gaps (corner)"], [0, "back to back (rand)"]], o.gaps, function (v) { o.gaps = v; render(); }));
    p2.appendChild(UI.slider("cycles per randomize()", 1, 4, 1, o.gcost, String, function (v) { o.gcost = v; render(); }));
    var cv = el("canvas", { class: "wavecanvas" }), info = el("div", { class: "readout" }), note = el("p", { class: "simnote" });
    root.appendChild(p1); root.appendChild(poly); root.appendChild(p2); root.appendChild(cv); root.appendChild(info); root.appendChild(note);

    function render() {
      var derived = o.obj === "corner";
      var k = derived && o.virt ? "alu_corner_tx" : "alu_tx";
      poly.textContent =
        "alu_tx t;                         // the handle's type: alu_tx\n" +
        (derived ? "alu_corner_tx ct = new();  t = ct; // the object's type: alu_corner_tx\n" : "t = new();                        // the object's type: alu_tx\n") +
        "t.randomize();   // constraints used: c_idle" + (derived ? " (switched off), c_a_kind, c_b_kind, c_same, c_a, c_b, c_gaps" : "") + "\n" +
        "t.kind();        // returns \"" + k + "\"" +
        (derived ? (o.virt ? "   virtual: the object's class decides" : "   not virtual: the handle's class decides") : "") + "\n" +
        "t.a_kind;        // " + (derived ? "compile error: alu_tx has no a_kind (the handle's type limits what you can name)" : "compile error: alu_tx has no a_kind");
      var r = run(o, seed, C);
      Wave.draw(cv, [
        { name: "gen blocked", values: r.gblk, color: "#d64545" },
        { name: "mailbox", bus: true, values: r.occ },
        { name: "drv waiting", values: r.dwait, color: "#8b90a5" },
        { name: "in_valid", values: r.valid, color: "#c9783a" },
        { name: "tx", bus: true, values: r.ids, color: "#c9783a" }
      ], { rowH: 26, labelW: 90 });
      var nb = r.gblk.reduce(function (a, b) { return a + b; }, 0), nw = r.dwait.reduce(function (a, b) { return a + b; }, 0), nv = r.valid.reduce(function (a, b) { return a + b; }, 0);
      info.innerHTML = "<span>" + C + " cycles</span><span>driven <b>" + nv + "</b></span><span>generated <b>" + r.made + "</b></span><span>generator blocked <b>" + nb + "</b> cycles</span><span>driver starved <b>" + nw + "</b> cycles</span><span>most in mailbox <b>" + Math.max.apply(null, r.occ) + "</b></span>";
      var msg;
      if (o.gcost > 1 && !o.gaps) msg = "The generator is slower than the driver: the mailbox stays empty and the driver waits in get(). The DUT sees idle cycles that no test asked for. In the lab, randomize() takes no simulated time, so this does not happen there; a generator that waits on something (a response, a file) behaves like this.";
      else if (o.bound === 0) msg = "Unbounded: put() never blocks, so the generator runs ahead and fills the mailbox with transactions that are made long before they are driven. With a closure test that stops on coverage this overshoots, and a big N fills memory. The lab uses new(4).";
      else msg = "Bounded: when the mailbox is full, put() blocks and the generator waits (red), so it stays at most " + o.bound + " transaction" + (o.bound > 1 ? "s" : "") + " ahead of the driver. The two threads need no other synchronisation: the mailbox is the hand-over and the flow control.";
      note.textContent = msg;
    }
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="mailbox"]').forEach(init); });
})();
