// The complete outline and lesson links remain available without JavaScript.
(() => {
  const search = document.getElementById("find-topic");
  const availability = document.getElementById("availability");
  const matches = document.getElementById("matches");
  const nav = document.querySelector(".index-nav");
  const normalize = text => text.toLowerCase().replace(/[µμ]/g, "u").replace(/[-–‑]/g, " ");
  const units = Array.from(document.querySelectorAll(".unit"), section => {
    const heading = section.querySelector(".unit-heading").textContent;
    const topics = Array.from(section.querySelectorAll("[data-coverage]"), row => ({
      row,
      text: normalize(heading + " " + row.querySelector("div").textContent)
    }));
    return { section, topics, link: nav.querySelector('a[href="#' + section.id + '"]') };
  });
  const total = units.reduce((count, unit) => count + unit.topics.length, 0);

  function filter() {
    const words = normalize(search.value).trim().split(/\s+/);
    const mode = availability.value;
    let count = 0;
    for (const { section, topics, link } of units) {
      const before = count;
      for (const { row, text } of topics) {
        const status = row.dataset.coverage;
        const include = mode === "all" || mode === status || (mode === "gaps" && status !== "open");
        row.hidden = !include || !words.every(word => text.includes(word));
        if (!row.hidden) count++;
      }
      section.hidden = link.hidden = count === before;
    }
    nav.hidden = !count;
    matches.textContent = count ? count + " of " + total + " topics" : "No matching topics";
  }

  function clear() {
    search.value = "";
    availability.value = "all";
    filter();
  }
  document.getElementById("clear-filter").addEventListener("click", () => {
    clear();
    search.focus();
  });
  search.addEventListener("input", filter);
  availability.addEventListener("change", filter);
  window.addEventListener("hashchange", () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target && target.closest("[hidden]")) {
      clear();
      target.scrollIntoView();
    }
  });
  filter();
  document.querySelector(".index-tools").hidden = false;
})();
