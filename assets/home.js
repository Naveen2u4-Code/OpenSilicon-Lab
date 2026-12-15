/* Homepage only. Lessons retain the shared learning shell and step checklists. */
(() => {
  "use strict";

  const nav = document.querySelector("nav");
  const burger = document.querySelector(".burger");
  const narrow = matchMedia("(max-width: 1170px)");
  const menus = [...nav.querySelectorAll("details")];

  function collapse(except) {
    for (const menu of menus) {
      if (menu !== except) menu.open = false;
    }
  }

  function closeNav() {
    collapse();
    burger.hidden = !narrow.matches;
    burger.setAttribute("aria-expanded", "false");
    nav.hidden = narrow.matches;
  }

  closeNav();
  narrow.addEventListener("change", closeNav);
  burger.addEventListener("click", () => {
    if (!nav.hidden) return closeNav();
    nav.hidden = false;
    burger.setAttribute("aria-expanded", "true");
  });
  nav.addEventListener("click", event => {
    if (event.target.closest("a")) closeNav();
    else collapse(event.target.closest("details"));
  });
  document.addEventListener("click", event => {
    if (!nav.contains(event.target) && !burger.contains(event.target)) closeNav();
  });
  document.addEventListener("focusin", event => {
    if (!nav.contains(event.target) && !burger.contains(event.target)) closeNav();
    else collapse(event.target.closest("details"));
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    const open = menus.find(menu => menu.open);
    if (open) {
      open.open = false;
      open.querySelector("summary").focus();
    } else if (narrow.matches && !nav.hidden) {
      closeNav();
      burger.focus();
    }
  });

  const root = document.querySelector("#syllabus");
  const search = document.querySelector("#search");
  const filter = document.querySelector("#filter");
  const available = document.querySelector("#available");
  const clear = document.querySelector("#clear");
  const meter = document.querySelector("progress");
  const key = "opensilicon:completed:v1";
  const modules = [];
  const tracks = [];

  function append(parent, tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }

  // Keep the existing module and track fragments addressable, including planned entries.
  for (const track of window.SYLLABUS.tracks) {
    filter.add(new Option(track.title, track.id));
    const group = append(root, "details");
    group.id = "track-" + track.id;
    const heading = append(group, "summary", track.title);
    const count = append(heading, "small");
    const phases = [];
    for (const phase of track.phases) {
      const block = append(group, "div");
      append(block, "h3", phase.title);
      const rows = [];
      for (const item of phase.modules) {
        const row = append(block, "div");
        const id = track.code + String(item.n).padStart(2, "0");
        row.className = "module";
        row.id = id;
        const copy = append(row, "div");
        const title = append(copy, item.page ? "a" : "b", id + " · " + item.title);
        append(copy, "small", item.topics.join(" · "));
        if (item.page) {
          title.href = item.page;
          const label = append(row, "label");
          const box = append(label, "input");
          box.type = "checkbox";
          box.autocomplete = "off";
          box.setAttribute("aria-label", "Mark " + id + " " + item.title + " completed");
          label.append("Completed");
          modules.push({id, box});
        } else {
          append(row, "strong", "Coming Soon");
        }
        rows.push({row, text: copy.textContent.toLowerCase(), published: Boolean(item.page)});
      }
      phases.push({block, rows});
    }
    const ideas = append(group, "details");
    append(ideas, "summary", "Project ideas · published and proposed topics");
    const list = append(ideas, "ul");
    for (const [code, name, level] of track.projects) {
      append(list, "li", code + " · " + name + " (" + level + ")");
    }
    tracks.push({id: track.id, group, count, phases, ideas});
  }

  function applyFilters() {
    const query = search.value.trim().toLowerCase();
    const terms = query.split(/\s+/);
    let total = 0;
    for (const track of tracks) {
      let matches = 0;
      const selected = !filter.value || filter.value === track.id;
      for (const {block, rows} of track.phases) {
        const previous = matches;
        for (const {row, text, published} of rows) {
          row.hidden = !selected || (available.checked && !published) ||
            !terms.every(term => text.includes(term));
          if (!row.hidden) matches++;
        }
        block.hidden = previous === matches;
      }
      track.count.textContent = matches + (matches === 1 ? " module" : " modules");
      track.group.hidden = !matches;
      track.group.open = matches > 0 && Boolean(query || filter.value || available.checked);
      track.ideas.hidden = Boolean(query || available.checked);
      total += matches;
    }
    document.querySelector("#result-count").textContent = total
      ? total + (total === 1 ? " module" : " modules") + " shown"
      : "No matches. Try another topic or filter.";
  }

  function revealFragment() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target || !root.contains(target)) return;
    search.value = filter.value = "";
    available.checked = false;
    applyFilters();
    target.closest("details").open = true;
    target.scrollIntoView();
  }

  search.addEventListener("input", applyFilters);
  filter.addEventListener("change", applyFilters);
  available.addEventListener("change", applyFilters);
  window.addEventListener("hashchange", revealFragment);
  applyFilters();
  revealFragment();

  function warn() {
    document.querySelector("#storage-warning").hidden = false;
  }
  function updateProgress(save) {
    const completed = modules.filter(m => m.box.checked).map(m => m.id);
    meter.max = modules.length;
    meter.value = completed.length;
    clear.disabled = !completed.length;
    document.querySelector("#done").textContent = completed.length + " of " + modules.length + " available modules completed";
    if (!save) return;
    try {
      if (completed.length) localStorage.setItem(key, JSON.stringify(completed));
      else localStorage.removeItem(key);
    } catch { warn(); }
  }
  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      for (const {id, box} of modules) box.checked = Array.isArray(saved) && saved.includes(id);
    } catch { warn(); }
    updateProgress(false);
  }
  root.addEventListener("change", () => updateProgress(true));
  clear.addEventListener("click", () => {
    if (!confirm("Clear module completion marks in this browser? Lab and installation checklists will stay unchanged.")) return;
    for (const {box} of modules) box.checked = false;
    updateProgress(true);
  });
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) restore();
  });
  restore();
})();
