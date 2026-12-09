/* The Arcade's chip words, in pictures. Load before arcade.js.
   [data-aw="story"] and [data-aw="board"] and [data-aw="words"] in arcade.html are filled in here.
   ArcadeWords.hint(el, level) adds a row of buttons to a level's text: one for each chip word in it, which shows its picture.
   A word: id, name, world, re (how to find it in a level's text), say (what it means), like (an everyday comparison), pic (SVG, 160 x 100). */
(function () {
  "use strict";
  var GOLD = "#e5b80b", OK = "#1f9d6b", BAD = "#d9534a", BLUE = "#3776ab", SIL = "#b9c3d9", DARK = "#2a3050";
  function r(x, y, w, h, f, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '" ' + (more || "") + "/>"; }
  function c(x, y, rad, f, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + rad + '" fill="' + f + '" ' + (more || "") + "/>"; }
  function p(d, col, w, more) { return '<path d="' + d + '" fill="none" stroke="' + (col || DARK) + '" stroke-width="' + (w || 2) + '" ' + (more || "") + "/>"; }
  function t(x, y, s, size, f, more) { return '<text x="' + x + '" y="' + y + '" font-size="' + (size || 10) + '" fill="' + (f || DARK) + '" text-anchor="middle" ' + (more || "") + ">" + s + "</text>"; }
  function arrow(x1, y1, x2, y2, col) {
    var a = Math.atan2(y2 - y1, x2 - x1), q = function (d) { return (x2 - 6 * Math.cos(a + d)).toFixed(1) + " " + (y2 - 6 * Math.sin(a + d)).toFixed(1); };
    return p("M" + x1 + " " + y1 + " L" + x2 + " " + y2 + " M" + q(0.5) + " L" + x2 + " " + y2 + " L" + q(-0.5), col || BAD, 2);
  }
  // a wafer: a disc of small squares. paint(column, row) gives each square's colour
  function wafer(cx, cy, rad, paint) {
    var s = c(cx, cy, rad, "#dfe5f1", 'stroke="#8d99b8" stroke-width="1.5"'), d = rad / 4.2;
    for (var j = -3; j <= 3; j++) for (var i = -3; i <= 3; i++) if (i * i + j * j <= 10) s += r((cx + i * d - d / 2 + 0.8).toFixed(1), (cy + j * d - d / 2 + 0.8).toFixed(1), (d - 1.6).toFixed(1), (d - 1.6).toFixed(1), paint(i, j));
    return s;
  }
  function plain() { return SIL; }
  function fails(i, j) { return (i === 2 && j === -1) || (i === -1 && j === 2) || (i === 0 && j === -3) ? BAD : OK; }
  // a die: the core in the middle and gold pads round it
  function die(x, y, s, core) {
    var o = r(x, y, s, s, SIL, 'rx="2"') + r(x + s * 0.24, y + s * 0.24, s * 0.52, s * 0.52, core || "#8d99b8"), k, q = s * 0.1;
    for (k = 0; k < 4; k++) { var a = s * (0.16 + 0.195 * k); o += r(x + a, y + s * 0.06, q, q, GOLD) + r(x + a, y + s * 0.84, q, q, GOLD) + r(x + s * 0.06, y + a, q, q, GOLD) + r(x + s * 0.84, y + a, q, q, GOLD); }
    return o;
  }
  function nand(x, y, f) { return '<path d="M' + x + " " + (y - 14) + " h16 a14 14 0 0 1 0 28 h-16 Z\" fill=\"" + (f || "#dbe7f5") + '" stroke="' + DARK + '" stroke-width="2"/>' + c(x + 34, y, 4, "#fff", 'stroke="' + DARK + '" stroke-width="2"'); }
  function box(x, y, w, h, s, f) { return r(x, y, w, h, f || "#dbe7f5", 'stroke="' + DARK + '" stroke-width="1.5" rx="3"') + t(x + w / 2, y + h / 2 + 3.5, s, 9); }
  function sq(x, y) { return p("M" + x + " " + y + " h14 v-22 h22 v22 h22 v-22 h22 v22 h14", BLUE, 2.5); }
  function sheet(x, y, lines) { return r(x, y, 70, 14 + 13 * lines.length, "#fff", 'stroke="#8d99b8" stroke-width="1.5" rx="3"') + lines.map(function (l, k) { return '<text x="' + (x + 7) + '" y="' + (y + 16 + 13 * k) + '" font-size="9" fill="' + (/FAIL|ERROR/.test(l) ? BAD : /PASS/.test(l) ? "#14764f" : DARK) + '" font-family="monospace">' + l + "</text>"; }).join(""); }
  function bot(x, y) { return c(x, y, 11, "#5b86ea") + r(x + 2, y - 6, 7, 12, "#14182a", 'rx="3"') + c(x + 6, y - 2.5, 1.5, "#8fe0b8") + c(x + 6, y + 2.5, 1.5, "#8fe0b8"); }

  var W = [
    { id: "wafer", w: 1, name: "Wafer", re: /\bwafers?\b/i, say: "A thin round slice of silicon. Many chips are made on it at the same time.", like: "a big round tray of sweets, before it is cut into pieces", pic: wafer(80, 50, 46, plain) },
    { id: "die", w: 1, name: "Die", re: /\b(die|dies)\b/i, say: "One small square of the wafer. Each die is one chip. Two or more are called dies.", like: "one piece of sweet from the tray", pic: wafer(44, 50, 38, function (i, j) { return i === 1 && j === 0 ? GOLD : SIL; }) + arrow(60, 50, 96, 50) + die(102, 25, 50) },
    { id: "chip", w: 1, name: "Chip", re: /\bchips?\b/i, say: "A finished die, inside a black plastic case with metal legs. Your phone has many.", like: "the sweet, packed in its box and ready to sell", pic: [0, 1, 2, 3, 4].map(function (k) { return r(46 + 15 * k, 16, 7, 68, "#aab3c8"); }).join("") + r(38, 26, 84, 48, "#23283d", 'rx="4"') + c(48, 36, 3, "#5d6686") + t(82, 54, "CHIP", 13, "#fff") },
    { id: "pad", w: 1, name: "Pad", re: /\bpads?\b/i, say: "A small metal square at the edge of a die. Electricity goes in and out of the die through its pads.", like: "a plug point in the wall of a house", pic: die(38, 8, 84) + arrow(20, 30, 41, 30) + arrow(140, 46, 119, 46) },
    { id: "probe", w: 1, name: "Probe", re: /\bprob(e|es|ed|er|ing)\b/i, say: "To touch a pad with a thin needle and measure the voltage there. That is how a chip is tested before it is cut out.", like: "a doctor putting a thermometer on you", pic: r(20, 74, 120, 12, SIL) + r(62, 68, 36, 7, GOLD) + '<path d="M72 8 h16 v26 l-8 33 l-8 -33 Z" fill="#8d99b8" stroke="' + DARK + '"/>' + t(124, 30, "needle", 10) + arrow(106, 27, 90, 24) + t(118, 66, "pad", 10) },
    { id: "keepout", w: 1, name: "Keep-out area", re: /keep-out/i, say: "A place where Bit Bot may not go, because the delicate circuits are there.", like: "wet cement with a rope round it", pic: r(20, 15, 120, 70, SIL, 'rx="3"') + r(50, 30, 60, 40, "#4a5273") + [0, 1, 2, 3, 4, 5].map(function (k) { return p("M" + (52 + 9 * k) + " 69 l12 -38", "#7d87ad", 2); }).join("") + t(80, 54, "✕", 24, "#ffb3ad") },
    { id: "register", w: 1, name: "Register", re: /\bregister\b/i, say: "A tiny memory in a chip that holds a few bits (0s and 1s). Often each bit turns something on or off.", like: "a row of light switches", pic: [1, 0, 0, 1, 0, 1, 0, 0].map(function (b, k) { return r(8 + 18 * k, 26, 16, 44, b ? "#bfe8d3" : "#e8ebf3", 'stroke="' + DARK + '" rx="3"') + t(16 + 18 * k, 53, b, 15) + t(16 + 18 * k, 84, 7 - k, 8, "#6d7590"); }).join("") + t(80, 17, "bit numbers are below", 9, "#6d7590") },
    { id: "serial", w: 1, name: "Serial line (UART)", re: /\bserial\b|\bUART\b/i, say: "One wire that carries data as 0s and 1s, one after another.", like: "people leaving a room one at a time, through one door", pic: sq(33, 62) + "01010".split("").map(function (b, k) { return t([40, 58, 80, 102, 120][k], 80, b, 10); }).join("") + t(80, 24, "high = 1, low = 0", 10, "#6d7590") },

    { id: "yield", w: 2, name: "Yield", re: /\byield\b|yield_pct/i, say: "How many dies out of 100 work. If 90 of 100 pass, the yield is 90 %. A picture of which ones pass is a wafer map.", like: "how many of 100 eggs arrived unbroken", pic: wafer(50, 50, 42, fails) + r(104, 30, 11, 11, OK) + t(137, 39.5, "works", 10) + r(104, 54, 11, 11, BAD) + t(137, 63.5, "broken", 10) },
    { id: "delay", w: 2, name: "Delay", re: /\bdelays?\b/i, say: "The time a signal takes to get through a circuit. It is very short: billionths of a second (ns) or less. A small delay means a fast chip.", like: "the time from pressing the bell to hearing it", pic: t(16, 32, "in", 10) + p("M30 36 h20 v-20 h92", BLUE, 2.5) + t(16, 78, "out", 10) + p("M30 82 h62 v-20 h50", OK, 2.5) + p("M50 36 V94 M92 62 V94", "#9aa3c0", 1, 'stroke-dasharray="3 3"') + arrow(56, 92, 91, 92) + t(71, 54, "delay", 10, BAD) },
    { id: "bin", w: 2, name: "Speed bins", re: /speed.?bin|premium bin|binning/i, say: "Sorting chips by how fast they are. Fast ones sell for more.", like: "sorting mangoes into grade A and grade B", pic: [["fast", "₹₹₹", OK], ["normal", "₹₹", BLUE], ["slow", "₹", "#8d99b8"]].map(function (b, k) { return p("M" + (10 + 49 * k) + " 46 v36 h42 v-36", DARK, 2) + r(17 + 49 * k, 66, 12, 12, b[2]) + r(33 + 49 * k, 66, 12, 12, b[2]) + (k < 2 ? r(25 + 49 * k, 51, 12, 12, b[2]) : "") + t(31 + 49 * k, 38, b[1], 11) + t(31 + 49 * k, 95, b[0], 10); }).join("") },
    { id: "gate", w: 2, name: "Gate", re: /\bgates?\b|\bNANDs?\b/i, say: "The smallest decision-maker in a chip. It takes 0s and 1s and gives one 0 or 1. A NAND gate gives 0 only if both inputs are 1.", like: "a lamp that goes off only when two switches are both pressed", pic: p("M30 42 h32 M30 58 h32 M100 50 h32", DARK, 2) + nand(62, 50) + t(20, 46, "1", 12) + t(20, 62, "1", 12) + t(142, 54, "0", 12, BAD) + t(80, 88, "NAND gate", 10, "#6d7590") },
    { id: "cell", w: 2, name: "Cell", re: /\bcells?\b/i, say: "A ready-made gate, or another small part, from a library. Big chips are put together from thousands of cells.", like: "one LEGO brick", pic: box(12, 20, 40, 26, "INV") + box(54, 20, 56, 26, "NAND", "#d9f0e2") + box(112, 20, 38, 26, "INV") + box(12, 52, 70, 26, "FLIP-FLOP", "#fbe6c3") + box(84, 52, 66, 26, "NAND", "#d9f0e2") + t(80, 94, "cells, side by side", 10, "#6d7590") },
    { id: "pin", w: 2, name: "Pin", re: /\bpins?\b/i, say: "The point of a cell (or of a chip) where a wire is connected.", like: "the bump on a LEGO brick", pic: p("M22 40 h36 M22 60 h36 M102 50 h36", DARK, 2) + box(58, 26, 44, 48, "CELL") + c(58, 40, 5, GOLD) + c(58, 60, 5, GOLD) + c(102, 50, 5, GOLD) + t(80, 92, "gold: its three pins", 10, "#6d7590") },
    { id: "net", w: 2, name: "Net", re: /\bnets?\b/i, say: "A wire in a circuit, with a name. It joins the pins of two or more cells.", like: "a road that joins several houses", pic: box(6, 36, 38, 28, "A") + box(116, 8, 38, 26, "B") + box(116, 66, 38, 26, "C") + p("M44 50 h36 V21 h36 M80 50 V79 h36", BAD, 3) + t(62, 44, "net clk", 10, BAD) },
    { id: "netlist", w: 2, name: "Netlist", re: /\bnetlist\b/i, say: "A list that says which cells a circuit has, and which nets join them.", like: "a list of who is friends with whom", pic: sheet(6, 24, ["u1: a, b", "u2: n1", "u3: n1, c"]) + t(89, 53, "=", 16) + box(102, 14, 22, 18, "u1") + box(134, 38, 22, 18, "u2") + box(112, 70, 22, 18, "u3") + p("M124 23 h21 v15 M124 23 v47", BAD, 2) },
    { id: "load", w: 2, name: "Load", re: /\bloads\b/i, say: "An input pin that a net must feed. A net with many loads is slow.", like: "one water pipe that feeds many taps", pic: p("M10 50 h46 M56 14 V86", BLUE, 3) + [14, 38, 62, 86].map(function (y) { return p("M56 " + y + " h40", BLUE, 3) + r(96, y - 9, 26, 18, "#dbe7f5", 'stroke="' + DARK + '" rx="3"'); }).join("") + t(141, 53, "4 loads", 10) + t(28, 42, "net", 10, BLUE) },
    { id: "floating", w: 2, name: "Floating input", re: /\bfloating\b/i, say: "An input pin that nothing drives. Its value may be 0 or 1, so it is a mistake.", like: "a microphone left on with nobody speaking: it picks up noise", pic: p("M18 42 h44", BAD, 2, 'stroke-dasharray="5 4"') + p("M18 58 h44 M100 50 h34", DARK, 2) + nand(62, 50) + t(14, 36, "?", 18, BAD) + t(143, 56, "?", 16, BAD) + t(80, 90, "nothing is connected here", 10, "#6d7590") + arrow(46, 80, 32, 47) },
    { id: "flipflop", w: 2, name: "Flip-flop", re: /flip-flop/i, say: "A cell that remembers one bit, 0 or 1, until the next tick of the clock.", like: "a photo: it keeps what it saw at the click", pic: p("M24 36 h30 M24 66 h30 M106 36 h30", DARK, 2) + r(54, 18, 52, 64, "#fbe6c3", 'stroke="' + DARK + '" stroke-width="2"') + t(80, 55, "1", 22) + t(16, 40, "in", 10) + t(13, 70, "clock", 9) + p("M54 59 l9 7 l-9 7", DARK, 2) + t(146, 40, "out", 10) },
    { id: "scan", w: 2, name: "Scan chain", re: /scan chain/i, say: "All the flip-flops, joined in one long line for testing, so that bits can be passed along it.", like: "people in a row, passing buckets of water", pic: [0, 1, 2, 3].map(function (k) { return r(10 + 38 * k, 36, 26, 30, "#fbe6c3", 'stroke="' + DARK + '" stroke-width="1.5"') + t(23 + 38 * k, 55, "F" + (k + 1), 10) + (k < 3 ? arrow(36 + 38 * k, 51, 47 + 38 * k, 51) : ""); }).join("") },
    { id: "module", w: 2, name: "Module", re: /\b(sub)?modules?\b/i, say: "One part of a design. A module can have smaller modules inside it.", like: "boxes inside a box", pic: r(8, 8, 144, 84, "#eef1f8", 'stroke="' + DARK + '" rx="4"') + t(30, 21, "chip", 10) + r(18, 28, 62, 56, "#dbe7f5", 'stroke="' + DARK + '" rx="3"') + t(36, 40, "CPU", 10) + box(26, 50, 44, 22, "adder", "#fff") + box(90, 28, 52, 56, "memory", "#d9f0e2") },
    { id: "route", w: 2, name: "Route", re: /\b(route|router)\b/i, say: "The path of a wire from one pin to another, round whatever is in the way.", like: "finding your way through a maze", pic: [0, 1, 2, 3, 4, 5].map(function (i) { return [0, 1, 2, 3].map(function (j) { return r(22 + 20 * i, 10 + 20 * j, 18, 18, (i === 2 && j < 3) || (i === 4 && j > 0) ? "#4a5273" : "#e8ebf3"); }).join(""); }).join("") + p("M31 19 V79 H91 V19 H131 V79", BAD, 3) + c(31, 19, 5, GOLD) + c(131, 79, 5, GOLD) },
    { id: "licence", w: 2, name: "Licence", re: /\blicences?\b/i, say: "Permission to run one copy of a costly program. With one licence, only one job can run at a time.", like: "one ticket counter, with a queue in front of it", pic: box(8, 32, 46, 36, "licence", "#bfe8d3") + [0, 1, 2].map(function (k) { return c(76 + 30 * k, 42, 7, BLUE) + '<path d="M' + (66 + 30 * k) + ' 68 a10 16 0 0 1 20 0 Z" fill="' + BLUE + '"/>' + t(76 + 30 * k, 84, "job " + (k + 1), 9); }).join("") },

    { id: "tapeout", w: 3, name: "Tape-out", re: /tape-out/i, say: "The day when a finished design is sent to the factory. After it, a mistake costs a lot of money.", like: "sending a book to the printer", pic: box(6, 32, 50, 36, "design") + arrow(60, 50, 88, 50) + '<path d="M94 78 V44 l16 12 V44 l16 12 V30 h26 v48 Z" fill="#8d99b8"/>' + t(124, 94, "factory", 10) },
    { id: "simulation", w: 3, name: "Simulation", re: /simulat/i, say: "Trying out a chip on a computer before it is made. What happened is written to a file, the log.", like: "a flight simulator: crashing is free", pic: r(8, 14, 66, 48, "#23283d", 'rx="4"') + p("M14 46 h10 v-18 h12 v18 h12 v-18 h12 v18 h8", "#8fe0b8", 2) + r(32, 62, 18, 8, "#8d99b8") + r(22, 70, 38, 5, "#8d99b8") + arrow(78, 42, 86, 42) + sheet(88, 16, ["sim.log", "PASS t1", "ERROR t2"]) },
    { id: "regression", w: 3, name: "Regression", re: /\bregression\b/i, say: "Running all the tests again, to see whether the last change broke something.", like: "checking every switch after the electrician has left", pic: sheet(45, 14, ["test1 PASS", "test2 PASS", "test3 FAIL", "test4 PASS"]) },
    { id: "floorplan", w: 3, name: "Floorplan", re: /floorplan|\bMacro\b/i, say: "A plan of where each part goes on the die. A macro is one big ready-made part; a filler fills a gap.", like: "deciding where the rooms of a house go", pic: r(14, 8, 132, 84, "#eef1f8", 'stroke="' + DARK + '" stroke-width="2"') + box(20, 14, 60, 46, "macro", "#d9f0e2") + box(84, 14, 34, 20, "cell") + box(84, 38, 56, 20, "cell") + box(20, 66, 50, 20, "cell") + box(74, 66, 26, 20, "filler", "#e2e5ee") + box(104, 66, 36, 20, "cell") },
    { id: "slack", w: 3, name: "Slack", re: /\bslack\b/i, say: "The time that is left over before a signal would be late. Below 0, it is late, and the chip fails.", like: "reaching the station 5 minutes early (+5) or 2 minutes late (−2)", pic: t(112, 14, "deadline", 10) + p("M112 18 V92", BAD, 2, 'stroke-dasharray="4 3"') + r(12, 26, 70, 16, OK, 'rx="3"') + t(97, 38, "+5", 11, "#14764f") + r(12, 62, 124, 16, BAD, 'rx="3"') + t(147, 74, "−2", 11, BAD) + t(40, 56, "early: good", 9, "#6d7590") + t(38, 92, "late: bad", 9, "#6d7590") },
    { id: "coverage", w: 3, name: "Coverage", re: /\bcoverage\b/i, say: "How much of the design the tests have tried, in per cent.", like: "how many of the book's chapters you have revised", pic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (k) { return r(16 + 26 * (k % 5), 16 + 30 * Math.floor(k / 5), 22, 24, k < 8 ? "#8fd0b1" : "#e8ebf3", 'stroke="#8d99b8"') + (k < 8 ? t(27 + 26 * (k % 5), 33 + 30 * Math.floor(k / 5), "✓", 13) : ""); }).join("") + t(80, 92, "8 of 10 tried: 80 %", 10, "#6d7590") },

    { id: "lot", w: 4, name: "Lot", re: /\blots?\b/i, say: "A group of wafers (often 25) that go through the factory together.", like: "one batch from the bakery", pic: [0, 1, 2, 3].map(function (k) { return wafer(36 + 29 * k, 46, 26, plain); }).join("") + t(80, 92, "one lot", 10, "#6d7590") },
    { id: "tester", w: 4, name: "Tester", re: /\btester\b/i, say: "The machine that measures each die. If the tester itself is faulty, good dies look bad.", like: "weighing scales: wrong scales make every weight wrong", pic: r(12, 12, 66, 72, "#dbe7f5", 'stroke="' + DARK + '" stroke-width="2" rx="4"') + r(20, 20, 50, 26, "#23283d", 'rx="2"') + t(45, 38, "PASS", 11, "#8fe0b8") + c(30, 64, 5, BAD) + c(48, 64, 5, OK) + p("M78 60 h28 v12", DARK, 2) + wafer(122, 62, 28, plain) },
    { id: "sample", w: 4, name: "Sample", re: /\bsampl(e|es|ed)\b/i, say: "One measurement of a signal. Thousands are taken in a second, and joined up they show the signal.", like: "the single pictures that make up a film", pic: p("M8 52 C 30 -8, 46 -8, 64 48 S 112 104, 152 40", "#b9c3d9", 2.5) + [[16, 33], [30, 13], [44, 13], [58, 33], [72, 60], [86, 74], [102, 79], [120, 72], [138, 56]].map(function (d) { return c(d[0], d[1], 3.5, BLUE); }).join("") },
    { id: "power", w: 4, name: "Power and energy", re: /\bpower at\b|the powers/i, say: "Power is how fast a chip uses electricity: voltage × current. Energy is how much it used in all.", like: "your speed on a journey (power), and the distance you have gone (energy)", pic: r(22, 30, 86, 42, "#fff", 'stroke="' + DARK + '" stroke-width="3" rx="5"') + r(108, 42, 8, 18, DARK) + r(27, 35, 48, 32, OK) + '<path d="M70 36 l-12 18 h10 l-4 14 l14 -20 h-10 Z" fill="' + GOLD + '"/>' + arrow(146, 50, 122, 50) }
  ];
  var STORY = [["wafer", "A factory makes a round slice of silicon."], ["die", "Hundreds of chips are made on it. Each square is one die."], ["pad", "Each die has gold pads, where electricity goes in and out."], ["probe", "A needle touches the pads, to test the die. <b>This is Bit Bot's job.</b>"], ["yield", "Green dies work, red ones do not."], ["chip", "The good dies are cut out and packed. Now they are chips."]];
  var NAMES = { 1: "Testing a chip", 2: "Wafers and circuits", 3: "Design tools", 4: "Measuring" };

  function by(id) { return W.filter(function (w) { return w.id === id; })[0]; }
  function svg(w) { return '<svg viewBox="0 0 160 100" role="img" aria-label="A picture of: ' + w.name + '">' + w.pic + "</svg>"; }
  function card(w) { return '<div class="aw-card">' + svg(w) + "<b>" + w.name + "</b><p>" + w.say + '</p><p class="aw-like">Like ' + w.like + ".</p></div>"; }

  function boardPic() {
    var s = r(0, 0, 320, 160, "#14182a", 'rx="10"'), i;
    for (i = 1; i < 8; i++) s += p("M" + 40 * i + " 0 V160", "#2d3454", 1);
    for (i = 1; i < 4; i++) s += p("M0 " + 40 * i + " H320", "#2d3454", 1);
    s += r(121, 41, 78, 78, "#1b2040") + [0, 1, 2, 3, 4, 5, 6].map(function (k) { return p("M" + (123 + 11 * k) + " 117 l9 -74", "#4a5380", 2); }).join("");
    s += r(250, 10, 20, 20, GOLD, 'rx="4"') + r(250, 130, 20, 20, GOLD, 'rx="4"') + bot(60, 20);
    s += p("M76 20 H236", "#8fb0ff", 2, 'stroke-dasharray="5 4"');
    return s + [["1", 30, 20], ["2", 290, 20], ["3", 160, 80], ["4", 60, 100]].map(function (m) { return c(m[1], m[2], 9, "#fff") + t(m[1], m[2] + 4, m[0], 12, "#14182a", 'font-weight="700"'); }).join("");
  }

  window.ArcadeWords = {
    hint: function (el, L) {
      var d = document.createElement("div"); d.innerHTML = L.brief;
      var txt = L.title + " " + d.textContent, found = W.filter(function (w) { return w.re.test(txt); });
      if (!found.length) return;
      var row = document.createElement("div"); row.className = "aw-hint";
      row.innerHTML = "<span>Chip words here:</span>" + found.map(function (w) { return '<button type="button" data-aww="' + w.id + '" aria-expanded="false">' + w.name + "</button>"; }).join("") + '<div class="aw-pop" hidden></div>';
      var pop = row.querySelector(".aw-pop"), now = null;
      row.onclick = function (e) {
        var b = e.target.closest("[data-aww]"); if (!b) return;
        now = now === b.dataset.aww ? null : b.dataset.aww;
        [].forEach.call(row.querySelectorAll("button"), function (x) { x.setAttribute("aria-expanded", x.dataset.aww === now); });
        pop.hidden = !now; pop.innerHTML = now ? card(by(now)) : "";
      };
      el.appendChild(row);
    }
  };

  function init() {
    var q = function (s) { return document.querySelector(s); }, st = q('[data-aw="story"]'), bd = q('[data-aw="board"]'), wd = q('[data-aw="words"]'), box = q("#aw-intro");
    if (st) st.innerHTML = STORY.map(function (x, k) { var w = by(x[0]); return "<li>" + svg(w) + "<b>" + (k + 1) + ". " + w.name + "</b><p>" + x[1] + "</p></li>"; }).join("");
    if (bd) bd.innerHTML = '<svg viewBox="0 0 320 160" role="img" aria-label="A game board: Bit Bot, gold pads and a hatched keep-out area on a grid">' + boardPic() + "</svg>";
    if (wd) {
      var show = function (n) {
        wd.innerHTML = '<div class="aw-tabs">' + [1, 2, 3, 4].map(function (k) { return '<button type="button" data-n="' + k + '" aria-pressed="' + (k === n) + '">World ' + k + ": " + NAMES[k] + "</button>"; }).join("") + '</div><div class="aw-cards">' + W.filter(function (w) { return w.w === n; }).map(card).join("") + "</div>";
      };
      wd.onclick = function (e) { var b = e.target.closest("[data-n]"); if (b) { show(+b.dataset.n); var f = wd.querySelector('[data-n="' + b.dataset.n + '"]'); if (f) f.focus(); } };
      show(1);
    }
    if (box) {
      // open on a first visit to the page itself; a link to a level goes straight to the game. After that, as the student left it
      var K = "pyarcade:intro", was = null;
      try { was = localStorage.getItem(K); } catch (e) { was = null; }
      box.open = was ? was === "open" : !/[?&]level=/.test(location.search);
      box.addEventListener("toggle", function () { try { localStorage.setItem(K, box.open ? "open" : "closed"); } catch (e) { /* private window */ } });
      var go = q("#aw-go");
      if (go) go.onclick = function () { box.open = false; setTimeout(function () { var a = document.getElementById("arcade"); window.scrollTo(0, a.getBoundingClientRect().top + window.pageYOffset - 90); }, 30); };
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
