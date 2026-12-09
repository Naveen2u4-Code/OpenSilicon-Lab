/* D12 · The sequence / sequencer / driver handshake, one call at a time, with one or two
   sequences competing for the sequencer (FIFO, strict priority, or lock). */
(function () {
  "use strict";
  var el = UI.el;
  /* Builds the list of events: {who: "A"|"B"|"seqr"|"drv", t: text, note}. Each sequence sends 3 items.
     Both sequences always have a request waiting, so arbitration alone decides the order. */
  function grants(nseq, arb) {
    if (nseq === 1) return ["A", "A", "A"];
    if (arb === "fifo") return ["A", "B", "A", "B", "A", "B"];
    if (arb === "prio") return ["B", "B", "B", "A", "A", "A"];
    return ["A", "B", "B", "B", "A", "A"];               // B calls lock() while A's first item runs
  }
  function build(nseq, arb) {
    var g = grants(nseq, arb), ev = [], cnt = { A: 0, B: 0 }, data = { A: ["0x55", "0x0f", "0xa3"], B: ["0xff", "0x00", "0x81"] };
    var left = { A: 3, B: nseq > 1 ? 3 : 0 };
    ev.push({ who: "drv", t: "get_next_item()", note: "The driver asks for work and blocks: no sequence has offered an item yet." });
    ev.push({ who: "A", t: "create item; start_item()", note: "Sequence A creates an item through the factory and asks the sequencer for a turn. start_item() blocks until it is granted." });
    if (nseq > 1) ev.push(arb === "lock" ? { who: "B", t: "lock()", note: "Sequence B asks for the sequencer exclusively. The request waits its turn behind A's." } : { who: "B", t: "create item; start_item()", note: "Sequence B asks too. Two requests now wait at the sequencer." });
    g.forEach(function (s, i) {
      var n = cnt[s]++, d = data[s][n], why = "only one request is waiting";
      if (nseq > 1 && left.A && left.B) why = arb === "fifo" ? "its request is the oldest" : arb === "prio" ? "B has the higher priority" : i === 0 ? "its request is the oldest" : "B holds the lock, so A must wait";
      ev.push({ who: "seqr", t: "grant " + s, note: "The sequencer grants sequence " + s + ": " + why + ". start_item() returns in " + s + "." });
      ev.push({ who: s, t: "randomize: " + d, note: "The item is randomized only now, after the grant. Late randomization lets the constraints use the state of the testbench at the moment of driving." });
      ev.push({ who: s, t: "finish_item()", note: "The item goes to the driver, and " + s + " blocks until the driver has finished with it." });
      ev.push({ who: "drv", t: "drive " + d, note: "get_next_item() returns the item. The driver turns it into ten bits on the pin. This is the only step that takes simulated time." });
      ev.push({ who: "drv", t: "item_done()", note: "The driver hands the item back, and finish_item() returns in " + s + ". Without item_done(), the sequence would wait for ever and the next get_next_item() would be an error." , done: s + " " + d });
      left[s]--;
      if (nseq > 1 && arb === "lock" && i === 0) {
        ev.push({ who: "seqr", t: "lock goes to B", note: "B's lock() request has reached the front. B has the sequencer to itself until unlock(), which is how a transfer of several items is kept in one piece." });
        ev.push({ who: "B", t: "start_item()", note: "lock() returns, and B asks for its first turn." });
      }
      if (i < g.length - 1) ev.push({ who: "drv", t: "get_next_item()", note: "The driver asks for the next item." });
      if (left[s]) ev.push({ who: s, t: "start_item()", note: "Sequence " + s + " asks for another turn" + (nseq > 1 ? ", behind any request already waiting." : ".") });
      else ev.push({ who: s, t: arb === "lock" && s === "B" && nseq > 1 ? "unlock(); body() ends" : "body() ends", note: "Sequence " + s + " has sent its three items. start() returns to whoever started it." });
    });
    ev.push({ who: "drv", t: "get_next_item()", note: "The driver asks again and blocks. It is a forever loop: it does not know that the test is over, and the objection, not the driver, ends the run phase." });
    return ev;
  }
  function init(root) {
    var nseq = 1, arb = "fifo", k = 1, ev;
    var b1 = el("div", { class: "simbar" }), b2 = el("div", { class: "simbar" });
    b1.appendChild(UI.seg([[1, "one sequence"], [2, "two sequences"]], 1, function (v) { nseq = v; k = 1; make(); }));
    var arbSeg = UI.seg([["fifo", "FIFO"], ["prio", "strict priority (B higher)"], ["lock", "B calls lock()"]], "fifo", function (v) { arb = v; k = 1; make(); });
    b1.appendChild(arbSeg);
    b2.appendChild(el("button", { type: "button", class: "btn small", text: "◀ Back", onclick: function () { k = Math.max(1, k - 1); render(); } }));
    b2.appendChild(el("button", { type: "button", class: "btn small", text: "Step ▶", onclick: function () { k = Math.min(ev.length, k + 1); render(); } }));
    b2.appendChild(el("button", { type: "button", class: "btn small", text: "To the end", onclick: function () { k = ev.length; render(); } }));
    var tw = el("div", { class: "ttwrap", style: "max-height:20rem;overflow:auto" }), info = el("div", { class: "readout" }), note = el("p", { class: "simnote" });
    [b1, b2, tw, info, note].forEach(function (x) { root.appendChild(x); });
    function make() { ev = build(nseq, arb); arbSeg.style.display = nseq > 1 ? "" : "none"; render(); }
    function render() {
      var cols = nseq > 1 ? [["A", "sequence A"], ["B", "sequence B"], ["seqr", "sequencer"], ["drv", "driver"]] : [["A", "sequence A"], ["seqr", "sequencer"], ["drv", "driver"]];
      var h = "<table class='tt'><tr><th>#</th>" + cols.map(function (c) { return "<th>" + c[1] + "</th>"; }).join("") + "</tr>";
      ev.slice(0, k).forEach(function (e, i) {
        h += "<tr" + (i === k - 1 ? " class='cur'" : "") + "><td>" + (i + 1) + "</td>" + cols.map(function (c) {
          return "<td style='min-width:8.5rem'>" + (c[0] === e.who ? e.t : "") + "</td>";
        }).join("") + "</tr>";
      });
      tw.innerHTML = h + "</table>"; tw.scrollTop = tw.scrollHeight;
      var done = ev.slice(0, k).filter(function (e) { return e.done; }).map(function (e) { return e.done; });
      info.innerHTML = "<span>step <b>" + k + " / " + ev.length + "</b></span><span>driven, in order: <b>" + (done.join(", ") || "none yet") + "</b></span>";
      note.textContent = ev[k - 1].note;
    }
    make();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="handshake"]').forEach(init); });
})();
