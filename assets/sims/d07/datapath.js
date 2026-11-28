/* D07 · The single-cycle datapath. Pick an instruction class: the wires it uses light
   up, the control signals are listed, and the timing bar shows its path through the
   datapath. The slowest class (a load) sets the clock period of a single-cycle core. */
(function () {
  "use strict";
  var el = UI.el;
  var SVGNS = "http://www.w3.org/2000/svg";
  function s(tag, attrs, text) {
    var e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }

  var CLS = {
    R:     { name: "R-type (add)", ex: "add x5, x6, x7", ctl: ["1", "–", "rs2", "funct", "0", "0", "ALU", "pc+4"], path: [["imem", 200], ["reg read", 100], ["mux", 25], ["ALU", 150], ["WB mux", 25], ["reg setup", 20]] },
    I:     { name: "I-type ALU (addi)", ex: "addi x5, x6, -1", ctl: ["1", "I", "imm", "funct", "0", "0", "ALU", "pc+4"], path: [["imem", 200], ["reg read", 100], ["mux", 25], ["ALU", 150], ["WB mux", 25], ["reg setup", 20]] },
    LOAD:  { name: "Load (lw)", ex: "lw x5, 8(x6)", ctl: ["1", "I", "imm", "add", "1", "0", "Mem", "pc+4"], path: [["imem", 200], ["reg read", 100], ["mux", 25], ["ALU", 150], ["dmem", 200], ["WB mux", 25], ["reg setup", 20]] },
    STORE: { name: "Store (sw)", ex: "sw x7, 8(x6)", ctl: ["0", "S", "imm", "add", "0", "1", "–", "pc+4"], path: [["imem", 200], ["reg read", 100], ["mux", 25], ["ALU", 150], ["dmem write", 200]] },
    BT:    { name: "Branch, taken (beq)", ex: "beq x6, x7, -16", ctl: ["0", "B", "–", "compare", "0", "0", "–", "pc+imm"], path: [["imem", 200], ["reg read", 100], ["compare", 150], ["PC mux", 25], ["pc setup", 20]] },
    BN:    { name: "Branch, not taken", ex: "beq x6, x7, -16", ctl: ["0", "B", "–", "compare", "0", "0", "–", "pc+4"], path: [["imem", 200], ["reg read", 100], ["compare", 150], ["PC mux", 25], ["pc setup", 20]] },
    JAL:   { name: "jal", ex: "jal x1, 2048", ctl: ["1", "J", "–", "–", "0", "0", "pc+4", "pc+imm"], path: [["imem", 200], ["imm gen", 50], ["adder", 100], ["PC mux", 25], ["pc setup", 20]] },
    JALR:  { name: "jalr", ex: "jalr x1, 0(x5)", ctl: ["1", "I", "imm", "add", "0", "0", "pc+4", "ALU"], path: [["imem", 200], ["reg read", 100], ["mux", 25], ["ALU", 150], ["PC mux", 25], ["pc setup", 20]] },
    LUI:   { name: "lui", ex: "lui x5, 0x12345", ctl: ["1", "U", "–", "–", "0", "0", "imm", "pc+4"], path: [["imem", 200], ["imm gen", 50], ["WB mux", 25], ["reg setup", 20]] },
    AUIPC: { name: "auipc", ex: "auipc x5, 0x1", ctl: ["1", "U", "–", "–", "0", "0", "pc+imm", "pc+4"], path: [["imem", 200], ["imm gen", 50], ["adder", 100], ["WB mux", 25], ["reg setup", 20]] }
  };
  var CTLN = ["RegWrite", "ImmSel", "ALU B", "ALU op", "MemRead", "MemWrite", "WB select", "next PC"];

  // [points, active classes]   (all = every class)
  var ALL = "R I LOAD STORE BT BN JAL JALR LUI AUIPC";
  var WIRES = [
    [[[90, 175], [120, 175]], ALL],                                          // pc -> imem
    [[[100, 175], [100, 75], [120, 75]], ALL],                               // pc -> +4
    [[[100, 75], [100, 22], [520, 22], [520, 30]], "BT JAL AUIPC"],           // pc -> target adder
    [[[200, 150], [250, 150]], "R I LOAD STORE BT BN JALR"],                  // rs1
    [[[200, 175], [250, 175]], "R STORE BT BN"],                              // rs2
    [[[200, 200], [250, 200]], "R I LOAD JAL JALR LUI AUIPC"],                // rd
    [[[215, 200], [215, 277], [250, 277]], "I LOAD STORE BT BN JAL JALR LUI AUIPC"], // instr -> imm gen
    [[[350, 155], [430, 155]], "R I LOAD STORE JALR"],                        // A -> ALU
    [[[410, 155], [410, 80], [430, 80]], "BT BN"],                            // A -> compare
    [[[350, 200], [385, 200]], "R STORE"],                                    // B -> mux
    [[[370, 200], [370, 92], [430, 92]], "BT BN"],                            // B -> compare
    [[[370, 200], [370, 245], [520, 245], [520, 215], [530, 215]], "STORE"],  // B -> dmem wdata
    [[[350, 277], [375, 277], [375, 220], [385, 220]], "I LOAD STORE JALR"],  // imm -> mux
    [[[375, 277], [505, 277], [505, 45], [520, 45]], "BT JAL AUIPC"],         // imm -> target adder
    [[[505, 277], [630, 277], [630, 215], [650, 215]], "LUI"],                // imm -> WB
    [[[400, 207], [430, 207]], "R I LOAD STORE JALR"],                        // mux -> ALU
    [[[490, 185], [530, 185]], "LOAD STORE"],                                 // ALU -> dmem addr
    [[[515, 185], [515, 140], [650, 140]], "R I"],                            // ALU -> WB
    [[[610, 170], [650, 170]], "LOAD"],                                       // dmem -> WB
    [[[160, 75], [640, 75], [640, 195], [650, 195]], "JAL JALR"],             // pc+4 -> WB
    [[[570, 38], [645, 38], [645, 235], [650, 235]], "AUIPC"],                // pc+imm -> WB
    [[[665, 180], [690, 180], [690, 310], [230, 310], [230, 225], [250, 225]], "R I LOAD JAL JALR LUI AUIPC"], // WB -> reg
    [[[160, 75], [175, 75], [175, 8], [12, 8], [12, 100], [20, 100]], "R I LOAD STORE BN LUI AUIPC"],  // pc+4 -> pc mux
    [[[570, 38], [595, 38], [595, 4], [8, 4], [8, 115], [20, 115]], "BT JAL"], // target -> pc mux
    [[[490, 185], [500, 185], [500, 300], [4, 300], [4, 130], [20, 130]], "JALR"], // ALU -> pc mux
    [[[490, 80], [505, 80], [505, 60], [26, 60], [26, 95]], "BT BN"],          // take -> pc mux select
    [[[32, 115], [36, 115], [36, 175], [40, 175]], ALL]                        // pc mux -> pc
  ];
  var BOXES = [
    [20, 92, 12, 46, "", "mux"], [40, 150, 50, 50, "PC"], [120, 60, 40, 30, "+4"], [120, 140, 80, 90, "Instr\nmemory"],
    [250, 130, 100, 110, "Registers\nrs1 rs2 rd wd"], [250, 260, 100, 35, "Imm gen"], [385, 190, 15, 40, "", "mux"],
    [430, 140, 60, 90, "ALU"], [430, 65, 60, 40, "Compare"], [520, 22, 50, 32, "+"], [530, 150, 80, 80, "Data\nmemory"], [650, 130, 15, 115, "", "mux"]
  ];

  function init(root) {
    var cur = "LOAD";
    var pic = s("svg", { viewBox: "0 0 700 320", class: "dppic", role: "img", "aria-label": "single-cycle RV32I datapath" });
    var info = el("div");
    function draw() {
      while (pic.firstChild) pic.removeChild(pic.firstChild);
      WIRES.forEach(function (w) {
        var on = (" " + w[1] + " ").indexOf(" " + cur + " ") >= 0;
        pic.appendChild(s("polyline", { points: w[0].map(function (p) { return p.join(","); }).join(" "), class: "dpw" + (on ? " on" : "") }));
      });
      BOXES.forEach(function (b) {
        pic.appendChild(s("rect", { x: b[0], y: b[1], width: b[2], height: b[3], rx: b[5] ? 6 : 5, class: "dpbox" + (b[5] ? " dpmux" : "") }));
        b[4].split("\n").forEach(function (t, i, arr) {
          pic.appendChild(s("text", { x: b[0] + b[2] / 2, y: b[1] + b[3] / 2 + 4 + (i - (arr.length - 1) / 2) * 14, "text-anchor": "middle", class: "dpt" + (i ? " small" : "") }, t));
        });
      });
    }
    function render() {
      draw();
      var c = CLS[cur], tot = c.path.reduce(function (a, p) { return a + p[1]; }, 0);
      var maxT = 0; Object.keys(CLS).forEach(function (k) { maxT = Math.max(maxT, CLS[k].path.reduce(function (a, p) { return a + p[1]; }, 0)); });
      var bar = "<div class='dpbar'>" + c.path.map(function (p, i) { return "<i class='dp" + (i % 4) + "' style='width:" + (100 * p[1] / maxT) + "%' title='" + p[0] + " " + p[1] + " ps'><span>" + p[0] + "</span></i>"; }).join("") + "</div>";
      info.innerHTML = "<div class='readout'><span>example <b>" + c.ex + "</b></span></div>" +
        "<div class='table-scroll'><table class='tt'><tr>" + CTLN.map(function (n) { return "<th>" + n + "</th>"; }).join("") + "</tr><tr>" + c.ctl.map(function (v) { return "<td>" + v + "</td>"; }).join("") + "</tr></table></div>" +
        bar + "<div class='readout'><span>path <b>" + tot + " ps</b></span><span>slowest class (load) <b>" + maxT + " ps</b></span><span>single-cycle clock ≤ <b>" + (1e3 / maxT).toFixed(2) + " GHz</b></span>" +
        (tot < maxT ? "<span>this instruction idles <b>" + (maxT - tot) + " ps</b> (" + Math.round(100 * (maxT - tot) / maxT) + " %) of every cycle</span>" : "") + "</div>";
    }
    var seg = UI.seg(Object.keys(CLS).map(function (k) { return [k, CLS[k].name]; }), cur, function (v) { cur = v; render(); });
    root.appendChild(el("div", { class: "simbar" }, [seg]));
    root.appendChild(pic);
    root.appendChild(info);
    root.appendChild(el("p", { class: "simnote", text: "Delays are illustrative (picoseconds, a 28 nm-class process); the shape is what matters: memories and the ALU dominate." }));
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="datapath"]').forEach(init);
  });
})();
