/* D06 · Memory explorer.
   Tab 1, the 6T SRAM cell: step through a read and a write. Bitlines are precharged
   high; a read lets the cell pull one bitline down a little and a sense amplifier
   decides; a write overpowers the cell from strong bitline drivers.
   Tab 2, array organisation: words x bits folded into rows x columns with a column
   multiplexer, so the array is close to square. Pick an address to see which
   wordline and which columns it uses. */
(function () {
  "use strict";
  var el = UI.el;

  // ------------------------------------------------------------ 6T cell
  var READ = [
    { t: "Idle", wl: 0, bl: 1.8, blb: 1.8, sa: "", txt: "The wordline is low, so both access transistors are off. The two cross-coupled inverters hold Q and QB against each other: this is a latch made of 4 transistors, plus 2 to reach it." },
    { t: "1. Precharge", wl: 0, bl: 1.8, blb: 1.8, sa: "", txt: "Both bitlines are charged to V<sub>DD</sub> and then left floating. They are long wires shared by every cell in the column, so they have a large capacitance." },
    { t: "2. Wordline on", wl: 1, bl: "dip", blb: 1.8, sa: "", txt: "The wordline goes high. The side of the cell that stores 0 starts to discharge its bitline through the access transistor and the pull-down. The cell is tiny and the bitline is big, so the voltage falls slowly." },
    { t: "3. Sense", wl: 1, bl: "sense", blb: 1.8, sa: "fire", txt: "After a difference of about 100 mV, the sense amplifier is enabled and amplifies it to a full 0 or 1. Waiting for the full swing would be many times slower. The pull-down must be stronger than the access transistor (cell ratio), or the read flips the cell (read disturb)." },
    { t: "4. Wordline off", wl: 0, bl: "sense", blb: 1.8, sa: "done", txt: "The wordline drops, the cell is isolated again with its value intact, and the bitlines are precharged for the next access. The read was non-destructive." }
  ];
  var WRITE = [
    { t: "Idle", wl: 0, bl: 1.8, blb: 1.8, txt: "The cell holds its value. We will write the opposite value." },
    { t: "1. Drive bitlines", wl: 0, bl: "w", blb: "wb", txt: "Strong write drivers force one bitline to 0 and the other to V<sub>DD</sub> (BL = new value, BLB = its complement)." },
    { t: "2. Wordline on", wl: 1, bl: "w", blb: "wb", flip: true, txt: "The access transistor on the 0 side pulls its storage node down, fighting the pull-up of the cell. The access transistor must be stronger than the pull-up (pull-up ratio), or the cell cannot be written. Once the node falls past the switching point, the inverters flip the cell on their own." },
    { t: "3. Wordline off", wl: 0, bl: 1.8, blb: 1.8, flip: true, txt: "The wordline drops and the cell holds the new value. Write done. Reads and writes need opposite sizing, so the 6T cell's transistor sizes are a careful compromise." }
  ];

  function cellSvg(st, q, rw) {
    var col = function (v) { return v ? "var(--ok)" : "var(--ink-3)"; };
    var blv, blbv;
    if (rw === "read") { blv = typeof st.bl === "number" ? st.bl : (q ? 1.8 : (st.bl === "dip" ? 1.6 : 0)); blbv = typeof st.bl === "number" ? st.blb : (q ? (st.bl === "dip" ? 1.6 : 0) : 1.8); }
    else { blv = st.bl === "w" ? (q ? 1.8 : 0) : 1.8; blbv = st.blb === "wb" ? (q ? 0 : 1.8) : 1.8; }
    var h = "<svg viewBox='0 0 420 220' class='cell6t' role='img' aria-label='6T SRAM cell'>";
    h += "<line x1='40' y1='10' x2='40' y2='210' class='bitl' style='stroke-width:" + (2 + blv * 2) + "'/><text x='40' y='8' class='lbl'>BL " + blv.toFixed(1) + " V</text>";
    h += "<line x1='380' y1='10' x2='380' y2='210' class='bitl' style='stroke-width:" + (2 + blbv * 2) + "'/><text x='380' y='8' class='lbl'>BLB " + blbv.toFixed(1) + " V</text>";
    h += "<line x1='20' y1='40' x2='400' y2='40' class='wl" + (st.wl ? " on" : "") + "'/><text x='210' y='32' class='lbl'>WL = " + st.wl + "</text>";
    // access transistors
    h += "<rect x='60' y='95' width='40' height='26' rx='4' class='acc" + (st.wl ? " on" : "") + "'/><text x='80' y='112' class='lbl s'>M5</text><line x1='40' y1='108' x2='60' y2='108' class='w'/><line x1='80' y1='40' x2='80' y2='95' class='w'/>";
    h += "<rect x='320' y='95' width='40' height='26' rx='4' class='acc" + (st.wl ? " on" : "") + "'/><text x='340' y='112' class='lbl s'>M6</text><line x1='360' y1='108' x2='380' y2='108' class='w'/><line x1='340' y1='40' x2='340' y2='95' class='w'/>";
    // inverters
    h += "<line x1='100' y1='108' x2='150' y2='108' class='w'/><line x1='270' y1='108' x2='320' y2='108' class='w'/>";
    h += "<polygon points='170,70 170,110 205,90' class='inv'/><circle cx='209' cy='90' r='4' class='inv'/><line x1='150' y1='108' x2='150' y2='90' class='w'/><line x1='150' y1='90' x2='170' y2='90' class='w'/><line x1='213' y1='90' x2='270' y2='90' class='w'/><line x1='270' y1='90' x2='270' y2='108' class='w'/>";
    h += "<polygon points='250,130 250,170 215,150' class='inv'/><circle cx='211' cy='150' r='4' class='inv'/><line x1='270' y1='108' x2='270' y2='150' class='w'/><line x1='270' y1='150' x2='250' y2='150' class='w'/><line x1='207' y1='150' x2='150' y2='150' class='w'/><line x1='150' y1='150' x2='150' y2='108' class='w'/>";
    h += "<circle cx='150' cy='108' r='15' class='node' style='fill:" + col(q) + "'/><text x='150' y='113' class='nv'>" + q + "</text><text x='150' y='140' class='lbl s'>Q</text>";
    h += "<circle cx='270' cy='108' r='15' class='node' style='fill:" + col(1 - q) + "'/><text x='270' y='113' class='nv'>" + (1 - q) + "</text><text x='270' y='76' class='lbl s'>QB</text>";
    h += "<text x='210' y='200' class='lbl s'>M1–M4: two cross-coupled inverters</text>";
    return h + "</svg>";
  }

  // ------------------------------------------------------------ array organisation
  function log2(x) { return Math.round(Math.log(x) / Math.LN2); }

  function init(root) {
    var tab = "cell", rw = "read", step = 0, q = 1, wv = 0;
    var words = 1024, width = 32, mux = 4, addr = 357;
    var body = el("div");

    function cellTab() {
      var seq = rw === "read" ? READ : WRITE, st = seq[step];
      var qq = rw === "write" && st.flip ? wv : q;
      var stepsBar = seq.map(function (s, i) { return "<button type='button' class='chip" + (i === step ? " on" : "") + "' data-i='" + i + "'>" + s.t + "</button>"; }).join("");
      var out = "";
      if (rw === "read" && st.sa) out = "<div class='verdict ok'><b>Sense amplifier output: " + q + "</b> (BL " + (q ? "stayed high" : "fell") + ", BLB " + (q ? "fell" : "stayed high") + ").</div>";
      body.innerHTML = "<div class='chips'>" + stepsBar + "</div>" + cellSvg(st, qq, rw) + "<p>" + st.txt + "</p>" + out;
      body.querySelectorAll(".chips .chip").forEach(function (b) { b.addEventListener("click", function () { step = +b.dataset.i; cellTab(); }); });
    }

    function arrayTab() {
      var rows = words / mux, cols = width * mux, ra = log2(rows), ca = log2(mux);
      var r = Math.floor(addr / mux), c = addr % mux;
      // fit the array (true aspect ratio, clamped) into a 540 x 260 box of a fixed 680-wide drawing
      var aspect = cols / rows, BW = 540, BH = 260, gw, gh;
      if (aspect >= BW / BH) { gw = BW; gh = Math.max(14, BW / aspect); } else { gh = BH; gw = Math.max(14, BH * aspect); }
      var svg = "<svg viewBox='0 0 680 " + (gh + 44) + "' class='arr' role='img' aria-label='memory array'>";
      svg += "<rect x='70' y='10' width='" + gw + "' height='" + gh + "' class='arrbg'/>";
      svg += "<rect x='0' y='10' width='60' height='" + gh + "' class='dec'/><text x='30' y='" + (10 + gh / 2) + "' class='lbl s' transform='rotate(-90 30 " + (10 + gh / 2) + ")'>row decoder " + ra + " → " + rows + "</text>";
      var y = 10 + (r + 0.5) * gh / rows;
      svg += "<line x1='60' y1='" + y + "' x2='" + (70 + gw) + "' y2='" + y + "' class='wl on'/>";
      var colW = gw / cols;
      for (var b = 0; b < width; b++) {
        var x = 70 + (b * mux + c + 0.5) * colW;
        if (width <= 64) svg += "<line x1='" + x + "' y1='10' x2='" + x + "' y2='" + (10 + gh) + "' class='bitsel'/>";
      }
      svg += "<rect x='70' y='" + (gh + 14) + "' width='" + gw + "' height='16' class='dec'/><text x='" + (70 + gw + 8) + "' y='" + (gh + 26) + "' class='lbl s' style='text-anchor:start'>sense amps + " + mux + ":1 column mux (" + ca + " address bits) → " + width + " bits</text>";
      svg += "</svg>";
      var wlLen = cols, blLen = rows;
      var v;
      if (aspect > 8 || aspect < 1 / 8) v = "<div class='verdict warnv'><b>Very " + (aspect > 1 ? "wide" : "tall") + " array (" + cols + " × " + rows + ").</b> " + (aspect > 1 ? "Long wordlines are slow RC wires and burn power in every cell on them." : "Long bitlines carry a lot of capacitance and leakage from " + rows + " cells, so the read signal develops slowly.") + " Change the column mux to fold it closer to square.</div>";
      else v = "<div class='verdict ok'><b>Close to square (" + cols + " columns × " + rows + " rows).</b> Each read activates one wordline (" + wlLen + " cells) and senses " + width + " of its " + cols + " columns. Memory compilers pick this fold, and split big memories into banks, to balance wordline and bitline delay.</div>";
      var bitsTot = words * width;
      body.querySelector(".arrwrap").innerHTML = svg +
        "<div class='readout'><span>address <b>" + addr + "</b> = <b>" + addr.toString(2).padStart(log2(words), "0") + "</b></span><span>row (wordline) <b>" + r + "</b> from the top " + ra + " bits</span><span>column select <b>" + c + "</b> from the low " + ca + " bits</span></div>" +
        "<div class='readout'><span>capacity <b>" + (bitsTot / 8192).toFixed(bitsTot < 8192 ? 2 : 0) + " KiB</b></span><span>6T SRAM: <b>" + (6 * bitsTot).toLocaleString() + "</b> transistors in the array</span><span>flip-flops (~24 T each, plus read muxes): <b>" + (24 * bitsTot).toLocaleString() + "+</b></span></div>" + v;
    }

    function render() {
      body.innerHTML = "";
      if (tab === "cell") {
        var top = el("div", { class: "simbar" }, [
          UI.seg([["read", "Read"], ["write", "Write"]], rw, function (v) { rw = v; step = 0; render(); }),
          el("label", { class: "optcheck" }, ["Cell stores Q = " + q + " ", el("button", { type: "button", class: "btn small", text: "Flip stored value", onclick: function () { q = 1 - q; wv = 1 - q; step = 0; render(); } })]),
          el("button", { type: "button", class: "btn small primary", text: "Next step →", onclick: function () { var n = (rw === "read" ? READ : WRITE).length; step = (step + 1) % n; if (rw === "write" && step === 0) q = 1 - q; render(); } })
        ]);
        root.querySelector(".memtop").innerHTML = ""; root.querySelector(".memtop").appendChild(top);
        wv = 1 - q;
        cellTab();
      } else {
        var c = el("div", { class: "controls" }, [
          UI.slider("Words:", 6, 14, 1, log2(words), function (v) { return 1 << v; }, function (v) { words = 1 << v; if (mux > words) mux = words; addr = Math.min(addr, words - 1); render(); }),
          UI.slider("Word width:", 3, 7, 1, log2(width), function (v) { return (1 << v) + " bits"; }, function (v) { width = 1 << v; arrayTab(); }),
          UI.slider("Column mux:", 0, 5, 1, log2(mux), function (v) { return (1 << v) + ":1"; }, function (v) { mux = 1 << v; arrayTab(); }),
          UI.slider("Address:", 0, words - 1, 1, addr, function (v) { return v; }, function (v) { addr = v; arrayTab(); })
        ]);
        root.querySelector(".memtop").innerHTML = ""; root.querySelector(".memtop").appendChild(c);
        body.appendChild(el("div", { class: "arrwrap" }));
        arrayTab();
      }
    }

    root.appendChild(el("div", { class: "simbar" }, [UI.seg([["cell", "6T SRAM cell"], ["array", "Array organisation"]], tab, function (v) { tab = v; render(); })]));
    root.appendChild(el("div", { class: "memtop" }));
    root.appendChild(body);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="memory"]').forEach(init);
  });
})();
