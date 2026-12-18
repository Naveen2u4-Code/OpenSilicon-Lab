// CRC-32/ISO-HDLC. The reflected shift register precedes the final XOR.
(function () {
  "use strict";
  const form = document.querySelector("#frame");
  const { mode, payload, corrupt, position } = form.elements;
  const get = selector => form.querySelector(selector);
  const header = [2, 0, 0, 0, 0, 2, 2, 0, 0, 0, 0, 1, 0x88, 0xb5];
  const hex = (n, width = 8) => (n >>> 0).toString(16).toUpperCase().padStart(width, "0");
  function update(crc, byte) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    return crc >>> 0;
  }

  function draw() {
    const raw = mode.value === "raw";
    const text = payload.value.replace(/\s/g, "");
    const valid = /^(?:[0-9a-f]{2}){0,1500}$/i.test(text);
    payload.setAttribute("aria-invalid", String(!valid));
    get(".error").textContent = valid ? "" : "Enter up to 1500 complete hex byte pairs, using only 0–9 and A–F.";
    get(".results").hidden = !valid;
    if (!valid) return;

    const data = (text.match(/../g) || []).map(pair => parseInt(pair, 16));
    const pad = raw ? 0 : Math.max(0, 46 - data.length);
    const body = raw ? data : [...header, ...data, ...Array(pad).fill(0)];
    const crc = ~body.reduce(update, 0xffffffff);
    const fcs = [0, 8, 16, 24].map(shift => (crc >>> shift) & 255);
    const received = [...body, ...fcs];
    const offset = raw ? 0 : header.length;
    corrupt.disabled = !data.length;
    if (corrupt.checked && data.length) received[offset] ^= 1;
    const states = [0xffffffff];
    for (const byte of received) states.push(update(states.at(-1), byte));

    get(".sizes").textContent = (raw ? "" : "14 header + ") + data.length + " data" +
      (raw ? "" : " + " + pad + " pad") + " + 4 FCS = " + received.length + " bytes";
    get(".crc").textContent = "0x" + hex(crc);
    get(".fcs").textContent = fcs.map(b => hex(b, 2)).join(" ");
    const residue = states.at(-1);
    const ok = residue === 0xdebb20e3;
    get(".verdict").className = "verdict " + (ok ? "ok" : "bad");
    get(".verdict").textContent = (ok ? "PASS" : "FAIL") + " · Receiver register 0x" + hex(residue) +
      (ok ? " matches the residue." : " differs from 0xDEBB20E3. The transmitted FCS stayed fixed.");

    position.max = received.length - 1;
    const i = +position.value;
    const field = i < offset ? (i < 6 ? "Destination" : i < 12 ? "Source" : "EtherType")
      : i < offset + data.length ? "Data" : i < body.length ? "Pad" : "FCS";
    get("output").textContent = i + " · " + field + " · 0x" + hex(received[i], 2);
    get(".transition").textContent = "0x" + hex(states[i]) + " → 0x" + hex(states[i + 1]);
  }
  form.addEventListener("input", draw);
  mode.addEventListener("change", () => {
    position.value = mode.value === "raw" ? 0 : 14;
    draw();
  });
  form.addEventListener("submit", e => e.preventDefault());
  form.addEventListener("reset", () => {
    // Restore the range before the browser applies its default value.
    position.max = 63;
    setTimeout(draw, 0);
  });
  draw();
})();
