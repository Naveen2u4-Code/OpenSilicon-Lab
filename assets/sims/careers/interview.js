/* Interview preparation: the question bank (filter, search, self-rating) and a mock interview
   (random questions, a timer, reveal, rate). Ratings are kept in this browser only
   (localStorage "iq:<id>" = got | partly | review). Data: assets/interview-data.js. */
(function () {
  "use strict";
  var el = UI.el, D = window.INTERVIEW;
  var TR = {}; D.tracks.forEach(function (t) { TR[t[0]] = t[1]; });
  var RATE = [["got", "I could answer this"], ["partly", "Partly"], ["review", "Review again"]];

  function getRate(id) { try { return localStorage.getItem("iq:" + id) || ""; } catch (e) { return ""; } }
  function setRate(id, v) { try { if (v) localStorage.setItem("iq:" + id, v); else localStorage.removeItem("iq:" + id); } catch (e) {} }

  // module code -> link, using syllabus.js for pages that exist
  var PAGES = {};
  (window.SYLLABUS ? window.SYLLABUS.tracks : []).forEach(function (t) {
    t.phases.forEach(function (ph) { ph.modules.forEach(function (m) { PAGES[t.code + (m.n < 10 ? "0" : "") + m.n] = m.page || ""; }); });
  });
  function modLinks(ms) {
    return ms.map(function (c) {
      if (c === "RF") return "<a href='rf.html'>RF page</a>";
      var page = PAGES[c];
      return page ? "<a href='" + page + "'>" + c + "</a>" : c;
    }).join(", ");
  }
  function badge(lv) { return "<span class='iq-lv iq-lv" + lv + "'>" + D.levels[lv] + "</span>"; }

  // ---------------------------------------------------------------- the bank
  function bank(root) {
    var s = { tr: "all", lv: 0, q: "", only: "" };
    var bar = el("div", { class: "simbar" }), bar2 = el("div", { class: "simbar" }), info = el("div", { class: "readout" }), list = el("div");
    bar.appendChild(UI.seg([["all", "All tracks"]].concat(D.tracks), s.tr, function (v) { s.tr = v; render(); }));
    bar2.appendChild(UI.seg([[0, "All levels"], [1, "Basic"], [2, "Core"], [3, "Deep"]], 0, function (v) { s.lv = +v; render(); }));
    var search = el("input", { type: "search", placeholder: "search questions and answers", style: "min-width:16rem" });
    search.addEventListener("input", function () { s.q = search.value.toLowerCase(); render(); });
    bar2.appendChild(search);
    bar2.appendChild(UI.seg([["", "Any rating"], ["review", "Marked review"], ["none", "Not rated"]], "", function (v) { s.only = v; render(); }));
    root.appendChild(bar); root.appendChild(bar2); root.appendChild(info); root.appendChild(list);

    function render() {
      var shown = D.q.filter(function (x) {
        var r = getRate(x.id);
        return (s.tr === "all" || x.t === s.tr) && (!s.lv || x.lv === s.lv) &&
          (!s.q || (x.q + " " + x.a).toLowerCase().indexOf(s.q) !== -1) &&
          (!s.only || (s.only === "none" ? !r : r === s.only));
      });
      var cnt = { got: 0, partly: 0, review: 0 };
      D.q.forEach(function (x) { var r = getRate(x.id); if (r) cnt[r]++; });
      info.innerHTML = "<span>showing <b>" + shown.length + "</b> of " + D.q.length + "</span><span>you rated: <b>" + cnt.got + "</b> could answer · <b>" + cnt.partly + "</b> partly · <b>" + cnt.review + "</b> review</span>";
      list.innerHTML = "";
      shown.forEach(function (x) {
        var d = el("details", { class: "iq" });
        var sm = el("summary"); sm.innerHTML = badge(x.lv) + " <span class='iq-tr'>" + TR[x.t] + "</span> " + x.q;
        var body = el("div", { class: "iq-body" });
        body.innerHTML = "<p>" + x.a + "</p><p class='iq-k'><b>What they are checking:</b> " + x.k + "</p>" +
          (x.m.length ? "<p class='muted'>Learn it in: " + modLinks(x.m) + "</p>" : "");
        var rb = el("div", { class: "simbar" });
        RATE.forEach(function (r) {
          var b = el("button", { type: "button", class: "btn small" + (getRate(x.id) === r[0] ? " on" : ""), text: r[1] });
          b.addEventListener("click", function () { setRate(x.id, getRate(x.id) === r[0] ? "" : r[0]); render(); });
          rb.appendChild(b);
        });
        body.appendChild(rb);
        d.appendChild(sm); d.appendChild(body);
        if (getRate(x.id)) sm.insertAdjacentHTML("beforeend", " <span class='iq-r iq-" + getRate(x.id) + "'>" + getRate(x.id) + "</span>");
        list.appendChild(d);
      });
    }
    render();
    document.addEventListener("iq-rated", render);
  }

  // ---------------------------------------------------------------- mock interview
  function mock(root) {
    var picks = {}; D.tracks.forEach(function (t) { picks[t[0]] = t[0] === "dd" || t[0] === "rtl" || t[0] === "prj"; });
    var N = 5, SECS = 120, run = null, timer = null;
    var setup = el("div"), stage = el("div");
    var boxes = el("div", { class: "simbar" });
    D.tracks.forEach(function (t) {
      var cb = el("input", { type: "checkbox" }); cb.checked = picks[t[0]];
      cb.addEventListener("change", function () { picks[t[0]] = cb.checked; });
      boxes.appendChild(el("label", { style: "margin-right:.8rem;white-space:nowrap" }, [cb, " " + t[1]]));
    });
    var nSel = UI.slider("questions", 3, 10, 1, N, String, function (v) { N = v; });
    var tSel = UI.slider("seconds each", 60, 300, 30, SECS, String, function (v) { SECS = v; });
    var go = el("button", { type: "button", class: "btn", text: "Start the mock interview" });
    var weak = el("label", { style: "white-space:nowrap" }); var weakCb = el("input", { type: "checkbox" });
    weak.appendChild(weakCb); weak.appendChild(document.createTextNode(" prefer questions I marked 'review' or have not rated"));
    setup.appendChild(el("p", { class: "muted", text: "Tracks to draw from:" })); setup.appendChild(boxes);
    setup.appendChild(el("div", { class: "controls" }, [nSel, tSel]));
    setup.appendChild(el("div", { class: "simbar" }, [weak]));
    setup.appendChild(el("div", { class: "simbar" }, [go]));
    root.appendChild(setup); root.appendChild(stage);

    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    go.addEventListener("click", function () {
      var pool = D.q.filter(function (x) { return picks[x.t]; });
      if (!pool.length) { stage.innerHTML = "<p>Choose at least one track.</p>"; return; }
      pool = shuffle(pool.slice());
      if (weakCb.checked) pool.sort(function (a, b) { var w = function (x) { var r = getRate(x.id); return r === "review" ? 0 : !r ? 1 : r === "partly" ? 2 : 3; }; return w(a) - w(b); });
      run = { list: pool.slice(0, N), i: 0, res: [] };
      setup.style.display = "none"; ask();
    });
    function ask() {
      clearInterval(timer);
      var x = run.list[run.i], left = SECS, shown = false;
      stage.innerHTML = "";
      var head = el("div", { class: "readout" });
      var qp = el("p", { class: "iq-mockq" }); qp.innerHTML = badge(x.lv) + " <span class='iq-tr'>" + TR[x.t] + "</span><br>" + x.q;
      var tip = el("p", { class: "muted", text: "Answer out loud, as in the interview: state what you know, draw if it helps, give a number where you can. Then reveal the model answer and rate yourself honestly." });
      var ans = el("div", { class: "panel", style: "display:none" });
      ans.innerHTML = "<p>" + x.a + "</p><p class='iq-k'><b>What they are checking:</b> " + x.k + "</p>";
      var reveal = el("button", { type: "button", class: "btn small", text: "Reveal the model answer" });
      var rate = el("div", { class: "simbar", style: "display:none" });
      RATE.forEach(function (r) {
        var b = el("button", { type: "button", class: "btn small", text: r[1] });
        b.addEventListener("click", function () {
          setRate(x.id, r[0]); run.res.push([x, r[0], SECS - left]);
          document.dispatchEvent(new Event("iq-rated"));
          run.i++; if (run.i < run.list.length) ask(); else done();
        });
        rate.appendChild(b);
      });
      function show() { shown = true; clearInterval(timer); ans.style.display = ""; rate.style.display = ""; reveal.style.display = "none"; }
      reveal.addEventListener("click", show);
      function tick() {
        head.innerHTML = "<span>question <b>" + (run.i + 1) + "</b> of " + run.list.length + "</span><span>time left <b style='color:var(" + (left > 20 ? "--ink" : "--warn") + ")'>" + Math.floor(left / 60) + ":" + ("0" + left % 60).slice(-2) + "</b></span>";
        if (left <= 0 && !shown) show();
        left--;
      }
      tick(); timer = setInterval(tick, 1000);
      [head, qp, tip, reveal, ans, rate].forEach(function (e) { stage.appendChild(e); });
    }
    function done() {
      clearInterval(timer);
      var c = { got: 0, partly: 0, review: 0 };
      run.res.forEach(function (r) { c[r[1]]++; });
      var h = "<h4>Mock interview finished</h4><div class='readout'><span>could answer <b>" + c.got + "</b></span><span>partly <b>" + c.partly + "</b></span><span>review <b>" + c.review + "</b></span></div><ul>";
      run.res.forEach(function (r) {
        h += "<li><span class='iq-r iq-" + r[1] + "'>" + r[1] + "</span> " + r[0].q + (r[0].m.length ? " <span class='muted'>(" + modLinks(r[0].m) + ")</span>" : "") + "</li>";
      });
      stage.innerHTML = h + "</ul><p class='muted'>Your ratings are saved in this browser; filter the bank above by <i>Marked review</i> to revise them.</p>";
      var again = el("button", { type: "button", class: "btn", text: "Another round" });
      again.addEventListener("click", function () { stage.innerHTML = ""; setup.style.display = ""; });
      stage.appendChild(again);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="iq-bank"]').forEach(bank);
    document.querySelectorAll('[data-sim="iq-mock"]').forEach(mock);
    var n = document.querySelectorAll("[data-iq-count]");
    n.forEach(function (e) { e.textContent = D.q.length; });
  });
})();
