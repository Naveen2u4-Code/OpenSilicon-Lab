/* RF · inside a smartphone's RF front end.
   A generic block diagram, not any particular phone. Pick a signal path to highlight the blocks
   it passes through; click any block for what it does, typical numbers, and where the course
   covers it. Numbers are typical orders of magnitude for current phones. */
(function () {
  "use strict";
  var el = UI.el;
  var B = {
    ANT_M: [20, 95, 100, 50, "Main antenna", "Cellular antenna, usually part of the metal frame. Covers roughly 600 MHz to 6 GHz in several feeds. A hand on the phone detunes it by several dB, which is what the tuner corrects.", "R2, R3"],
    TUNER: [145, 95, 100, 50, "Antenna tuner", "Switched capacitors and inductors that re-match the antenna for each band and for hand or head loading. Recovers a few dB that would otherwise be lost to mismatch.", "R3 (matching)"],
    ASM: [270, 95, 105, 50, "Antenna switch", "Connects the antenna to the right band path: an SOI-CMOS switch with many throws. It must be extremely linear, because it sees the full transmit power: harmonics and intermodulation from it would land in other receivers.", "R4, two-tone test in R2"],
    DUP: [400, 75, 125, 40, "Band 1 duplexer", "FDD bands transmit and receive at the same time on two frequencies (band 1: 1920–1980 MHz up, 2110–2170 MHz down). The duplexer is two acoustic (SAW/BAW) filters sharing one port: about 2 dB insertion loss, and 50 dB or more isolation so the transmitter does not deafen the receiver.", "R4 (filters)"],
    FILT: [400, 135, 125, 40, "n78 band filter", "5G band n78 (3.3–3.8 GHz) is TDD: transmit and receive take turns on the same frequency, so a single band filter (BAW) and a T/R switch replace the duplexer.", "R4"],
    ET: [550, 2, 125, 28, "Envelope tracker", "A fast DC-DC converter that makes the PA's supply follow the signal envelope, so the PA does not burn power at a fixed high supply during the low parts of the waveform. Saves battery for signals with high peak-to-average ratio.", "A12 (DC-DC), R4"],
    PA: [550, 36, 125, 34, "Power amplifier", "Delivers about +27 dBm so that +23 dBm (the usual power class) reaches the antenna after the duplexer and switch losses. Often GaAs HBT. It must stay linear enough to keep adjacent-channel leakage (ACLR) and EVM within the standard.", "R4, R5"],
    PAL: [550, 135, 125, 40, "n78 PA + LNA module", "For TDD bands, the PA, the LNA and the T/R switch sit in one module. The LNA has a noise figure around 1 dB; because it comes first, it sets most of the receiver's noise figure (Friis).", "R4, R5 cascade"],
    DRX: [270, 215, 255, 45, "Diversity receive module", "A second receive chain from a second antenna: switch, filters and LNAs. Two (or four, for 5G MIMO) antennas receiving the same signal fade differently, so combining them gains several dB and doubles or quadruples the data rate with MIMO.", "R5"],
    ANT_D: [20, 215, 100, 45, "Diversity / MIMO antenna", "At the other end of the phone, so it fades independently of the main antenna.", "R2"],
    XCVR: [700, 55, 130, 205, "Cellular transceiver", "One RFIC with the receive LNAs for FDD bands, quadrature mixers, the PLLs and VCOs that make the local oscillators, analog filters, and the ADCs and DACs. Zero-IF architecture: the signal goes straight to baseband I/Q.", "A16 (PLLs), A14 (ADCs), R5"],
    MODEM: [860, 55, 120, 205, "Modem (baseband)", "Digital signal processing: OFDM, channel coding, MIMO decoding, and the control of every RF block (gain, band, tuner, power). Usually part of the main SoC.", "R5, digital track"],
    ANT_W: [20, 300, 100, 45, "Wi-Fi / Bluetooth antenna", "Separate antennas for 2.4, 5 and 6 GHz, shared between Wi-Fi and Bluetooth, which coordinate so they do not transmit over each other.", "R2"],
    DIPL: [270, 300, 105, 45, "Diplexer", "A pair of filters that splits 2.4 GHz from 5/6 GHz on one antenna feed.", "R4"],
    WFEM: [550, 300, 125, 45, "Wi-Fi front-end module", "PA (about +20 dBm), LNA and T/R switch for Wi-Fi. Wi-Fi 6/7 use dense modulation (1024/4096-QAM) that needs a very linear PA and a clean LO.", "R4, R8 (EVM)"],
    WCHIP: [700, 300, 280, 110, "Wi-Fi / Bluetooth / GNSS combo chip", "Radios, PLLs, ADCs and digital baseband for Wi-Fi and Bluetooth, often with the GNSS receiver too, in one CMOS chip.", "R5, A16"],
    ANT_G: [20, 375, 100, 40, "GNSS antenna", "Receives satellite signals around 1575 MHz (GPS L1) and 1176 MHz (L5).", "R2"],
    GSAW: [400, 375, 125, 40, "GNSS SAW filter", "Rejects the phone's own cellular and Wi-Fi transmissions: the phone transmits at up to +23 dBm, some 150 dB above the satellite signal, a few centimetres away.", "R4"],
    GLNA: [550, 375, 125, 40, "GNSS LNA", "Noise figure below 1 dB. A GNSS signal arrives at about −130 dBm, below the thermal noise in its bandwidth; it is recovered only by correlating with the known spreading code (processing gain).", "R5 (sensitivity)"]
  };
  var PATHS = {
    b1rx: { name: "LTE band 1, receive", chains: [["ANT_M", "TUNER", "ASM", "DUP", "XCVR", "MODEM"], ["ANT_D", "DRX", "XCVR"]],
      text: "The downlink at 2110–2170 MHz: antenna, tuner, switch, the receive half of the duplexer, then the LNA, mixer and ADC inside the transceiver. The diversity chain receives the same signal through the second antenna. Losses before the LNA (about 3–4 dB for tuner, switch and duplexer) add directly to the noise figure." },
    b1tx: { name: "LTE band 1, transmit", chains: [["MODEM", "XCVR", "PA", "DUP", "ASM", "TUNER", "ANT_M"], ["ET", "PA"]],
      text: "The uplink at 1920–1980 MHz: DAC and upconverter in the transceiver, the PA with its envelope-tracking supply, the transmit half of the duplexer, switch and tuner. Every dB lost after the PA costs PA power and battery." },
    n78: { name: "5G n78 (TDD)", chains: [["ANT_M", "TUNER", "ASM", "FILT", "PAL", "XCVR", "MODEM"]], both: true,
      text: "Transmit and receive take turns on 3.3–3.8 GHz. One band filter and the T/R switch inside the PA+LNA module replace the duplexer. A real phone adds two or more receive chains for 4×4 MIMO." },
    wifi: { name: "Wi-Fi 5 GHz", chains: [["ANT_W", "DIPL", "WFEM", "WCHIP"]], both: true,
      text: "The diplexer sends 5 GHz to the Wi-Fi front-end module, whose PA, LNA and switch connect to the combo chip. Bluetooth shares the 2.4 GHz side of the same antenna." },
    gnss: { name: "GNSS L1", chains: [["ANT_G", "GSAW", "GLNA", "WCHIP"]],
      text: "The weakest signal in the phone: about −130 dBm. The SAW filter comes before the LNA here, to keep the phone's own transmitters from overloading it, at the cost of a little noise figure." }
  };
  var NS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

  function init(root) {
    var cur = "b1rx", picked = "XCVR";
    var box = el("div", { style: "overflow-x:auto" });
    var info = el("div", { class: "panel", style: "margin-top:0.8rem" });
    var ptext = el("p", { class: "simnote" });

    function render() {
      box.innerHTML = "";
      var s = svg("svg", { viewBox: "0 0 1000 430", width: "100%", style: "min-width:760px;font-family:var(--sans)" }, box);
      var defs = svg("defs", {}, s), mk = svg("marker", { id: "fe-arr", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
      svg("path", { d: "M0,0 L10,5 L0,10 z", fill: "var(--accent)" }, mk);
      var path = PATHS[cur], on = {};
      path.chains.forEach(function (ch) { ch.forEach(function (k) { on[k] = 1; }); });
      // edges first, so blocks sit on top
      path.chains.forEach(function (ch) {
        for (var i = 0; i + 1 < ch.length; i++) {
          var a = B[ch[i]], b = B[ch[i + 1]];
          var ax = a[0] + a[2] / 2, ay = a[1] + a[3] / 2, bx = b[0] + b[2] / 2, by = b[1] + b[3] / 2;
          // leave and enter at the box edges
          var x1 = bx > ax ? a[0] + a[2] : bx < ax ? a[0] : ax, x2 = bx > ax ? b[0] : bx < ax ? b[0] + b[2] : bx;
          var y1 = bx === ax ? (by > ay ? a[1] + a[3] : a[1]) : Math.min(Math.max(by, a[1] + 6), a[1] + a[3] - 6);
          var y2 = bx === ax ? (by > ay ? b[1] : b[1] + b[3]) : Math.min(Math.max(ay, b[1] + 6), b[1] + b[3] - 6);
          var attrs = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: "var(--accent)", "stroke-width": 3, "marker-end": "url(#fe-arr)" };
          if (path.both) attrs["marker-start"] = "url(#fe-arr)";
          svg("line", attrs, s);
        }
      });
      Object.keys(B).forEach(function (k) {
        var b = B[k], g = svg("g", { style: "cursor:pointer" }, s);
        svg("rect", { x: b[0], y: b[1], width: b[2], height: b[3], rx: 8,
          fill: on[k] ? "var(--soft)" : "var(--panel)", stroke: k === picked ? "var(--ink)" : on[k] ? "var(--accent)" : "var(--line)", "stroke-width": k === picked ? 2.5 : on[k] ? 2 : 1 }, g);
        var words = b[4].split(" "), lines = [""];
        words.forEach(function (w) { if ((lines[lines.length - 1] + " " + w).length > b[2] / 7.2) lines.push(w); else lines[lines.length - 1] = (lines[lines.length - 1] + " " + w).trim(); });
        lines.forEach(function (ln, i) {
          var t = svg("text", { x: b[0] + b[2] / 2, y: b[1] + b[3] / 2 + (i - (lines.length - 1) / 2) * 14 + 4, "text-anchor": "middle", "font-size": 12,
            fill: on[k] ? "var(--ink)" : "var(--ink-2)", "font-weight": on[k] ? 650 : 400 }, g);
          t.textContent = ln;
        });
        g.addEventListener("click", function () { picked = k; render(); });
      });
      var p = B[picked];
      info.innerHTML = "<h4 style='margin-top:0'>" + p[4] + "</h4><p>" + p[5] + "</p><p class='muted'><b>In this course:</b> " + p[6] + "</p>";
      ptext.innerHTML = "<b>" + path.name + ".</b> " + path.text;
    }
    root.appendChild(el("div", { class: "simbar" }, [UI.seg(Object.keys(PATHS).map(function (k) { return [k, PATHS[k].name]; }), cur, function (k) { cur = k; render(); })]));
    root.appendChild(box); root.appendChild(ptext); root.appendChild(info);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="rf-frontend"]').forEach(init);
  });
})();
