/* Shared behaviour: copy buttons, tabs, install checklist, syllabus index. */
(function () {
  "use strict";

  /* ---------- copy buttons on <pre data-copy> ---------- */
  function initCopy() {
    document.querySelectorAll("pre[data-copy]").forEach(function (pre) {
      var btn = document.createElement("button");
      btn.className = "copy";
      btn.type = "button";
      btn.textContent = "Copy";
      btn.addEventListener("click", function () {
        // copy only real command text: skip prompts (.p) and comments (.c)
        var clone = pre.cloneNode(true);
        clone.querySelectorAll(".p, .copy").forEach(function (n) { n.remove(); });
        var text = clone.textContent.replace(/^\n+|\s+$/g, "");
        navigator.clipboard.writeText(text).then(function () {
          btn.textContent = "Copied";
          setTimeout(function () { btn.textContent = "Copy"; }, 1400);
        }, function () { btn.textContent = "Select + Ctrl+C"; });
      });
      pre.appendChild(btn);
    });
  }

  /* ---------- tabs: .tabs[data-group] + .tabpanel[data-group][data-tab] ---------- */
  function initTabs() {
    document.querySelectorAll(".tabs[data-group]").forEach(function (bar) {
      var group = bar.dataset.group;
      var buttons = bar.querySelectorAll("button[data-tab]");
      function select(tab) {
        buttons.forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.tab === tab)); });
        document.querySelectorAll('.tabpanel[data-group="' + group + '"]').forEach(function (p) {
          p.hidden = p.dataset.tab !== tab;
        });
        try { localStorage.setItem("tab:" + group, tab); } catch (e) {}
      }
      buttons.forEach(function (b) { b.addEventListener("click", function () { select(b.dataset.tab); }); });
      var saved = null;
      try { saved = localStorage.getItem("tab:" + group); } catch (e) {}
      if (!saved && group === "os") {
        var ua = navigator.userAgent;
        saved = /Windows/.test(ua) ? "win" : /Mac/.test(ua) ? "mac" : "linux";
      }
      select(saved && bar.querySelector('[data-tab="' + saved + '"]') ? saved : buttons[0].dataset.tab);
    });
  }

  /* ---------- install checklist with saved progress ---------- */
  function initChecklist() {
    var boxes = document.querySelectorAll(".step input[type=checkbox][data-key]");
    if (!boxes.length) return;
    var bar = document.querySelector(".progress .bar i");
    var label = document.querySelector(".progress small");
    function update() {
      var visible = Array.prototype.filter.call(boxes, function (b) { return !b.closest("[hidden]"); });
      var done = visible.filter(function (b) { return b.checked; }).length;
      var pct = visible.length ? Math.round((100 * done) / visible.length) : 0;
      if (bar) bar.style.width = pct + "%";
      if (label) label.textContent = done + " of " + visible.length + " steps done";
    }
    boxes.forEach(function (b) {
      try { b.checked = localStorage.getItem("step:" + b.dataset.key) === "1"; } catch (e) {}
      b.addEventListener("change", function () {
        try { localStorage.setItem("step:" + b.dataset.key, b.checked ? "1" : "0"); } catch (e) {}
        update();
      });
    });
    document.querySelectorAll(".tabs button").forEach(function (t) { t.addEventListener("click", update); });
    var reset = document.getElementById("reset-progress");
    if (reset) reset.addEventListener("click", function () {
      boxes.forEach(function (b) { b.checked = false; try { localStorage.removeItem("step:" + b.dataset.key); } catch (e) {} });
      update();
    });
    update();
  }

  /* ---------- syllabus index ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function initIndex() {
    var root = document.getElementById("syllabus");
    if (!root || !window.SYLLABUS) return;
    var state = { track: "all", q: "" };

    function modHtml(track, m) {
      var id = track.code + String(m.n).padStart(2, "0");
      var tag = m.page ? "a" : "article";
      return (
        "<" + tag + ' class="panel step-card' + (m.page ? " open" : "") + '" id="' + id + '" data-n="' + m.n + '"' + (m.page ? ' href="' + esc(m.page) + '"' : "") + ">" +
        "<div><h3><small>" + id + "</small>" + esc(m.title) + "</h3>" +
        '<div class="topics">' + m.topics.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div></div>" +
        (m.page ? '<span class="badge o">Open →</span>' : '<span class="badge s">Coming soon</span>') +
        "</" + tag + ">"
      );
    }
    function matches(m) {
      if (!state.q) return true;
      var hay = [m.title, m.topics.join(" ")].join(" ").toLowerCase();
      return state.q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
    }
    function render() {
      var html = "";
      var total = 0;
      SYLLABUS.tracks.forEach(function (t) {
        if (state.track !== "all" && state.track !== t.id) return;
        var body = "";
        t.phases.forEach(function (p) {
          var mods = p.modules.filter(matches);
          if (!mods.length) return;
          total += mods.length;
          body += '<div class="phase"><h3>' + esc(p.title) + "</h3></div>" +
            mods.map(function (m) { return modHtml(t, m); }).join("");
        });
        if (!body && state.q) return;
        var count = t.phases.reduce(function (s, p) { return s + p.modules.length; }, 0);
        html +=
          '<div class="track" id="track-' + t.id + '" data-track="' + t.id + '">' +
          '<div class="track-head"><h2>' + esc(t.title) + '</h2>' +
          '<span class="chipc">' + count + " modules · " + t.projects.length + " projects</span></div>" +
          '<p class="muted" style="margin-top:0">' + esc(t.blurb) + "</p>" + '<div class="path">' + body + "</div>" +
          (state.q ? "" :
            '<div class="phase"><h3>Real-time projects</h3><div class="projects">' +
            t.projects.map(function (p) {
              return '<div><span class="pid">' + esc(p[0]) + "</span><span>" + esc(p[1]) + '</span><span class="lvl">' + esc(p[2]) + "</span></div>";
            }).join("") + "</div></div>") +
          "</div>";
      });
      root.innerHTML = html || '<p class="empty">No module matches “' + esc(state.q) + "”.</p>";
      var c = document.getElementById("result-count");
      if (c) c.textContent = state.q ? total + " matching modules" : "";
    }

    document.querySelectorAll("[data-track-filter]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.track = b.dataset.trackFilter;
        document.querySelectorAll("[data-track-filter]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        render();
      });
    });
    var search = document.getElementById("search");
    if (search) search.addEventListener("input", function () { state.q = search.value.trim().toLowerCase(); render(); });
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    initCopy();
    initTabs();
    initChecklist();
    initIndex();
  });
})();
