/* F04 · The bring-up doctor: a board misbehaves; choose what to check first. */
(function () {
  "use strict";
  var el = UI.el;
  var C = [
    { s: "You program the board. Nothing happens: no LED, and the DONE (iCE40: CDONE) light stays off.",
      o: ["Rewrite the RTL of the LED blinker", "Check that the bitstream is for this exact device and package, and that the programmer reported success", "Measure the clock with the oscilloscope"], a: 1,
      w: "DONE low means the chip never left configuration, so nothing in your design ran: not the clock, not the LED. Read the programmer's output, check the part and package given to the tools (up5k / sg48), the mode pins, and the supply rails. The clock cannot be the problem yet." },
    { s: "The green LED of blink.sv flashes three times a second instead of once.",
      o: ["Measure tp with the oscilloscope", "Lower the counter by hand until it looks right", "Rebuild with another seed"], a: 0,
      w: "Measure before you change anything. 3 kHz on tp means the clock is 36 MHz, not 12: another oscillator than you thought, or a PLL setting. Adjusting the counter by eye would hide a wrong assumption that the UART would then break." },
    { s: "The UART prints garbage: Ã¿þ... The LED blinks at the right rate.",
      o: ["Measure one bit of tx with the oscilloscope or the logic analyzer", "Swap the FPGA", "Add a FIFO in front of the UART"], a: 0,
      w: "Garbage that still arrives line by line is nearly always the baud rate (or a wrong port, or 7 bits instead of 8). One bit should be 8.68 µs at 115200. Measure it; compare with the terminal's setting." },
    { s: "It works when you load it over JTAG, but after a power cycle the board is dead.",
      o: ["The design has a timing problem", "The bitstream is in SRAM only: write it to the flash, and check the mode pins and the flash settings", "The oscillator is too slow at power-up"], a: 1,
      w: "Loading over JTAG writes the configuration memory, which forgets at power-off. At power-up the FPGA reads its flash, in the mode its pins select. Write the flash (openFPGALoader -f, or make prog), and check that the flash's interface (x1 or x4, its clock) matches the bitstream's settings." },
    { s: "OpenOCD: 'JTAG scan chain interrogation failed: all ones'.",
      o: ["Check TDO wiring, the common ground and the adapter's I/O voltage", "Increase the adapter speed", "Change the IDCODE in the RTL"], a: 0,
      w: "All ones means TDO is never driven low: nothing answers. That is a wire (TDO, or no ground), a power or voltage problem (VREF), or the wrong pins. Lower the speed, not higher, while you look." },
    { s: "One press of the button makes the count jump by 3 or 4. In simulation it went up by one.",
      o: ["The UART drops characters", "Capture the button pin and the count with the logic analyzer", "The testbench is wrong"], a: 1,
      w: "Look before you guess. The capture shows the pin bouncing several times in a few microseconds, and the count following every bounce. The simulation had a clean button. This is the lab: synchronise and debounce." },
    { s: "The logic analyzer is armed but never triggers. The design is clearly running.",
      o: ["Make the buffer deeper", "Trigger on 'mask 0' (at once) and look at the live values of the trigger probe", "Reprogram the FPGA"], a: 1,
      w: "First check that the analyzer sees what you think: read the probes as they are. Perhaps the signal is inverted (active low), was renamed or removed by synthesis, the analyzer's clock is not the design's clock, or the event happened while the history was still filling." },
    { s: "Since you added the ILA, the bug has gone. Without it, it comes back.",
      o: ["Ship it with the ILA inside", "Suspect timing: compare the timing reports of the two builds, and check the constraints", "Remove the ILA's probes one by one"], a: 1,
      w: "An embedded analyzer changes placement and routing, so it can hide a timing problem or an unconstrained path (F03). The bug is real, and the debug core moved it. Read check_timing / report_timing_summary of both builds. Uninitialised registers and CDC without synchronisers behave the same way." },
    { s: "After reset, the transmitter of a new board sends one random byte, then works.",
      o: ["Look at the reset release: are all its flip-flops released on the same clock edge?", "Send a dummy byte first", "Increase the baud rate"], a: 0,
      w: "An asynchronous reset released at a random moment lets some flip-flops start one clock before others (D04). Release reset in step with the clock (two flip-flops), hold it until the PLL is locked, and the first byte is clean." }
  ];
  function init(root) {
    var i = 0, score = 0, tried = false, box = el("div");
    function render() {
      box.innerHTML = "";
      if (i >= C.length) {
        box.appendChild(el("div", { class: "verdict ok", html: "<b>" + score + " of " + C.length + "</b> right at the first try. The pattern: measure first, change one thing, and start with what must work before anything else can." }));
        box.appendChild(el("button", { type: "button", class: "btn", text: "Again", onclick: function () { i = score = 0; render(); } }));
        return;
      }
      var c = C[i], say = el("div"); tried = false;
      box.appendChild(el("p", { class: "simnote", text: "Board " + (i + 1) + " of " + C.length + "." }));
      box.appendChild(el("div", { class: "panel dr-case", text: c.s }));
      var row = el("div", { class: "dr-opts" });
      c.o.forEach(function (t, k) {
        row.appendChild(el("button", { type: "button", class: "btn", text: t, onclick: function () {
          var ok = k === c.a;
          if (ok && !tried) score++;
          tried = true;
          say.innerHTML = '<div class="verdict ' + (ok ? "ok" : "bad") + '">' + (ok ? "<b>Yes.</b> " + c.w : "Not first. What must be true before this check means anything?") + "</div>";
          if (ok) { row.querySelectorAll("button").forEach(function (b) { b.disabled = true; }); say.appendChild(el("button", { type: "button", class: "btn primary", text: "Next board", onclick: function () { i++; render(); } })); }
        } }));
      });
      box.appendChild(row); box.appendChild(say);
    }
    root.appendChild(box); render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="bdoc"]').forEach(init); });
})();
