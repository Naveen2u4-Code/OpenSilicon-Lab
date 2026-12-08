/* F03 · The timing doctor: read a short path report, choose the treatment. */
(function () {
  "use strict";
  var el = UI.el;
  var FIX = { pipe: "Pipeline it", fan: "Duplicate the register", place: "Floorplan", mc: "Multicycle constraint", cdc: "CDC constraint", hold: "Other clock edge", ram: "Use the output register", con: "Mend the constraint" };
  var C = [
    { r: "from  x[4]  (clk48)      to  acc[18]  (clk48)\nrequirement 20.83   slack -14.00   8 logic levels\nlogic 14.2 ns, routing 20.7 ns", q: "A new x may come on every clock.", a: "pipe", o: ["pipe", "mc", "place"],
      w: "Eight levels of logic: the path does too much in one clock. Even with no routing at all there would be 14 ns of logic. A multicycle constraint would be false, because x may change on every clock." },
    { r: "from  u_cdc.cap[3]  (adc_clk)      to  x[3]  (clk48)\nrequirement 4.05   slack -6.36   0 logic levels", q: "adc_clk comes from the ADC, clk48 from the PLL. A synchronised toggle says when cap may be read.", a: "cdc", o: ["pipe", "cdc", "place"],
      w: "Two clocks from two oscillators: the 4.05 ns is a meaningless near-coincidence of their edges. The circuit is a proper crossing, so give it set_max_delay -datapath_only." },
    { r: "from  en_reg  (clk)      to  bank_reg[211]/CE  (clk)\nrequirement 8.00   slack -1.10   1 logic level\nlogic 0.9 ns, routing 7.9 ns   fan-out of en_reg: 1640", q: "en_reg enables 1640 registers all over the chip.", a: "fan", o: ["pipe", "fan", "con"],
      w: "One level of logic, and nearly all routing: one register must reach every corner of the chip. Make several copies of it, each for the loads near it (MAX_FANOUT, or by hand with KEEP)." },
    { r: "from  dsp_a/sum_reg[7]  (clk)      to  dsp_b/in_reg[7]  (clk)\nrequirement 5.00   slack -0.60   0 logic levels\nlogic 0.4 ns, routing 5.1 ns   placed X3Y10 -> X52Y118", q: "There are no gates on the path. Block dsp_a has only one neighbour, dsp_b.", a: "place", o: ["pipe", "place", "mc"],
      w: "No logic, and the two ends are at opposite corners of the chip. Keep the blocks together with a floorplan (a Pblock). If they must be far apart, a register in the middle of the wire would do too, at the cost of a clock." },
    { r: "from  port adc_d[3]  (adc_clk)      to  u_cdc.cap[3]  (adc_clk)\nHOLD slack -0.50\ndata arrives 5.26   clock arrives 5.76", q: "The ADC changes its data 2 to 8 ns after its clock rises. The period is 100 ns.", a: "hold", o: ["pipe", "hold", "cdc"],
      w: "The clock takes longer to reach the register than the data. Near the rising edge the data is changing; 50 ns later it has long been stable. Capture on the falling edge. A slower clock would not help." },
    { r: "from  coef_reg[2]  (clk)      to  y_reg[30]  (clk)\nrequirement 10.00   slack -9.20   11 logic levels\nlogic 11.1 ns, routing 8.1 ns", q: "coef is written once, at start-up. y has an enable that comes 100 clocks after that.", a: "mc", o: ["pipe", "mc", "place"],
      w: "The hardware already waits long enough, and the analyser cannot know that. Declare a multicycle path (with its -hold), and leave the RTL alone. A pipeline would work, but costs registers for nothing." },
    { r: "from  ram_reg/CLK  (clk)      to  z_reg[15]  (clk)\nrequirement 6.67   slack -0.80   3 logic levels\nRAMB36 clock-to-out 2.45 ns, LUTs 0.4 ns, routing 4.4 ns", q: "The block RAM is read without its output register.", a: "ram", o: ["ram", "place", "con"],
      w: "A block RAM is slow to give its data: 2.45 ns of 6.67. Its built-in output register cuts that to under 1 ns (for one clock of latency). The same goes for DSP blocks." },
    { r: "from  a_reg  (sysclk)      to  b_reg  (sysclk)\nrequirement 2.00   slack -3.10   2 logic levels", q: "The board's oscillator is 50 MHz. Every path in the design fails.", a: "con", o: ["pipe", "fan", "con"],
      w: "If everything fails, suspect the constraint. 50 MHz is 20 ns; someone wrote create_clock -period 2. Always compare the requirement with what you know about the board first." }
  ];
  function init(root) {
    var i = 0, score = 0, tried = false, box = el("div");
    function render() {
      box.innerHTML = "";
      if (i >= C.length) {
        box.appendChild(el("div", { class: "verdict ok", html: "<b>" + score + " of " + C.length + "</b> right at the first try." }));
        box.appendChild(el("button", { type: "button", class: "btn", text: "Again", onclick: function () { i = score = 0; render(); } }));
        return;
      }
      var c = C[i], say = el("div"); tried = false;
      box.appendChild(el("p", { class: "simnote", text: "Patient " + (i + 1) + " of " + C.length + ". " + c.q }));
      box.appendChild(el("pre", { class: "mini", text: c.r }));
      var row = el("div", { class: "simbar" });
      c.o.forEach(function (o) {
        row.appendChild(el("button", { type: "button", class: "btn", text: FIX[o], onclick: function () {
          var ok = o === c.a;
          if (ok && !tried) score++;
          tried = true;
          say.innerHTML = '<div class="verdict ' + (ok ? "ok" : "bad") + '">' + (ok ? "<b>Right.</b> " + c.w : "Not the best treatment. Look again at the levels, the routing, and the clocks.") + "</div>";
          if (ok) { row.querySelectorAll("button").forEach(function (b) { b.disabled = true; }); say.appendChild(el("button", { type: "button", class: "btn primary", text: "Next patient", onclick: function () { i++; render(); } })); }
        } }));
      });
      box.appendChild(row); box.appendChild(say);
    }
    root.appendChild(box); render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="doctor"]').forEach(init); });
})();
