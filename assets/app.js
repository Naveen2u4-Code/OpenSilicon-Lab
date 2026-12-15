/* Shared behaviour: copy buttons, tabs, install checklist. */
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

  document.addEventListener("DOMContentLoaded", function () {
    initCopy();
    initTabs();
    initChecklist();
  });
})();
