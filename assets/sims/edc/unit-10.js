// Unit 10. Small-signal and resonator models in SI units unless labelled.
(() => {
  "use strict";
  const box = document.querySelector("figure");
  const controls = [...box.querySelectorAll("input, select")];
  const chart = box.querySelector(".chart");
  const picture = box.querySelector(".diagram");
  const play = box.querySelector("[data-play]");
  const blue = "#4fc3f7", gold = "#ffd54f", green = "#81c784";
  const tau = 2 * Math.PI;
  const fixed = (x, digits = 2) => x.toFixed(digits);
  const hz = f => f >= 1e6 ? fixed(f / 1e6, 4) + " MHz" :
    f >= 1e3 ? fixed(f / 1e3, 3) + " kHz" : fixed(f) + " Hz";
  let sweep = 0, playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let move, raf;

  function results(values) {
    box.querySelector(".metrics").innerHTML = Object.entries(values).map(([name, value]) =>
      `<div>${name}<b>${value}</b></div>`).join("");
  }

  const line = (d, color = "#cfd8dc", width = 2) =>
    `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linejoin="round"/>`;
  const text = (x, y, str, color = "#e6e9ef", anchor = "middle") =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" style="fill:${color}">${str}</text>`;
  function diagram(height, contents) {
    picture.innerHTML = `<svg class="schematic" viewBox="0 0 400 ${height}" aria-hidden="true">${contents}</svg>`;
  }

  // An 80-unit component with terminals at 0 and 80.
  function part(type, x, y, label, vertical = false) {
    const paths = {
      R: "M0 0H12l5 -8 9 16 9 -16 9 16 9 -16 9 16 5 -8H80",
      C: "M0 0H35M35 -13V13M45 -13V13M45 0H80",
      L: "M0 0H8a8 10 0 0 1 16 0a8 10 0 0 1 16 0a8 10 0 0 1 16 0a8 10 0 0 1 16 0H80"
    };
    return `<g transform="translate(${x} ${y}) rotate(${vertical ? 90 : 0})">${line(paths[type], blue)}</g>` +
      (vertical ? text(x + 20, y + 45, label, blue, "start") : text(x + 40, y - 19, label, blue));
  }
  const node = (x, y) => `<circle cx="${x}" cy="${y}" r="4" fill="${gold}"/>`;
  const ground = x => line(`M${x} 120v10m-12 0h24m-20 5h16m-12 5h8`);

  function loop(mix, sample) {
    diagram(146, line("M8 53H68M102 53H148l-8 -5m8 5l-8 5M250 53H390l-8 -5m8 5l-8 5") +
      line("M322 53V118H248M150 118H85V71l-5 8m5 -8l5 8", gold) +
      line("M150 31H250V75H150ZM150 98H248V138H150Z", blue) +
      '<circle cx="85" cy="53" r="17" fill="none" stroke="#cfd8dc" stroke-width="2"/>' +
      text(85, 59, "Σ") + text(46, 43, "+") + text(70, 90, "−", gold) +
      text(200, 58, "Gain A", blue) + text(199, 123, "Return β", gold) +
      node(322, 53) + text(7, 20, mix, green, "start") + text(392, 20, sample, green, "end"));
  }

  // Each curve supplies a value at a fractional horizontal position.
  function plot(axis, labels, lo, hi, curves) {
    const w = Math.min(740, Math.max(340, chart.clientWidth));
    const left = 57, right = w - 32, top = 28, bottom = 201;
    const X = t => left + (right - left) * t;
    const Y = v => bottom - (v - lo) / (hi - lo) * (bottom - top);
    let svg = text(left, 17, axis, "#acb7ca", "start");
    for (const value of [hi, (hi + lo) / 2, lo]) {
      svg += line(`M${left} ${Y(value)}H${right}`, "#43506b", 1) +
        text(left - 7, Y(value) + 5, +value.toPrecision(3), "#acb7ca", "end");
    }
    labels.forEach((label, i) => {
      const x = X(i / (labels.length - 1));
      svg += line(`M${x} ${top}V${bottom}`, "#34405a", 1) + text(x, bottom + 21, label);
    });
    for (const [color, fn] of curves) {
      const points = [];
      for (let i = 0; i <= 1200; i++) points.push(fixed(X(i / 1200)) + " " + fixed(Y(fn(i / 1200))));
      const curve = line("M" + points.join("L"), color, 2.4);
      svg += color === gold ? curve.replace("<path", '<path stroke-dasharray="7 4"') : curve;
    }
    svg += '<g class="probe"><path d="M0 28V201" stroke="white" stroke-dasharray="4 4" opacity=".65"/>' +
      curves.map(([color]) => `<circle r="4" fill="${color}" stroke="#141b2b"/>`).join("") + "</g>";
    chart.innerHTML = `<svg viewBox="0 0 ${w} 232" aria-hidden="true">${svg}</svg>`;
    const probe = chart.querySelector(".probe");
    const dots = probe.querySelectorAll("circle");
    move = t => {
      probe.setAttribute("transform", "translate(" + X(t) + " 0)");
      dots.forEach((dot, i) => dot.setAttribute("cy", Y(curves[i][1](t))));
    };
    move(sweep);
  }

  function feedback(A, beta) {
    const D = 1 + A * beta, gain = A / D;
    const out = t => gain * (1 - Math.exp(-5 * t));
    loop("Source voltage", "Output voltage");
    plot("Voltage (mV) vs time (τ closed)", [0, 1, 2, 3, 4, 5], 0, gain,
      [[blue, out], [gold, t => beta * out(t)]]);
    results({"Loop gain Aβ": fixed(A * beta), "Gain (V/V)": fixed(gain),
      "Return (mV)": fixed(beta * gain, 3), "Error (mV)": fixed(1 / D, 3)});
  }

  function bandwidth(A, beta) {
    const D = 1 + A * beta;
    const response = d => t => 20 * Math.log10(A / Math.hypot(d, 10 ** (t * 6 - 3)));
    plot("Gain (dB) vs frequency (Hz)", ["1", "10", "100", "1k", "10k", "100k", "1M"],
      -40, 60, [[gold, response(1)], [blue, response(D)]]);
    results({"Gain (V/V)": fixed(A / D), "Cutoff": hz(1000 * D),
      "Sensitivity": fixed(1 / D, 3), "Gain × bandwidth": hz(1000 * A)});
  }

  function topology(input, output, T) {
    const D = 1 + T, series = input === 0, voltage = output === 0;
    loop(series ? "Subtract voltages" : "Sum currents", voltage ? "Sense voltage" : "Sense current");
    results({"Input–output": (series ? "Series" : "Shunt") + "–" + (voltage ? "shunt" : "series"),
      "Forward gain": series ? (voltage ? "V/V" : "A/V") : (voltage ? "V/A" : "A/A"),
      "Input (kΩ)": fixed(10 * (series ? D : 1 / D)),
      "Output (Ω)": fixed(100 * (voltage ? 1 / D : D))});
  }

  function startup(gain, seed) {
    // Each sample is the peak of one cycle. Smooth gain compression at 1 V.
    const peaks = [seed / 1000];
    for (let i = 1; i <= 50; i++) {
      const a = peaks[i - 1];
      peaks.push(gain * a / Math.hypot(1, a));
    }
    const envelope = t => {
      const x = 50 * t, k = Math.min(49, Math.floor(x));
      return peaks[k] + (x - k) * (peaks[k + 1] - peaks[k]);
    };
    plot("Output (V) vs cycles", [0, 10, 20, 30, 40, 50], -1, 1,
      [[blue, t => envelope(t) * Math.sin(tau * 50 * t)], [gold, envelope]]);
    results({"First peak": seed + " mV", "After 50 cycles": fixed(peaks[50] * 1000, 2) + " mV",
      "Limiting peak": fixed(seed ? 1000 * Math.sqrt(Math.max(0, gain ** 2 - 1)) : 0, 1) + " mV",
      "Initial trend": seed === 0 ? "No seed" : gain > Math.hypot(1, peaks[0]) ? "Grows" : "Decays"});
  }

  function network(R, C, percent) {
    const wien = box.id === "wien";
    const x = percent / 100 / (wien ? 1 : Math.sqrt(6));
    const f0 = 1e6 / (tau * R * C * (wien ? 1 : Math.sqrt(6)));
    // Evaluate the inverse network transfer at sRC = jx.
    const re = wien ? 3 : 1 - 5 / (x * x);
    const im = wien ? x - 1 / x : 1 / x ** 3 - 6 / x;
    const magnitude = 1 / Math.hypot(re, im);
    const phase = percent === 100 ? (wien ? 0 : Math.PI) : -Math.atan2(im, re);
    const a = wien ? 3 : -29;
    const peak = Math.max(1, Math.abs(a * magnitude));
    const taps = [25, 145, 265].map((x, i) =>
      part("C", x, 40, "C") + part("R", x + 80, 40, "R", true) +
      node(x + 80, 40) + ground(x + 80) + text(x + 80, 30, "abc"[i], gold)).join("");
    diagram(150, text(4, 30, "Drive", gold, "start") + text(396, wien ? 30 : 15, "Return", gold, "end") +
      (wien ? line("M5 40H50M210 40H390M245 120H320") +
        part("R", 50, 40, "R") + part("C", 130, 40, "C") +
        part("R", 245, 40, "R", true) + part("C", 320, 40, "C", true) +
        node(245, 40) + node(320, 40) + ground(280)
      : line("M5 40H25M105 40H145M225 40H265M345 40H390") +
        taps));
    plot("Voltage (V) vs input cycles", [0, 0.5, 1, 1.5, 2], -peak, peak,
      [[blue, t => Math.sin(2 * tau * t)], [gold, t => a * magnitude * Math.sin(2 * tau * t + phase)]]);
    results({"Design frequency": hz(f0), "Drive frequency": hz(f0 * percent / 100),
      "Network |β|": fixed(magnitude, 4), "Network phase": fixed(phase * 360 / tau, 1) + "°",
      "Loop |Aβ|": fixed(Math.abs(a * magnitude), 3)});
  }

  function tank(type, first, second, single) {
    const hartley = type === 0;
    // L in µH and C in pF. Ignore magnetic coupling and loading.
    const L = hartley ? first + second : single;
    const C = hartley ? single : first * second / (first + second);
    const f = 1e9 / (tau * Math.sqrt(L * C));
    const split = hartley ? "L" : "C";
    diagram(207, line("M106 22H270V62M106 182H270V142M106 102H170") +
      part(split, 106, 22, split + "₁", true) + part(split, 106, 102, split + "₂", true) +
      part(hartley ? "C" : "L", 270, 62, hartley ? "C" : "L", true) +
      node(106, 102) + text(178, 107, "Tap", gold, "start"));
    plot("Stored energy (%) vs cycles", [0, 0.25, 0.5, 0.75, 1], 0, 100,
      [[blue, t => 100 * Math.cos(tau * t) ** 2], [gold, t => 100 * Math.sin(tau * t) ** 2]]);
    results({"Effective L": fixed(L) + " µH", "Effective C": fixed(C) + " pF",
      "Resonance": hz(f), "Period": fixed(1e9 / f, 1) + " ns"});
  }

  function crystal(load) {
    const fs = 1e7, Cm = 0.01, C0 = 3; // capacitances in pF
    const frequency = c => fs * Math.sqrt(1 + Cm / (C0 + c));
    const shift = c => 1e6 * (frequency(c) / fs - 1);
    diagram(170, line("M15 85H52V45H80M320 45H348V85H385M52 85V135H160M240 135H348V85") +
      node(52, 85) + node(348, 85) + part("R", 80, 45, "Rm") +
      part("L", 160, 45, "Lm") + part("C", 240, 45, "Cm") + part("C", 160, 135, "C₀"));
    plot("Offset (ppm) vs load (pF)", [5, 10, 15, 20, 25, 30], 0, 700,
      [[blue, t => shift(5 + 25 * t)]]);
    move((load - 5) / 25);
    results({"Series": "10 MHz", "Unloaded parallel": hz(frequency(0)),
      "Loaded": fixed(frequency(load), 1) + " Hz", "Above series": fixed(shift(load), 1) + " ppm"});
  }

  const models = {feedback, bandwidth, topology, startup, wien: network, ladder: network, tank, crystal};
  function update() {
    if (box.id === "tank") {
      const hartley = controls[0].value === "0";
      const names = hartley ? ["L₁", "L₂", "C"] : ["C₁", "C₂", "L"];
      controls.slice(1).forEach((control, i) => {
        control.labels[0].querySelector("span").textContent = names[i];
        control.dataset.unit = names[i].startsWith("L") ? "µH" : "pF";
      });
    }
    for (const input of controls) {
      if (input.type === "range") {
        input.labels[0].querySelector("output").textContent = input.value + " " + (input.dataset.unit || "");
      }
    }
    models[box.id](...controls.map(input => +input.value));
  }
  function animate(time) {
    if (animate.previous) sweep = (sweep + Math.min(100, time - animate.previous) / 7000) % 1;
    animate.previous = time;
    move(sweep);
    raf = requestAnimationFrame(animate);
  }
  function playback() {
    cancelAnimationFrame(raf);
    animate.previous = 0;
    play.textContent = playing ? "Pause" : "Play";
    if (playing && !document.hidden) raf = requestAnimationFrame(animate);
  }
  box.addEventListener("input", update);
  box.querySelector("[data-reset]").addEventListener("click", () => {
    for (const control of controls) {
      if (control.type === "range") control.value = control.defaultValue;
      else control.selectedIndex = 0;
    }
    sweep = 0;
    update();
  });
  update();
  if (play) {
    play.addEventListener("click", () => { playing = !playing; playback(); });
    document.addEventListener("visibilitychange", playback);
    playback();
  }
  window.addEventListener("resize", update);

  const links = [...document.querySelectorAll(".toc a")];
  function highlight() {
    const current = links.filter(link => document.querySelector(link.hash).getBoundingClientRect().top < 115).pop() || links[0];
    if (current.hasAttribute("aria-current")) return;
    links.forEach(link => link.removeAttribute("aria-current"));
    current.setAttribute("aria-current", "location");
    current.parentElement.parentElement.scrollLeft = Math.max(0, current.offsetLeft - 64);
  }
  window.addEventListener("scroll", highlight, {passive: true});
  highlight();
})();
