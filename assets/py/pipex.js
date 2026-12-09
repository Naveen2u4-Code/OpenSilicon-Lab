/* Pipeline explorer for P13. Mount: <div class="py-pipe"></div>. Plain JavaScript, no Python needed.
   The same three-stage job (read lines, keep the errors, take the time) done with lists, where every stage finishes
   before the next begins, or with generators, where each result is pulled through all the stages by itself. */
(function () {
  "use strict";
  var LOG = [[0, "INFO"], [120, "INFO"], [340, "ERROR"], [350, "INFO"], [910, "ERROR"], [915, "WARN"], [990, "INFO"], [1200, "ERROR"], [1210, "INFO"], [1300, "INFO"], [1340, "ERROR"], [1500, "INFO"]];
  var WANT = { "1": 1, "2": 2, all: Infinity };

  // the whole run as a list of steps: {say, at (which stage is busy), read, lines, errs, out}: what each stage holds now
  function play(lazy, want) {
    var steps = [], read = 0, lines = [], errs = [], out = [], made = 0, most = 0;
    function add(at, say) {
      var held = lines.length + errs.length;
      most = Math.max(most, held);
      steps.push({ at: at, say: say, read: read, lines: lines.slice(), errs: errs.slice(), out: out.slice(), held: held, most: most });
    }
    function isErr(r) { return r[1] === "ERROR"; }
    if (!lazy) {
      add(-1, "Nothing has run yet.");
      LOG.forEach(function (r) { read++; lines.push(r); add(0, "The first stage reads line " + read + " into its list."); });
      LOG.forEach(function (r, i) { if (isErr(r)) errs.push(r); add(1, "The second stage looks at line " + (i + 1) + (isErr(r) ? ": an error, so it goes into a second list." : ": not an error.")); });
      errs.forEach(function (r) { if (out.length < want) { out.push(r[0]); add(2, "The loop takes " + r[0] + " from the second list."); } });
      add(-1, "Finished. Both lists were in memory at once: " + most + " items" + (want < 4 ? ", for " + want + (want > 1 ? " results" : " result") + "." : "."));
    } else {
      add(-1, "Both generators exist, and neither has run a line.");
      while (out.length < want) {
        add(2, "The loop asks for " + (out.length ? "another" : "a") + " result: next(errors).");
        var hit = null;
        while (read < LOG.length && !hit) {
          var r = LOG[read++];
          lines = [r];
          add(0, "It needs a line, so the file gives line " + read + " and waits.");
          if (isErr(r)) hit = r;
          lines = []; errs = hit ? [hit] : [];
          add(1, "Line " + read + (hit ? " is an error: pass it on." : " is not an error: drop it, and ask for the next."));
        }
        if (!hit) { add(2, "The file has no more lines: StopIteration ends the loop."); break; }
        errs = []; out.push(hit[0]);
        add(2, hit[0] + " comes out at the end. Everything pauses.");
      }
      add(-1, "Finished. There was never more than " + most + " item in memory" + (read < LOG.length ? ", and lines " + (read + 1) + " to " + LOG.length + " were never read." : "."));
    }
    return steps;
  }
  var CODE = {
    list: 'lines  = [x.split() for x in open("sim.log")]\nerrors = [w for w in lines if w[1] == "ERROR"]\nfor w in errors:\n    print(w[0])',
    gen: 'lines  = (x.split() for x in open("sim.log"))\nerrors = (w for w in lines if w[1] == "ERROR")\nfor w in errors:\n    print(w[0])'
  };

  function mount(root) {
    var lazy = true, want = "2", steps, k = 0, timer = null;
    root.innerHTML =
      '<div class="hp-ctl px-top"><button type="button" class="btn small" data-m="list">lists [ ]</button><button type="button" class="btn small" data-m="gen">generators ( )</button>' +
      '<label>stop after <select class="px-want"><option value="1">1 error</option><option value="2">2 errors</option><option value="all">all of them</option></select></label></div>' +
      '<pre class="px-code"></pre><div class="px-stages">' +
      ['sim.log|the file', 'lines|', 'errors|', 'printed|'].map(function (t, i) { var p = t.split("|"); return '<div class="px-st" data-i="' + i + '"><b>' + p[0] + '</b><div class="px-items"></div></div>'; }).join("") + "</div>" +
      '<div class="hp-ctl"><button type="button" class="btn small" data-d="first" title="start again">⏮</button><button type="button" class="btn small" data-d="-1">◀ Back</button><button type="button" class="btn small primary" data-d="1">Step ▶</button><button type="button" class="btn small" data-d="play">Play</button></div>' +
      '<p class="hp-note px-note" aria-live="polite"></p><div class="hp-foot"><span>lines read: <b class="px-read"></b> of ' + LOG.length + '</span><span>items in memory now: <b class="px-held"></b></span><span>most at any moment: <b class="px-most"></b></span></div>';
    var $ = function (s) { return root.querySelector(s); }, box = [].map.call(root.querySelectorAll(".px-st"), function (d) { return d; });
    function chip(r) { return '<span class="px-i' + (r[1] === "ERROR" ? " e" : "") + '">' + r[0] + " " + r[1] + "</span>"; }
    function stop() { if (timer) clearInterval(timer); timer = null; $('[data-d="play"]').textContent = "Play"; }
    function draw() {
      var s = steps[k];
      $(".px-code").textContent = CODE[lazy ? "gen" : "list"] + (want === "all" ? "" : "\n    # ... and break after " + want);
      function fill(i, h) { box[i].querySelector(".px-items").innerHTML = h || '<span class="px-none">empty</span>'; }
      fill(0, LOG.map(function (r, i) { return '<span class="px-i' + (r[1] === "ERROR" ? " e" : "") + (i < s.read ? " gone" : "") + '">' + r[0] + " " + r[1] + "</span>"; }).join(""));
      fill(1, s.lines.map(chip).join("")); fill(2, s.errs.map(chip).join(""));
      fill(3, s.out.map(function (t) { return '<span class="px-i out">' + t + "</span>"; }).join(""));
      box.forEach(function (d, i) { d.classList.toggle("on", s.at === i - 1 && i > 0); });
      $(".px-note").textContent = "Step " + (k + 1) + " of " + steps.length + ". " + s.say;
      $(".px-read").textContent = s.read; $(".px-held").textContent = s.held; $(".px-most").textContent = s.most;
      [].forEach.call(root.querySelectorAll("[data-m]"), function (b) { b.classList.toggle("on", (b.dataset.m === "gen") === lazy); });
      if (k === steps.length - 1) stop();
    }
    function restart() { stop(); steps = play(lazy, WANT[want]); k = 0; draw(); }
    function go(i) { k = Math.max(0, Math.min(i, steps.length - 1)); draw(); }
    root.addEventListener("click", function (e) {
      var m = e.target.closest("[data-m]"), d = e.target.closest("[data-d]");
      if (m) { lazy = m.dataset.m === "gen"; restart(); }
      if (!d) return;
      var x = d.dataset.d;
      if (x === "play") {
        if (timer) return stop();
        if (k === steps.length - 1) k = 0;
        timer = setInterval(function () { go(k + 1); }, 550);
        d.textContent = "Pause"; return;
      }
      stop(); go(x === "first" ? 0 : k + +x);
    });
    $(".px-want").value = want;
    $(".px-want").onchange = function () { want = this.value; restart(); };
    restart();
  }
  function init() { [].forEach.call(document.querySelectorAll(".py-pipe"), mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
