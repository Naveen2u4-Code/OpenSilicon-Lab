/* Courseware shell shared by every page: header with module menus, mobile menu,
   reading-progress bar and "on this page" highlighting.
   Load in <head> after syllabus.js:  <script src="assets/shell.js"></script> */
(function () {
  "use strict";
  var me = document.currentScript;
  var ROOT = me ? me.getAttribute("src").replace(/assets\/shell\.js.*$/, "") : "";

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function here() { return decodeURIComponent(location.pathname.replace(/\\/g, "/")); }
  function isPage(p) { var x = here(); return x.slice(-p.length - 1) === "/" + p || x === p; }

  function build() {
    var S = window.SYLLABUS;
    var cur = null, first = null;
    if (S) S.tracks.forEach(function (t) {
      t.phases.forEach(function (ph) {
        ph.modules.forEach(function (m) {
          if (m.page && !first) first = m;
          if (m.page && isPage(m.page)) cur = { t: t, m: m };
        });
      });
    });
    var onInstall = isPage("install.html") || isPage("install-native.html") || isPage("install-vscode.html") || isPage("tool-tour.html");
    var onSkills = isPage("skills.html");
    var onIntern = isPage("internships.html");
    var onCareer = onSkills || onIntern || isPage("interview.html");
    var onShuttle = isPage("shuttles.html");
    var onFab = isPage("fabrication.html") || isPage("product.html");
    var onRF = isPage("rf.html");
    var onCap = isPage("capstone.html");
    var onPy = /\/python\//.test(here());
    var onMaterials = isPage("materials.html");
    var onVlsi = isPage("vlsi-design.html");
    var onIndex = !cur && !onInstall && !onCareer && !onShuttle && !onFab && !onRF && !onCap && !onPy && !onMaterials && !onVlsi;

    function menu(t) {
      var items = t.phases.map(function (ph) {
        return '<div class="ac-mhead">' + esc(ph.title) + "</div>" + ph.modules.map(function (m) {
          var id = t.code + String(m.n).padStart(2, "0");
          var on = cur && cur.m === m ? " on" : "";
          return m.page
            ? '<a class="ac-mi' + on + '" href="' + ROOT + esc(m.page) + '"><span class="ac-n open">' + m.n + "</span>" + esc(m.title) + '<em class="ok">Open</em></a>'
            : '<span class="ac-mi off"><span class="ac-n">' + m.n + "</span>" + esc(m.title) + "<em>Soon</em></span>";
        }).join("");
      }).join("");
      var active = cur && cur.t === t ? " on" : "";
      return '<div class="ac-menu" style="--tc:var(--' + t.id + ')"><button type="button" class="ac-link' + active + '" aria-haspopup="true">' +
        esc({ D: "Digital", F: "FPGA", A: "Analog" }[t.code] || t.title.replace(" Design", "")) + '</button><div class="ac-drop"><div class="ac-dtitle">' + esc(t.title) + "<small>" + esc(t.blurb) + "</small></div>" + items + "</div></div>";
    }

    // EDC units: keep in step with builtUnits/units in edc/index.html
    var EDC_UNITS = ["Semiconductor Fundamentals", "PN Junction Diode", "Special Purpose Diodes", "Rectifiers and Filters", "BJT",
      "Transistor Biasing and Stabilization", "Small Signal BJT Analysis", "Field Effect Transistors", "Special Devices", "Feedback Amplifiers and Oscillators"];
    var EDC_BUILT = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    function edcMenu() {
      var items = EDC_UNITS.map(function (title, i) {
        var n = i + 1;
        return EDC_BUILT.indexOf(n) !== -1
          ? '<a class="ac-mi" href="' + ROOT + "edc/unit-" + n + '/index.html"><span class="ac-n open">' + n + "</span>" + esc(title) + '<em class="ok">Open</em></a>'
          : '<span class="ac-mi off"><span class="ac-n">' + n + "</span>" + esc(title) + "<em>Soon</em></span>";
      }).join("");
      return '<div class="ac-menu" style="--tc:var(--edc)"><button type="button" class="ac-link' + (onMaterials ? " on" : "") + '" aria-haspopup="true">EDC</button>' +
        '<div class="ac-drop"><a class="ac-dtitle" href="' + ROOT + 'edc/index.html" style="display:block;text-decoration:none">Electronic Devices &amp; Circuits' +
        "<small>From semiconductor devices to feedback amplifiers and oscillators. Open the course home.</small></a>" +
        '<a class="ac-mi" href="' + ROOT + 'materials.html">Semiconductor Materials<em class="ok">Index</em></a>' +
        '<div class="ac-mhead">Units</div>' + items + "</div></div>";
    }

    function vlsiMenu() {
      var course = ROOT + "vlsi-design.html";
      var units = ["Introduction to CMOS technology", "VLSI circuit design process", "Gate-level design",
        "Datapath subsystems", "Programmable logic devices"];
      var items = units.map(function (title, i) {
        var n = i + 1;
        return '<a class="ac-mi" href="' + course + '#unit-' + n + '"><span class="ac-n open">' + n + '</span>' + esc(title) + '</a>';
      }).join("");
      return '<div class="ac-menu" style="--tc:var(--digital)"><button type="button" class="ac-link' + (onVlsi ? " on" : "") + '" aria-haspopup="true">VLSI Design</button>' +
        '<div class="ac-drop"><a class="ac-dtitle" href="' + course + '" style="display:block;text-decoration:none">VLSI Design' +
        '<small>Open the full course · 5 units · 50 hours</small></a>' +
        '<div class="ac-mhead">Units</div>' + items + '</div></div>';
    }

    // Fabrication page sections: keep in step with the section ids in fabrication.html
    var FAB_SECTIONS = [
      ["Overview", [["why", "Why learn the whole flow"], ["explorer", "Process-flow explorer"]]],
      ["Front end of line", [["wafer", "The starting wafer"], ["isolation", "Isolation: LOCOS and STI"], ["wells", "N and P wells"],
        ["gate", "Gate formation"], ["etch", "Etching: selectivity, anisotropy"], ["ldd", "LDD and sidewall spacers"], ["sd", "Source and drain"]]],
      ["Back end of line", [["contacts", "Silicide, local interconnect"], ["metal", "Multilevel metal"]]],
      ["Wrap-up", [["summary", "The 16 masks, key ideas"], ["pdk", "From flow to PDK layers"], ["quiz", "Check yourself"]]],
      ["From die to product", [["product.html#wafer", "Dies per wafer and yield"], ["product.html#cost", "What one chip costs"],
        ["product.html#test", "Wafer sort and final test"], ["product.html#cpk", "Process capability, Cp and Cpk"],
        ["product.html#package", "Packaging and heat"], ["product.html#reliability", "Reliability, qualification"]]]
    ];
    function fabMenu() {
      var n = 0, items = FAB_SECTIONS.map(function (g) {
        return '<div class="ac-mhead">' + esc(g[0]) + "</div>" + g[1].map(function (it) {
          n++;
          var href = it[0].indexOf(".html") !== -1 ? it[0] : "fabrication.html#" + it[0];   // product.html items carry their own page
          return '<a class="ac-mi" href="' + ROOT + href + '"><span class="ac-n open">' + n + "</span>" + esc(it[1]) + "</a>";
        }).join("");
      }).join("");
      return '<div class="ac-menu" style="--tc:var(--fpga)"><button type="button" class="ac-link' + (onFab ? " on" : "") + '" aria-haspopup="true">Fabrication</button>' +
        '<div class="ac-drop"><a class="ac-dtitle" href="' + ROOT + 'fabrication.html" style="display:block;text-decoration:none">Device fabrication' +
        "<small>The 16-mask CMOS process flow, then yield, cost, test, packaging and qualification.</small></a>" + items + "</div></div>";
    }

    // RF engineering page: topics r1..r10 come from roles.js when it is loaded; keep in step with rf.html
    var RF_TOPICS = (window.ROLES && window.ROLES.rfTopics) || ["Electronics fundamentals", "RF fundamentals", "Impedance matching", "RF components",
      "RF system architecture", "RF simulation", "RF PCB design", "Testing and validation", "Debugging and troubleshooting", "Industry-oriented projects"];
    function rfMenu() {
      var items = '<div class="ac-mhead">Roadmap</div>' + RF_TOPICS.map(function (title, i) {
        return '<a class="ac-mi" href="' + ROOT + "rf.html#r" + (i + 1) + '"><span class="ac-n open">' + (i + 1) + "</span>" + esc(title) + "</a>";
      }).join("") +
        '<div class="ac-mhead">In a real product</div>' +
        '<a class="ac-mi" href="' + ROOT + 'rf.html#phone"><span class="ac-n open">P</span>Inside a phone\'s RF front end</a>' +
        '<div class="ac-mhead">Careers</div>' +
        '<a class="ac-mi" href="' + ROOT + 'rf.html#tools"><span class="ac-n open">T</span>Open-source RF toolkit</a>' +
        '<a class="ac-mi" href="' + ROOT + 'rf.html#roles"><span class="ac-n open">J</span>RF job roles and skills</a>';
      return '<div class="ac-menu" style="--tc:var(--rf)"><button type="button" class="ac-link' + (onRF ? " on" : "") + '" aria-haspopup="true">RF</button>' +
        '<div class="ac-drop"><a class="ac-dtitle" href="' + ROOT + 'rf.html" style="display:block;text-decoration:none">RF engineering' +
        "<small>From electronics engineer to RF engineer: topics, tools and job skills. Open the page.</small></a>" + items + "</div></div>";
    }

    // Python course: keep in step with assets/python-course.js (titles, and which lessons have a page)
    var PY_PHASES = [["Basics", ["First steps", "Numbers, variables and operators", "Strings and text", "Decisions and loops", "Functions"]],
      ["Data structures", ["Lists and tuples", "Dictionaries and sets", "Stacks, queues and heaps", "Searching, sorting and recursion", "Linked lists, trees and graphs"]],
      ["Writing real programs", ["Files and exceptions", "Object-oriented Python", "Iterators, generators and decorators", "Regular expressions and parsing", "Command-line tools and environments"]],
      ["Advanced Python for engineers", ["NumPy, SciPy and Matplotlib", "Data analysis with pandas", "Python on a Raspberry Pi: GPIO and sensors", "Testing and code quality", "Performance and concurrency", "Python for verification", "Final project: a logic simulator"]]];
    var PY_PAGES = { 1: "python/p01-first-steps.html", 2: "python/p02-numbers-variables.html", 3: "python/p03-strings.html", 4: "python/p04-decisions-loops.html", 5: "python/p05-functions.html", 6: "python/p06-lists-tuples.html", 7: "python/p07-dicts-sets.html", 8: "python/p08-stacks-queues-heaps.html", 9: "python/p09-search-sort-recursion.html", 10: "python/p10-lists-trees-graphs.html", 11: "python/p11-files-exceptions.html", 12: "python/p12-classes-objects.html", 13: "python/p13-iterators-generators-decorators.html", 14: "python/p14-regular-expressions.html", 15: "python/p15-command-line-tools.html", 16: "python/p16-numpy-scipy-matplotlib.html", 17: "python/p17-pandas.html", 21: "python/p21-verification.html" };   // lesson number -> page
    function pyMenu() {
      var n = 0, items = PY_PHASES.map(function (g) {
        return '<div class="ac-mhead">' + esc(g[0]) + "</div>" + g[1].map(function (title) {
          n++;
          return PY_PAGES[n]
            ? '<a class="ac-mi" href="' + ROOT + PY_PAGES[n] + '"><span class="ac-n open">' + n + "</span>" + esc(title) + '<em class="ok">Open</em></a>'
            : '<span class="ac-mi off"><span class="ac-n">' + n + "</span>" + esc(title) + "<em>Soon</em></span>";
        }).join("");
      }).join("");
      return '<div class="ac-menu" style="--tc:var(--python)"><button type="button" class="ac-link' + (onPy ? " on" : "") + '" aria-haspopup="true">Python</button>' +
        '<div class="ac-drop"><a class="ac-dtitle" href="' + ROOT + 'python/index.html" style="display:block;text-decoration:none">Python for chip engineers' +
        "<small>From first steps to data structures and beyond, with the Python Arcade. Open the course home.</small></a>" +
        '<a class="ac-mi" href="' + ROOT + 'python/arcade.html"><span class="ac-n open">▶</span>The Python Arcade (game)</a>' + items + "</div></div>";
    }

    function careerMenu() {
      var it = [["skills.html", "S", "Job-skills map", "every role and the modules that teach its skills"],
        ["internships.html", "I", "Internships", "when and where to apply"],
        ["interview.html", "Q", "Interview preparation", "question bank and mock interview"]];
      return '<div class="ac-menu" style="--tc:var(--accent)"><button type="button" class="ac-link' + (onCareer ? " on" : "") + '" aria-haspopup="true">Careers</button>' +
        '<div class="ac-drop"><span class="ac-dtitle" style="display:block">Careers<small>From the course to a job: skills, internships and interviews.</small></span>' +
        it.map(function (x) { return '<a class="ac-mi" href="' + ROOT + x[0] + '"><span class="ac-n open">' + x[1] + "</span>" + esc(x[2]) + "</a>"; }).join("") + "</div></div>";
    }

    if (!document.querySelector('link[rel="icon"]')) {
      var ic = document.createElement("link");
      ic.rel = "icon"; ic.type = "image/svg+xml"; ic.href = ROOT + "assets/favicon.svg";
      document.head.appendChild(ic);
    }
    var head = document.createElement("header");
    head.className = "ac-head";
    head.innerHTML =
      '<div class="ac-bar">' +
      '<a class="ac-logo" href="' + ROOT + 'index.html"><img src="' + ROOT + 'assets/logo.svg" alt="" width="34" height="34">OpenSilicon <span>Lab</span></a>' +
      '<nav class="ac-nav">' +
      '<a class="ac-link' + (onIndex ? " on" : "") + '" href="' + ROOT + 'index.html">Course</a>' +
      '<a class="ac-link' + (onInstall ? " on" : "") + '" href="' + ROOT + 'install.html">Setup</a>' +
      (S ? S.tracks.map(menu).join("") : "") +
      edcMenu() +
      vlsiMenu() +
      fabMenu() +
      rfMenu() +
      pyMenu() +
      careerMenu() +
      '<a class="ac-link' + (onShuttle ? " on" : "") + '" href="' + ROOT + 'shuttles.html">Shuttles</a>' +
      "</nav>" +
      '<a class="ac-cta" href="' + ROOT + (onIndex && first ? esc(first.page) : "index.html#path") + '">' + (onIndex ? "Start learning" : "Learning path") + "</a>" +
      '<button type="button" class="ac-burger" aria-label="Menu" aria-expanded="false"><span></span><span></span><span></span></button>' +
      '</div><div class="ac-progress"><i></i></div>';
    var old = document.querySelector(".topbar");
    if (old) old.replaceWith(head); else document.body.insertBefore(head, document.body.firstChild);
    document.body.classList.add("ac");

    // mobile menu
    var burger = head.querySelector(".ac-burger");
    burger.addEventListener("click", function () {
      var open = head.classList.toggle("open");
      burger.setAttribute("aria-expanded", String(open));
    });
    // dropdowns open on click too (touch screens)
    head.querySelectorAll(".ac-menu > button").forEach(function (b) {
      b.addEventListener("click", function () {
        var m = b.parentNode, was = m.classList.contains("show");
        head.querySelectorAll(".ac-menu.show").forEach(function (x) { x.classList.remove("show"); });
        if (!was) m.classList.add("show");
      });
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".ac-menu")) head.querySelectorAll(".ac-menu.show").forEach(function (x) { x.classList.remove("show"); });
    });
    // a link inside a dropdown (e.g. a section of the same page) closes the menus
    head.querySelectorAll(".ac-drop a").forEach(function (a) {
      a.addEventListener("click", function () {
        head.querySelectorAll(".ac-menu.show").forEach(function (x) { x.classList.remove("show"); });
        head.classList.remove("open"); burger.setAttribute("aria-expanded", "false");
        if (document.activeElement) document.activeElement.blur();
      });
    });

    // reading progress (module and install pages)
    var bar = head.querySelector(".ac-progress i");
    var toc = document.querySelector(".toc");
    if (!onIndex) {
      var tick = 0;
      var upd = function () {
        var d = document.documentElement, max = d.scrollHeight - d.clientHeight;
        bar.style.width = (max > 0 ? Math.min(100, 100 * d.scrollTop / max) : 0) + "%";
        if (toc) spy();
      };
      window.addEventListener("scroll", function () { if (!tick) tick = requestAnimationFrame(function () { tick = 0; upd(); }); }, { passive: true });
      setTimeout(upd, 60);
    }

    // highlight the section being read in the page's "on this page" card
    var links = toc ? Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]')) : [];
    var secs = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
    function spy() {
      var best = 0;
      secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= 120) best = i; });
      links.forEach(function (a, i) { a.classList.toggle("on", i === best); });
      // a long contents card scrolls on its own: keep the highlighted link in view
      var a = links[best];
      if (a && toc.scrollHeight > toc.clientHeight + 1) {
        var top = a.getBoundingClientRect().top - toc.getBoundingClientRect().top + toc.scrollTop, bottom = top + a.offsetHeight;
        if (top < toc.scrollTop + 8) toc.scrollTop = Math.max(0, top - 40);
        else if (bottom > toc.scrollTop + toc.clientHeight - 8) toc.scrollTop = bottom - toc.clientHeight + 40;
      }
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
