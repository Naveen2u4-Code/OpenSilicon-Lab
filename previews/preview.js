/* Shared helpers for the interface previews: real syllabus data + the live inverter sim. */
(function () {
  "use strict";
  var S = window.SYLLABUS;
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function track(id) { return S.tracks.filter(function (t) { return t.id === id; })[0]; }
  function mods(id) {
    var t = track(id), out = [];
    t.phases.forEach(function (ph, pi) {
      ph.modules.forEach(function (m) {
        out.push({ id: t.code + String(m.n).padStart(2, "0"), n: m.n, title: m.title, topics: m.topics, page: m.page ? "../" + m.page : null, phase: ph.title, pi: pi, track: t });
      });
    });
    return out;
  }
  var EQ = '<math display="block"><msub><mi>I</mi><mi mathvariant="normal">D</mi></msub><mo>=</mo><mfrac><mn>1</mn><mn>2</mn></mfrac><mi>k</mi><mo lspace="0" rspace="0">′</mo>' +
    '<mrow><mo>(</mo><mfrac><mi>W</mi><mi>L</mi></mfrac><mo>)</mo></mrow><msup><mrow><mo>(</mo><msub><mi>V</mi><mi mathvariant="normal">GS</mi></msub><mo>−</mo><msub><mi>V</mi><mi>t</mi></msub><mo>)</mo></mrow><mn>2</mn></msup>' +
    '<mrow><mo>(</mo><mn>1</mn><mo>+</mo><mi>λ</mi><msub><mi>V</mi><mi mathvariant="normal">DS</mi></msub><mo>)</mo></mrow></math>';
  function sim(h) {
    function sl(id, name, label, min, max, step, val, fmt) {
      return '<label><span>' + label + ' <output for="' + id + '"></output></span><input type="range" id="' + id + '" name="' + name + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"' + (fmt ? ' data-fmt="' + fmt + '"' : "") + "></label>";
    }
    return '<div data-sim="inverter" class="pv-sim"><canvas style="width:100%;height:' + (h || 240) + 'px;display:block"></canvas>' +
      '<div class="pv-controls">' + sl("sim-vin", "vinpct", "V<sub>in</sub>", 0, 100, 1, 42) + sl("sim-vdd", "vdd", "V<sub>DD</sub>", 0.8, 1.8, 0.01, 1.8) +
      sl("sim-vt", "vt", "V<sub>t</sub>", 0.2, 0.7, 0.01, 0.45) + sl("sim-r", "ratio", "k<sub>n</sub>/k<sub>p</sub>", 0.5, 4, 0.05, 1, "ratio") + "</div>" +
      '<div class="readout pv-readout"></div></div>';
  }
  window.PV = { S: S, esc: esc, track: track, mods: mods, EQ: EQ, sim: sim, total: mods("digital").length + mods("analog").length };
})();
