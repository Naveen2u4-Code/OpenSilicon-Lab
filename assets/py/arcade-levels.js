/* Python Arcade levels. A level is playable when its lesson is published (page set in python-course.js).
   grid: w, h, bot [x, y, dir] (dir E S W N; x to the right, y down), pads [[x, y]], blocks [[x, y]] (keep-out)
   checks: {t:"printed", text} a printed line equals text · {t:"pads"} every pad probed ·
           {t:"at", x, y} Bit Bot ends there · {t:"said", text}
   {t:"noextra"} probe() never ran on a square without a pad ·
   a variant's "$grid" replaces the level's grid for that run (hidden tests on other layouts).
   kind "wafer" (World 2): L.list names the data variable (a list of numbers, or a list of rows for a wafer map) and L.show
   the answer variable drawn on the board; lists come back from the run as their repr, so "var" checks compare that text.
   kind "netlist" (World 2, P07): L.net names a dict of cells (name -> [input nets], [type, [inputs], output] or type),
   given as JSON-style Python source; L.show is drawn on it: the chosen net(s) or the cells of the chosen type.
   kind "jobs" (World 2, P08): L.list names a list of job names / "next" events, or of (name, priority) or (name, minutes)
   tuples; a list answer is drawn as the run order on the cards, a number answer (makespan) as a Gantt chart of the licences.
   kind "algo" (World 2, P09): L.view "search" (sorted ids; L.post counts and shows each read), "bars" (a list sorted in
   place; L.post shows each write) or "tree" (a nested design dict). L.post is Python run after the variables are set.
   kind "graph" (World 2, P10): L.list names a dict of node -> next node or None, or node -> list of its drivers; L.show is a
   list of nodes marked on it. kind "maze" (P10): grid, start, goal, and a check {t:"route", name, length}: any shortest path.
   kind "files" (World 3, P11): a variant's "$files" {name: text} are in the program's folder; L.show is a variable shown
   under them; a check {t:"json", name, values} compares a JSON file the program must write.
   kind "gates" and "floor" (World 3, P12): an XOR made of NANDs; a block of cells drawn to scale. L.after is Python run
   after the learner's program, to try out its classes; it sets variables for the "var" checks.
   kind "stream" and "probe" (World 3, P13): L.post turns a variant's data into an endless iterator, or into a function that
   fails a few times, and emits "take" / "touch" events, which the boards draw.
   kind "hunt" (World 3, P14): L.variants' labels are matched with the learner's pattern by L.after; "caught" is drawn on them.
   par: the line limit for the second star (lines that are not blank and not comments). */
var DIE = {
  // a row of n pads to the right of Bit Bot, along the top edge, above a block of core logic
  row: function (n) {
    var pads = [], blocks = [];
    for (var x = 1; x <= n; x++) { pads.push([x, 0]); if (x < n) blocks.push([x, 1], [x, 2]); }
    return { w: n + 1, h: 3, bot: [0, 0, "E"], pads: pads, blocks: blocks };
  },
  // a w x h die whose inside is the core (keep-out); pads on the edge squares except the corners and the listed gaps
  ring: function (w, h, gaps) {
    var pads = [], blocks = [], gap = {};
    gaps.forEach(function (g) { gap[g[0] + "," + g[1]] = 1; });
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var edge = x === 0 || y === 0 || x === w - 1 || y === h - 1, corner = (x === 0 || x === w - 1) && (y === 0 || y === h - 1);
      if (!edge) blocks.push([x, y]);
      else if (!corner && !gap[x + "," + y]) pads.push([x, y]);
    }
    return { w: w, h: h, bot: [0, 0, "E"], pads: pads, blocks: blocks };
  },
  // a 10-square channel between two keep-out strips, with one pad k squares ahead of Bit Bot
  channel: function (k) {
    var blocks = [];
    for (var x = 0; x < 10; x++) blocks.push([x, 0], [x, 2]);
    return { w: 10, h: 3, bot: [0, 1, "E"], pads: [[k, 1]], blocks: blocks };
  },
  // a staircase going down to the right, n steps, a pad at the end of each step
  stairs: function (n) {
    var pads = [], blocks = [];
    for (var y = 0; y <= n; y++) for (var x = 0; x <= n; x++) if (y >= x + 1 || x >= y + 2) blocks.push([x, y]);
    for (var k = 1; k <= n; k++) pads.push([k, k]);
    return { w: n + 1, h: n + 1, bot: [0, 0, "E"], pads: pads, blocks: blocks };
  },
  // an open n x n die; pads scattered over it (never on Bit Bot's start square)
  spiral: function (n) {
    var pads = [];
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if ((x || y) && (x * 7 + y * 3) % 5 < 2) pads.push([x, y]);
    return { w: n, h: n, bot: [0, 0, "E"], pads: pads, blocks: [] };
  },
  // two rings of pads on an n x n die: the edge and the ring two squares in, with a keep-out band between them
  // (one gap at [1, 2] to get from one to the other) and the core in the middle
  rings: function (n) {
    var pads = [], blocks = [];
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var off = Math.min(x, y, n - 1 - x, n - 1 - y), corner = (x === off || x === n - 1 - off) && (y === off || y === n - 1 - off);
      if (off === 1 && !(x === 1 && y === 2)) blocks.push([x, y]);
      else if (off >= 3) blocks.push([x, y]);
      else if ((off === 0 || off === 2) && !corner && (x * 5 + y * 3) % 7 !== 0) pads.push([x, y]);
    }
    return { w: n, h: n, bot: [0, 0, "E"], pads: pads, blocks: blocks };
  }
};
var BOSS = [9, 11, 8, 10].map(function (n) { return DIE.rings(n); });
window.ARCADE = {
  worlds: [
    { n: 1, name: "Power-on Island", color: "#1f9d6b", phase: "Basics (P01–P05)" },
    { n: 2, name: "Wafer Works", color: "#3776ab", phase: "Data structures (P06–P10)" },
    { n: 3, name: "Tape-out Tower", color: "#c27a00", phase: "Writing real programs (P11–P15)" },
    { n: 4, name: "Silicon Summit", color: "#be185d", phase: "Advanced (P16–P22)" }
  ],
  levels: [
    { id: "1-1", world: 1, lesson: 1, title: "Wake up",
      brief: "Bit Bot has just been powered on for the first time. Every chip reports when it boots: make Bit Bot print exactly <code>Bit Bot online</code>.",
      grid: { w: 5, h: 3, bot: [2, 1, "E"], pads: [], blocks: [] },
      start: "# Write one line that prints:  Bit Bot online\n",
      par: 1, checks: [{ t: "printed", text: "Bit Bot online" }],
      hint: 'Use print("...") with the text inside the quotes. Capital B twice, no full stop, and the brackets are part of print.' },

    { id: "1-2", world: 1, lesson: 1, title: "First probe",
      brief: "A test pad (gold) is three squares ahead. <code>move()</code> rolls Bit Bot one square forward; <code>probe()</code> touches whatever is under it with the probe needle. Probe the pad.",
      grid: { w: 6, h: 3, bot: [0, 1, "E"], pads: [[3, 1]], blocks: [] },
      start: "move()\n",
      par: 4, checks: [{ t: "pads" }],
      hint: "Three move() lines, then probe(). Each command goes on its own line, with its brackets: move without () does nothing." },

    { id: "1-3", world: 1, lesson: 1, title: "Round the corner",
      brief: "The pad is below and to the right, and the keep-out area (hatched) is in the way. <code>turn_right()</code> and <code>turn_left()</code> turn Bit Bot a quarter turn on the spot. Bumping into the keep-out area stops the program with an error.",
      grid: { w: 5, h: 4, bot: [0, 0, "E"], pads: [[2, 2]], blocks: [[0, 1], [1, 1], [0, 2], [1, 2], [0, 3], [1, 3]] },
      start: "# Bit Bot faces right (east)\n",
      par: 6, checks: [{ t: "pads" }],
      hint: "Go right twice first, then turn_right() so Bit Bot faces down, then move twice and probe." },

    { id: "1-4", world: 1, lesson: 1, title: "Two pads, one report",
      brief: "Probe both pads, then print a report line for the test engineer: exactly <code>2 pads probed</code>.",
      grid: { w: 6, h: 4, bot: [0, 0, "E"], pads: [[2, 0], [2, 3]], blocks: [[4, 1], [5, 1], [4, 2], [5, 2]] },
      start: "",
      par: 9, checks: [{ t: "pads" }, { t: "printed", text: "2 pads probed" }],
      hint: "move, move, probe; then turn_right() to face down; move three times and probe; finally print(\"2 pads probed\")." },

    { id: "1-5", world: 1, lesson: 1, title: "Bug hunt: read the error", mode: "bug",
      brief: "This program was written in a hurry and has three bugs. Run it, read the error message, fix the line it points to, and run again. Watch which bug Python reports first.",
      grid: { w: 5, h: 4, bot: [0, 1, "E"], pads: [[2, 3]], blocks: [[3, 0], [4, 0], [3, 1], [4, 1]] },
      start: "move()\nmvoe()\nturn_rihgt()\nmove()\nmove()\nprobe()\nprint(\"pad probed)\n",
      par: 7, checks: [{ t: "pads" }, { t: "printed", text: "pad probed" }],
      hint: "Python reads the whole file for syntax before running anything, so the missing closing quote on line 7 is reported first. Misspelt names (line 2, line 3) are found only when their line runs; the message even says what you probably meant." },

    { id: "1-6", world: 1, lesson: 2, title: "Register bits", kind: "register", reg: "ctrl", bits: 8,
      names: { 0: "TXEN", 1: "RXEN", 3: "PAR", 7: "RST" },
      brief: "<code>ctrl</code> is the 8-bit control register of a UART, and already holds its current value. Bit 7 (RST) holds the block in reset, bit 0 (TXEN) enables the transmitter, bit 3 (PAR) turns on parity. Using bitwise operators, <b>clear bit 7</b> and <b>set bits 0 and 3</b>, leaving every other bit as it was. Then <code>print(bin(ctrl))</code>. Hidden tests start from other register values.",
      variants: [{ ctrl: "0b1000_0010" }, { ctrl: "0b1111_0000" }, { ctrl: "0b0000_0000" }, { ctrl: "0b1000_1001" }],
      start: "# ctrl already holds the register's value\n# 1. clear bit 7 (RST)\n# 2. set bit 0 (TXEN) and bit 3 (PAR)\n# 3. print(bin(ctrl))\n",
      par: 3,
      checks: [{ t: "var", name: "ctrl", values: [11, 121, 9, 9], why: "Clear only bit 7, set only bits 0 and 3, and keep the rest." },
        { t: "expect", name: "ctrl_bin", values: ["0b1011", "0b1111001", "0b1001", "0b1001"] },
        { t: "printed", text: "{ctrl_bin}" }],
      hint: "x | (1 << n) sets bit n and leaves the others alone; x & ~(1 << n) clears bit n. Do not type the answer as a number: the hidden tests start from other values." },

    { id: "1-7", world: 1, lesson: 2, title: "Count the pads", kind: "die", show: "pads",
      brief: "This die is <code>w</code> squares wide and <code>h</code> squares tall: both variables are already set. Every square on the edge holds a pad. Work out the number of pads <b>with arithmetic on w and h</b>, store it in <code>pads</code>, and print it like <code>20 pads</code>. Hidden tests use other die sizes, so counting the picture is not enough.",
      variants: [{ w: 7, h: 5 }, { w: 12, h: 9 }, { w: 3, h: 3 }, { w: 2, h: 2 }],
      start: "# w and h are already set: the die is w squares wide and h squares tall\n",
      par: 2,
      checks: [{ t: "var", name: "pads", values: [20, 38, 8, 4] }, { t: "printed", text: "{pads} pads" }],
      hint: "Add the top row, the bottom row, the left column and the right column. Then look at the four corners: did you count any of them twice?" },
    { id: "1-8", world: 1, lesson: 3, title: "Signal decoder", kind: "signal", sig: "bits", show: "msg",
      brief: "A serial line carried two 8-bit characters, most significant bit first. <code>bits</code> holds the 16 received bits as a string of 0s and 1s. Cut it into two bytes with slicing, turn each byte into a number with <code>int(text, 2)</code> and each number into a character with <code>chr()</code>. Join the two characters into <code>msg</code> and print it. Hidden tests send other words.",
      variants: [{ bits: "\"0100100001001001\"" }, { bits: "\"0100111101001011\"" }, { bits: "\"0100011101001111\"" }, { bits: "\"0011010101010110\"" }],
      start: "# bits is a string of 16 characters, each \"0\" or \"1\"\n",
      par: 3,
      checks: [{ t: "var", name: "msg", values: ["HI", "OK", "GO", "5V"], why: "Each byte must be read as binary, int(text, 2), and turned into a character with chr()." }, { t: "printed", text: "{msg}" }],
      hint: "bits[:8] is the first byte and bits[8:] the second. int(bits[:8], 2) reads it as binary; chr() turns 72 into \"H\"; + joins two strings." },

    { id: "1-9", world: 1, lesson: 3, title: "Label every pad", kind: "pad", show: "label",
      brief: "Every pad on the die needs a label for the layout and the test program: the side letter, the pad's index as <b>two digits</b>, an underscore, and the net name in <b>capitals</b>. Pad 3 on the north side, carrying <code>clk</code>, is <code>N03_CLK</code>. The variables <code>side</code>, <code>index</code> and <code>net</code> are already set. Build the label with an f-string, store it in <code>label</code> and print it. Hidden tests label other pads.",
      variants: [{ side: "\"N\"", index: 3, net: "\"clk\"" }, { side: "\"E\"", index: 12, net: "\"data_in\"" }, { side: "\"S\"", index: 0, net: "\"rst_n\"" }, { side: "\"W\"", index: 7, net: "\"vdd\"" }],
      start: "# side, index and net are already set\n",
      par: 2,
      checks: [{ t: "var", name: "label", values: ["N03_CLK", "E12_DATA_IN", "S00_RST_N", "W07_VDD"], why: "Side letter, index as two digits, an underscore, then the net name in capitals." }, { t: "printed", text: "{label}" }],
      hint: "In an f-string, {index:02d} writes a number with at least two digits, padded with zeros, and a method can be called inside the braces: {net.upper()}." },
    { id: "1-10", world: 1, lesson: 4, title: "Probe the top row",
      brief: "A row of pads runs along the top edge of the die, one on every square to the right of Bit Bot. The variable <code>count</code> says how many there are. Probe them all with a <code>for</code> loop and <code>range()</code>. Hidden tests use dies with other numbers of pads, so the loop must use <code>count</code>.",
      grid: DIE.row(5),
      variants: [{ count: 5, $grid: DIE.row(5) }, { count: 8, $grid: DIE.row(8) }, { count: 3, $grid: DIE.row(3) }, { count: 11, $grid: DIE.row(11) }],
      start: "# count is already set: the number of pads to the right of Bit Bot\n",
      par: 3, checks: [{ t: "pads" }, { t: "noextra" }, { t: "src", re: "\\b(for|while)\\b", msg: "Use a loop: the level is about not writing move() and probe() over and over." }],
      hint: "for i in range(count): then, indented under it, move() and probe(). The loop body runs count times." },

    { id: "1-11", world: 1, lesson: 4, title: "Around the core",
      brief: "The test pads sit round the edge of the die, but not on every square: some squares are bare silicon, and probing bare silicon scratches the die. Drive Bit Bot all the way round, probing only where <code>on_pad()</code> is True. <code>front_is_clear()</code> tells you when a side ends. Hidden tests use dies of other sizes with the pads in other places.",
      grid: DIE.ring(6, 5, [[2, 0], [5, 3], [1, 4]]),
      variants: [{ $grid: DIE.ring(6, 5, [[2, 0], [5, 3], [1, 4]]) }, { $grid: DIE.ring(8, 6, [[4, 0], [6, 0], [7, 2], [3, 5], [0, 3]]) }, { $grid: DIE.ring(5, 4, [[3, 0], [4, 1]]) }, { $grid: DIE.ring(9, 4, [[1, 0], [8, 2], [5, 3], [6, 3]]) }],
      start: "# Bit Bot starts in the top-left corner, facing east\n",
      par: 6, checks: [{ t: "pads" }, { t: "noextra" }],
      hint: "Four sides, so for side in range(4): ... turn_right(). On each side: while front_is_clear(): move(), then if on_pad(): probe(). That is a while loop with an if inside, inside a for loop." },

    { id: "1-12", world: 1, lesson: 4, title: "Find the pad",
      brief: "One pad is hidden somewhere along this channel, and nobody wrote down where. Roll forward until Bit Bot is on it, probe it, and report how far it was: store the number of squares moved in <code>steps</code> and print exactly <code>Pad found after 6 squares</code> (with the right number). Hidden tests move the pad.",
      grid: DIE.channel(6),
      variants: [{ $grid: DIE.channel(6) }, { $grid: DIE.channel(2) }, { $grid: DIE.channel(9) }, { $grid: DIE.channel(4) }],
      start: "steps = 0\n",
      par: 6, checks: [{ t: "pads" }, { t: "noextra" }, { t: "var", name: "steps", values: [6, 2, 9, 4], why: "Add 1 to steps every time Bit Bot moves, and only then." }, { t: "printed", text: "Pad found after {steps} squares" }],
      hint: "while not on_pad(): move() and steps += 1. When the loop ends Bit Bot is on the pad: probe(), then print an f-string with steps in it." },
    { id: "1-13", world: 1, lesson: 5, title: "Routines",
      brief: "Bit Bot's right-turn motor has failed: on this level <code>turn_right()</code> does not exist. Three left turns make a right turn, so <b>define</b> your own <code>turn_right()</code> with <code>def</code>. Then define a routine that climbs one step of the staircase and probes its pad, and call it <code>count</code> times. Hidden tests use longer and shorter staircases.",
      grid: DIE.stairs(3),
      variants: [{ count: 3, $grid: DIE.stairs(3) }, { count: 5, $grid: DIE.stairs(5) }, { count: 2, $grid: DIE.stairs(2) }, { count: 6, $grid: DIE.stairs(6) }],
      pre: "del turn_right",
      start: "# count is already set: the number of steps\ndef turn_right():\n    pass   # replace pass with three turn_left() calls\n",
      par: 11, checks: [{ t: "pads" }, { t: "src", re: "def\\s+turn_right\\s*\\(", msg: "Define turn_right() yourself with def: this level has no built-in one." }],
      hint: "def turn_right(): then three turn_left() lines indented under it. def climb(): move(), turn_right(), move(), turn_left(), probe(). Finally for i in range(count): climb()." },

    { id: "1-14", world: 1, lesson: 5, title: "Spiral in",
      brief: "Sweep the whole <code>n</code> × <code>n</code> die in a spiral from the corner to the middle, probing every pad and nothing else. The spiral is made of straight sides that get shorter: n−1, then n−1, n−1, n−2, n−2, n−3, n−3 … down to 1, 1, with a right turn after each. Write a function <code>side(length)</code> that drives one side, and call it with the right lengths. Hidden tests use dies of other sizes.",
      grid: DIE.spiral(5),
      variants: [{ n: 5, $grid: DIE.spiral(5) }, { n: 7, $grid: DIE.spiral(7) }, { n: 4, $grid: DIE.spiral(4) }, { n: 6, $grid: DIE.spiral(6) }],
      start: "# n is already set: the die is n x n squares\n",
      par: 10, checks: [{ t: "pads" }, { t: "noextra" }, { t: "src", re: "def\\s+\\w+\\s*\\(\\s*\\w+", msg: "Use a function with a parameter, such as def side(length):, so one function can drive sides of every length." }],
      hint: "def side(length): a for loop over range(length) with move() and if on_pad(): probe(), then turn_right() after the loop. Call side(n - 1) once, then for length in range(n - 1, 0, -1): call side(length) twice." },

    { id: "1-15", world: 1, lesson: 5, title: "Boss: the full pad ring",
      brief: "The final wafer-sort test of Power-on Island. This die has two rings of pads: one round the edge and one two squares further in, with a keep-out band between them and a single gap at the west side. Write a function <code>ring(length)</code> that drives once round a ring with sides of that length, probes only real pads and <b>returns</b> how many it probed. Probe both rings and print the total in the form <code>N pads probed</code>, with the real number. The outer ring's sides are <code>n − 1</code> long, the inner ring's <code>n − 5</code>. Hidden tests use other dies.",
      grid: BOSS[0],
      variants: BOSS.map(function (g) { return { n: g.w, $grid: g }; }),
      start: "# n is already set: the die is n x n squares\n# From the corner [0, 0] to the inner ring's corner [2, 2]: turn right, 2 moves, turn left, 2 moves.\n",
      par: 19, checks: [{ t: "pads" }, { t: "noextra" }, { t: "expect", name: "total", values: BOSS.map(function (g) { return g.pads.length; }) },
        { t: "printed", text: "{total} pads probed" },
        { t: "src", re: "\\breturn\\b", msg: "ring() must hand its count back with return, and the caller adds up what the two calls return." }],
      hint: "Inside ring(): found = 0; for side in range(4): for i in range(length): move(); if on_pad(): probe() and found += 1; after the inner loop turn_right(). End with return found. Then total = ring(n - 1), drive to [2, 2], total += ring(n - 5) and print(f\"{total} pads probed\")." },
    { id: "2-1", world: 2, lesson: 6, title: "Wafer sorter", kind: "wafer", list: "delays", show: "good",
      brief: "The wafer prober has measured every die's critical-path delay, in ns. <code>delays</code> is the list of measurements (die 0 first) and <code>limit</code> the specification. Build a list <code>good</code> holding the <b>number of every die whose delay is at most limit</b>, in order, and print a summary like <code>5 of 10 dies pass</code>. Hidden tests sort other wafers.",
      variants: [{ delays: "[1.29, 0.88, 1.25, 1.25, 0.93, 1.13, 0.95, 1.39, 1.24, 0.86]", limit: 1.2 }, { delays: "[1.3, 1.1, 0.91, 1.08, 1.1, 1.42, 0.89, 0.98, 1.31, 1.19, 0.94, 1.11, 1.22, 1.04]", limit: 1.1 }, { delays: "[1.3, 0.93, 1.38, 1.2, 0.89, 1.17]", limit: 1.0 }, { delays: "[1.44, 1.07, 0.9, 1.07, 0.89, 0.88, 1.32, 1.41, 1.04, 1.43, 1.15, 1.04]", limit: 1.25 }],
      start: "# delays (a list of floats) and limit are already set\n",
      par: 2,
      checks: [{ t: "var", name: "good", values: ["[1, 4, 5, 6, 9]", "[1, 2, 3, 4, 6, 7, 10, 13]", "[1, 4]", "[1, 2, 3, 4, 5, 8, 10, 11]"], why: "Keep the die numbers (the positions in the list), not the delays, and include a die whose delay equals limit." },
        { t: "expect", name: "summary", values: ["5 of 10 dies pass", "8 of 14 dies pass", "2 of 6 dies pass", "8 of 12 dies pass"] }, { t: "printed", text: "{summary}" }],
      hint: "A list comprehension over the positions: [i for i in range(len(delays)) if delays[i] <= limit], or loop with enumerate(delays) and append(). len(good) and len(delays) give the two numbers for the f-string." },

    { id: "2-2", world: 2, lesson: 6, title: "Speed binning", kind: "wafer", list: "delays", show: "premium", rank: true,
      brief: "Fast dies sell for more. The three dies with the <b>smallest</b> delays go to the premium bin. Build <code>premium</code>, the list of their die numbers, <b>fastest first</b>, and print it. The dies must stay where they are on the wafer: do not sort <code>delays</code> itself. Hidden tests use other wafers.",
      variants: [{ delays: "[1.21, 1.32, 1.08, 1.2, 1.38, 1.18, 1.37, 1.12, 0.81, 1.31]" }, { delays: "[0.83, 1.34, 1.39, 1.09, 0.9, 1.26, 0.8, 1.18, 1.37, 1.13, 0.99, 1.01, 0.81]" }, { delays: "[0.84, 1.07, 1.36, 1.14, 1.29, 1.34, 0.81]" }, { delays: "[0.88, 1.26, 1.29, 1.02, 0.94, 1.08, 1.37, 1.24, 1.31, 1.39, 0.8, 0.98, 1.17, 1.25, 1.0, 1.09]" }],
      start: "# delays is already set: delays[i] is the delay of die i\n",
      par: 2,
      checks: [{ t: "var", name: "premium", values: ["[8, 2, 7]", "[6, 12, 0]", "[6, 0, 1]", "[10, 0, 4]"], why: "Sort the die numbers by their delay (key=), fastest first, and keep the first three." },
        { t: "printed", text: "{premium}" }],
      hint: "sorted(range(len(delays)), key=lambda i: delays[i]) lists the die numbers from fastest to slowest; a slice [:3] keeps three. sorted() makes a new list and leaves delays alone." },

    { id: "2-3", world: 2, lesson: 6, title: "Wafer map", kind: "wafer", list: "wafer", show: "worst",
      brief: "<code>wafer</code> is the whole wafer map: a list of rows, and each row a list of dies: <code>\"P\"</code> passed, <code>\"F\"</code> failed, <code>\".\"</code> no die (the round edge). Work out the yield, the percentage of real dies that passed, rounded to 1 decimal place with <code>round()</code>, into <code>yield_pct</code>, and the number of the row with the <b>most failures</b> (the first one, if there is a tie) into <code>worst</code>. Print <code>Yield: 83.8%</code> with one decimal. Hidden tests map other wafers.",
      variants: [{ wafer: "[[\".\", \".\", \"P\", \"P\", \"P\", \".\", \".\"], [\".\", \"P\", \"P\", \"F\", \"P\", \"P\", \".\"], [\"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"F\"], [\"P\", \"P\", \"P\", \"P\", \"F\", \"F\", \"P\"], [\"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\"], [\".\", \"P\", \"P\", \"F\", \"P\", \"P\", \".\"], [\".\", \".\", \"F\", \"P\", \"P\", \".\", \".\"]]" }, { wafer: "[[\".\", \".\", \".\", \"F\", \"P\", \"P\", \".\", \".\", \".\"], [\".\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \".\"], [\".\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \".\"], [\"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"F\", \"F\", \"F\"], [\"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\"], [\"F\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"F\"], [\".\", \"F\", \"F\", \"P\", \"P\", \"P\", \"P\", \"P\", \".\"], [\".\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \".\"], [\".\", \".\", \".\", \"P\", \"P\", \"P\", \".\", \".\", \".\"]]" }, { wafer: "[[\".\", \"P\", \"P\", \"P\", \"P\", \".\"], [\"F\", \"F\", \"P\", \"P\", \"P\", \"P\"], [\"P\", \"F\", \"F\", \"P\", \"P\", \"P\"], [\"P\", \"P\", \"P\", \"P\", \"P\", \"F\"], [\"F\", \"P\", \"P\", \"P\", \"P\", \"P\"], [\".\", \"P\", \"F\", \"F\", \"P\", \".\"]]" }, { wafer: "[[\".\", \".\", \"P\", \"P\", \"P\", \"P\", \".\", \".\"], [\".\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \".\"], [\"P\", \"F\", \"P\", \"F\", \"P\", \"P\", \"P\", \"P\"], [\"P\", \"P\", \"P\", \"P\", \"F\", \"P\", \"P\", \"P\"], [\"F\", \"F\", \"F\", \"P\", \"P\", \"P\", \"F\", \"P\"], [\"F\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\", \"P\"], [\".\", \"P\", \"P\", \"P\", \"P\", \"P\", \"F\", \".\"], [\".\", \".\", \"F\", \"P\", \"P\", \"F\", \".\", \".\"]]" }],
      start: "# wafer is already set: wafer[row][col] is \"P\", \"F\" or \".\"\n",
      par: 6,
      checks: [{ t: "var", name: "yield_pct", values: [83.8, 86.9, 75.0, 78.8], why: "Passed dies divided by real dies (P and F, not the dots), times 100, rounded to 1 decimal." },
        { t: "var", name: "worst", values: [3, 3, 1, 4], why: "Count the \"F\" in each row; the worst row is the position of the largest count." },
        { t: "expect", name: "ytxt", values: ["83.8", "86.9", "75.0", "78.8"] }, { t: "printed", text: "Yield: {ytxt}%" }],
      hint: "row.count(\"P\") counts in one row; sum([row.count(\"P\") for row in wafer]) counts the whole wafer. fails = [row.count(\"F\") for row in wafer], then fails.index(max(fails)). Print with f\"Yield: {yield_pct:.1f}%\"." },
    { id: "2-4", world: 2, lesson: 7, title: "Busiest net", kind: "netlist", net: "netlist", show: "busiest",
      brief: "Welcome to the Netlist Library. <code>netlist</code> is a dictionary: each cell's name maps to the list of nets on its input pins. The net that feeds the most input pins (the most <b>loads</b>) is the one most likely to be slow, and synthesis will want to buffer it. Count the loads of every net with a dictionary, put the busiest net's name in <code>busiest</code> and print a line like <code>b: 5 loads</code>. A net on two pins of the same cell counts twice. Hidden tests use other netlists.",
      variants: [{"netlist": "{\"u1\": [\"b\", \"b\"], \"u2\": [\"a\"], \"u3\": [\"clk\", \"n1\", \"n1\"], \"u4\": [\"b\"], \"u5\": [\"n1\", \"a\"], \"u6\": [\"c\", \"clk\"], \"u7\": [\"c\", \"n2\"], \"u8\": [\"b\", \"b\"]}"}, {"netlist": "{\"u1\": [\"clk\", \"b\", \"b\"], \"u2\": [\"a\"], \"u3\": [\"b\"], \"u4\": [\"n1\", \"n2\"], \"u5\": [\"b\"], \"u6\": [\"n2\"], \"u7\": [\"b\"], \"u8\": [\"b\", \"n5\"], \"u9\": [\"n1\"], \"u10\": [\"n7\", \"n9\"]}"}, {"netlist": "{\"u1\": [\"c\"], \"u2\": [\"clk\", \"n1\"], \"u3\": [\"b\"], \"u4\": [\"clk\", \"n2\"], \"u5\": [\"n3\", \"a\"], \"u6\": [\"a\", \"n4\"], \"u7\": [\"n2\", \"n3\"], \"u8\": [\"n1\"], \"u9\": [\"a\", \"n7\"], \"u10\": [\"n8\", \"n7\"]}"}, {"netlist": "{\"u1\": [\"c\", \"a\"], \"u2\": [\"clk\", \"c\"], \"u3\": [\"n1\", \"a\"], \"u4\": [\"n3\", \"clk\"], \"u5\": [\"a\", \"a\"], \"u6\": [\"b\"]}"}],
      start: "# netlist is already set: netlist[\"u1\"] is the list of nets on u1's inputs\n",
      par: 5,
      checks: [{ t: "var", name: "busiest", values: ["b", "b", "a", "a"], why: "Count every net in every cell's input list (a dict of counts), then take the net with the largest count." },
        { t: "expect", name: "loads", values: [5, 6, 3, 4] }, { t: "printed", text: "{busiest}: {loads} loads" }],
      hint: "counts = {} then for ins in netlist.values(): for net in ins: counts[net] = counts.get(net, 0) + 1. max(counts, key=counts.get) is the key with the largest value. Or: from collections import Counter, and Counter(...).most_common(1)." },

    { id: "2-5", world: 2, lesson: 7, title: "Floating inputs", kind: "netlist", net: "netlist", show: "floating",
      brief: "Now each cell is a list <code>[type, input nets, output net]</code>, and <code>inputs</code> is the <b>set</b> of the chip's primary inputs. An input pin on a net that nothing drives is <b>floating</b>: in silicon it picks up any voltage it likes. Such a net is read by some cell, but it is no cell's output and not a primary input. Put the floating nets in <code>floating</code> as a list in alphabetical order, and print it. Sets do most of the work. Hidden tests use other netlists, and one has no floating nets at all.",
      variants: [{"netlist": "{\"u1\": [\"MUX2\", [\"clk\", \"sel\", \"b\"], \"n1\"], \"u2\": [\"AND2\", [\"n1\", \"sel\"], \"n2\"], \"u3\": [\"BUF\", [\"a\"], \"n3\"], \"u4\": [\"AND2\", [\"n2\", \"d0\"], \"n4\"], \"u5\": [\"AND2\", [\"b\", \"b\"], \"n5\"], \"u6\": [\"INV\", [\"b\"], \"n6\"], \"u7\": [\"NOR2\", [\"clk\", \"b\"], \"n7\"], \"u8\": [\"NOR2\", [\"n1\", \"scan_in\"], \"n8\"]}", "inputs": "{\"a\", \"b\", \"clk\", \"sel\"}"}, {"netlist": "{\"u1\": [\"MUX2\", [\"a\", \"clk\", \"clk\"], \"n1\"], \"u2\": [\"INV\", [\"clk\"], \"n2\"], \"u3\": [\"NAND2\", [\"rst\", \"n2\"], \"n3\"], \"u4\": [\"XOR2\", [\"n2\", \"n3\"], \"n4\"], \"u5\": [\"NOR2\", [\"n3\", \"n1\"], \"n5\"], \"u6\": [\"NOR2\", [\"n5\", \"n1\"], \"n6\"], \"u7\": [\"BUF\", [\"n1\"], \"n7\"], \"u8\": [\"BUF\", [\"clk\"], \"n8\"]}", "inputs": "{\"a\", \"b\", \"clk\", \"sel\"}"}, {"netlist": "{\"u1\": [\"AND2\", [\"n_3\", \"a\"], \"n1\"], \"u2\": [\"DFF\", [\"clk\", \"b\"], \"n2\"], \"u3\": [\"NAND2\", [\"a\", \"n2\"], \"n3\"], \"u4\": [\"NOR2\", [\"en\", \"n2\"], \"n4\"], \"u5\": [\"MUX2\", [\"b\", \"n2\", \"n4\"], \"n5\"], \"u6\": [\"AND2\", [\"a\", \"n4\"], \"n6\"], \"u7\": [\"DFF\", [\"scan_in\", \"n3\"], \"n7\"]}", "inputs": "{\"a\", \"b\", \"clk\", \"sel\"}"}, {"netlist": "{\"u1\": [\"MUX2\", [\"clk\", \"b\", \"a\"], \"n1\"], \"u2\": [\"BUF\", [\"a\"], \"n2\"], \"u3\": [\"NOR2\", [\"n1\", \"n2\"], \"n3\"], \"u4\": [\"BUF\", [\"b\"], \"n4\"], \"u5\": [\"XOR2\", [\"sel\", \"n2\"], \"n5\"], \"u6\": [\"NAND2\", [\"n4\", \"sel\"], \"n6\"]}", "inputs": "{\"a\", \"b\", \"clk\", \"sel\"}"}],
      start: "# netlist and inputs are already set: netlist[\"u1\"] is [type, [input nets], output net]\n",
      par: 4,
      checks: [{ t: "var", name: "floating", values: ["['d0', 'scan_in']", "['rst']", "['en', 'n_3', 'scan_in']", "[]"], why: "Every net read, minus every net driven, minus the primary inputs; then sorted() to turn the set into an ordered list." },
        { t: "printed", text: "{floating}" }],
      hint: "read = {net for cell in netlist.values() for net in cell[1]} and driven = {cell[2] for cell in netlist.values()}. Set difference: read - driven - inputs. sorted() of a set returns a list." },

    { id: "2-6", world: 2, lesson: 7, title: "Cell census", kind: "netlist", net: "netlist", show: "top",
      brief: "The librarian needs a census. <code>netlist</code> maps each cell's name to its type, and <code>area</code> maps each type to its area in square microns: a dictionary for looking things up. Put the most common cell type in <code>top</code>, the total area of all the cells, rounded to 2 decimals with <code>round()</code>, in <code>total</code>, and print a line like <code>10 cells, 50.02 um2, mostly NOR2</code>. Hidden tests use other netlists.",
      variants: [{"netlist": "{\"u1\": \"XOR2\", \"u2\": \"NOR2\", \"u3\": \"NOR2\", \"u4\": \"INV\", \"u5\": \"NOR2\", \"u6\": \"BUF\", \"u7\": \"INV\", \"u8\": \"MUX2\", \"u9\": \"NAND2\", \"u10\": \"NAND2\"}", "area": "{\"INV\": 3.75, \"BUF\": 3.75, \"NAND2\": 3.75, \"NOR2\": 3.75, \"AND2\": 6.26, \"XOR2\": 8.76, \"MUX2\": 11.26, \"DFF\": 20.02}"}, {"netlist": "{\"u1\": \"INV\", \"u2\": \"NAND2\", \"u3\": \"INV\", \"u4\": \"MUX2\", \"u5\": \"NAND2\", \"u6\": \"INV\", \"u7\": \"DFF\", \"u8\": \"NAND2\", \"u9\": \"DFF\", \"u10\": \"MUX2\", \"u11\": \"XOR2\", \"u12\": \"MUX2\", \"u13\": \"MUX2\"}", "area": "{\"INV\": 3.75, \"BUF\": 3.75, \"NAND2\": 3.75, \"NOR2\": 3.75, \"AND2\": 6.26, \"XOR2\": 8.76, \"MUX2\": 11.26, \"DFF\": 20.02}"}, {"netlist": "{\"u1\": \"INV\", \"u2\": \"BUF\", \"u3\": \"XOR2\", \"u4\": \"BUF\", \"u5\": \"MUX2\", \"u6\": \"MUX2\", \"u7\": \"DFF\", \"u8\": \"AND2\", \"u9\": \"MUX2\", \"u10\": \"NOR2\", \"u11\": \"NOR2\", \"u12\": \"NOR2\", \"u13\": \"NOR2\", \"u14\": \"BUF\"}", "area": "{\"INV\": 3.75, \"BUF\": 3.75, \"NAND2\": 3.75, \"NOR2\": 3.75, \"AND2\": 6.26, \"XOR2\": 8.76, \"MUX2\": 11.26, \"DFF\": 20.02}"}, {"netlist": "{\"u1\": \"BUF\", \"u2\": \"NOR2\", \"u3\": \"NAND2\", \"u4\": \"NAND2\", \"u5\": \"MUX2\", \"u6\": \"BUF\", \"u7\": \"NAND2\"}", "area": "{\"INV\": 3.75, \"BUF\": 3.75, \"NAND2\": 3.75, \"NOR2\": 3.75, \"AND2\": 6.26, \"XOR2\": 8.76, \"MUX2\": 11.26, \"DFF\": 20.02}"}],
      start: "# netlist and area are already set: netlist[\"u1\"] is a type, area[\"INV\"] its area in um2\n",
      par: 5,
      checks: [{ t: "var", name: "top", values: ["NOR2", "MUX2", "NOR2", "NAND2"], why: "Count the cells of each type; top is the type with the largest count." },
        { t: "var", name: "total", values: [50.02, 116.34, 98.82, 33.76], why: "Look up each cell's type in area and add them all up: sum(area[t] for t in netlist.values()), then round(..., 2)." },
        { t: "expect", name: "line", values: ["10 cells, 50.02 um2, mostly NOR2", "13 cells, 116.34 um2, mostly MUX2", "14 cells, 98.82 um2, mostly NOR2", "7 cells, 33.76 um2, mostly NAND2"] }, { t: "printed", text: "{line}" }],
      hint: "Counter(netlist.values()).most_common(1)[0][0] is the most common type (from collections import Counter), or count with a dict and use max(counts, key=counts.get). Print with f\"{len(netlist)} cells, {total:.2f} um2, mostly {top}\"." },
    { id: "2-7", world: 2, lesson: 8, title: "Licence queue", kind: "jobs", list: "events", show: "started",
      brief: "Welcome to the Job Scheduler. The team has one simulator licence and a queue for it. <code>events</code> is what happened today, in order: a job name means that job joined the <b>back</b> of the queue; <code>\"next\"</code> means the licence became free and the job at the <b>front</b> of the queue got it (if the queue was empty, nothing happens). Build <code>started</code>, the list of the jobs in the order they got the licence, and print how many are still waiting, like <code>3 still waiting</code>. Use a <code>collections.deque</code>. Hidden tests replay other days.",
      variants: [{"events": "[\"sim\", \"next\", \"lvs\", \"lint\", \"synth\", \"fv\", \"next\", \"pex\", \"power\", \"gls\"]"}, {"events": "[\"gls\", \"pex\", \"fv\", \"next\", \"next\", \"next\", \"docs\", \"cdc\", \"drc\", \"synth\", \"sim\", \"next\"]"}, {"events": "[\"cdc\", \"lvs\", \"power\", \"next\", \"next\", \"docs\", \"pex\", \"next\"]"}, {"events": "[\"next\", \"pex\", \"next\", \"lvs\", \"synth\", \"power\", \"next\", \"docs\", \"sta\"]"}],
      start: "from collections import deque\n# events is already set: a list of job names and \"next\"\n",
      par: 9,
      checks: [{ t: "var", name: "started", values: ["['sim', 'lvs']", "['gls', 'pex', 'fv', 'docs']", "['cdc', 'lvs', 'power']", "['pex', 'lvs']"], why: "First in, first out: each \"next\" takes the job at the front of the queue, the one that has waited longest." },
        { t: "expect", name: "left", values: [6, 4, 2, 4] }, { t: "printed", text: "{left} still waiting" }],
      hint: "queue = deque() and started = []. For each event: if it is \"next\" and the queue is not empty, started.append(queue.popleft()); otherwise (a name) queue.append(event). At the end, len(queue) jobs are still waiting." },

    { id: "2-8", world: 2, lesson: 8, title: "Urgent first", kind: "jobs", list: "jobs", show: "order",
      brief: "Tonight the queue has priorities. <code>jobs</code> is a list of <code>(name, priority)</code> tuples in the order they were submitted; priority 1 is the most urgent. With one licence, the jobs run most urgent first, and jobs of the same priority in the order they were submitted. Build <code>order</code>, the list of names in the order they run, with <code>heapq</code>, and print it. Hidden tests have other queues, with plenty of ties.",
      variants: [{"jobs": "[(\"gls\", 2), (\"synth\", 1), (\"pex\", 3), (\"cdc\", 3), (\"lint\", 3), (\"lvs\", 3)]"}, {"jobs": "[(\"gls\", 2), (\"cdc\", 3), (\"drc\", 3), (\"power\", 2), (\"sta\", 1), (\"lvs\", 2)]"}, {"jobs": "[(\"synth\", 3), (\"lvs\", 1), (\"lint\", 2), (\"sim\", 3), (\"pex\", 3)]"}, {"jobs": "[(\"power\", 2), (\"pex\", 2), (\"sim\", 2), (\"synth\", 2), (\"drc\", 3), (\"lint\", 3), (\"docs\", 2), (\"gls\", 3)]"}],
      start: "import heapq\n# jobs is already set: a list of (name, priority) tuples, priority 1 = most urgent\n",
      par: 5,
      checks: [{ t: "var", name: "order", values: ["['synth', 'gls', 'pex', 'cdc', 'lint', 'lvs']", "['sta', 'gls', 'power', 'lvs', 'cdc', 'drc']", "['lvs', 'lint', 'synth', 'sim', 'pex']", "['power', 'pex', 'sim', 'synth', 'docs', 'drc', 'lint', 'gls']"], why: "Smallest priority number first; for a tie, the job submitted earlier (put its position in the tuple you push, before the name)." },
        { t: "printed", text: "{order}" }],
      hint: "heap = [(p, i, name) for i, (name, p) in enumerate(jobs)], heapq.heapify(heap), then pop len(jobs) times: order = [heapq.heappop(heap)[2] for _ in range(len(jobs))]. The i in the middle breaks ties by submission order." },

    { id: "2-9", world: 2, lesson: 8, title: "Licence farm", kind: "jobs", list: "jobs", show: "makespan",
      brief: "Now there are <code>licences</code> licences (2 or 3), and <code>jobs</code> is a queue of <code>(name, minutes)</code> tuples, run in queue order. Each job starts the moment a licence is free, on the licence that frees first. All the jobs are waiting at minute 0. When does the last one finish? Put that minute in <code>makespan</code> and print <code>all done at 95 min</code>. A heap of the minutes at which each licence becomes free does it in a few lines. Hidden tests use other queues and licence counts.",
      variants: [{"jobs": "[(\"power\", 30), (\"pex\", 60), (\"lint\", 40), (\"drc\", 45), (\"sim\", 45), (\"gls\", 25), (\"sta\", 10)]", "licences": 2}, {"jobs": "[(\"lint\", 30), (\"synth\", 25), (\"gls\", 40), (\"sta\", 60), (\"cdc\", 20), (\"sim\", 60), (\"lvs\", 25)]", "licences": 3}, {"jobs": "[(\"lint\", 10), (\"docs\", 15), (\"drc\", 30), (\"gls\", 20), (\"lvs\", 15), (\"cdc\", 25)]", "licences": 2}, {"jobs": "[(\"power\", 45), (\"fv\", 45), (\"gls\", 45), (\"pex\", 10), (\"drc\", 30), (\"lint\", 25), (\"sta\", 20)]", "licences": 3}],
      start: "import heapq\n# jobs and licences are already set: jobs is a list of (name, minutes) tuples\n",
      par: 7,
      checks: [{ t: "var", name: "makespan", values: [130, 100, 65, 75], why: "Keep a heap of the minute each licence becomes free, starting with licences zeros. For each job, pop the earliest, push it back plus the job's minutes. The makespan is the largest finishing time." },
        { t: "printed", text: "all done at {makespan} min" }],
      hint: "free = [0] * licences (a list of zeros is already a heap). For name, minutes in jobs: t = heapq.heappop(free), then heapq.heappush(free, t + minutes). At the end, makespan = max(free)." },
    { id: "2-10", world: 2, lesson: 9, title: "Find the die", kind: "algo", view: "search", list: "ids", show: "pos",
      brief: "Welcome to the Sort Race. The prober has a list <code>ids</code> of 200 die IDs, sorted from smallest to largest. Find the position of the die <code>target</code> and put it in <code>pos</code>, or <code>-1</code> if that die is not on the wafer; then print <code>pos</code>. The catch: every read of <code>ids[i]</code> moves the probe, and the probe may move only <b>8 times</b>. Scanning with <code>in</code>, <code>index()</code> or a <code>for</code> loop is not allowed. Binary search needs at most 8 reads for 200 items, if you read each die only once (keep <code>ids[mid]</code> in a variable). Hidden tests search other wafers, and one die is missing.",
      variants: [{"ids": "[1021, 1059, 1070, 1092, 1124, 1182, 1337, 1381, 1523, 1607, 1615, 1698, 1781, 1840, 1907, 1914, 1955, 2141, 2186, 2238, 2312, 2324, 2329, 2359, 2409, 2418, 2438, 2471, 2518, 2580, 2640, 2722, 2732, 2798, 2840, 2920, 2945, 3037, 3070, 3085, 3115, 3145, 3183, 3225, 3341, 3353, 3384, 3464, 3494, 3611, 3634, 3742, 3804, 3812, 3822, 3853, 3883, 3910, 3929, 3932, 3969, 4046, 4166, 4178, 4186, 4238, 4245, 4268, 4278, 4281, 4289, 4317, 4338, 4363, 4400, 4464, 4483, 4536, 4544, 4550, 4581, 4703, 4771, 4772, 4788, 4832, 5070, 5091, 5114, 5197, 5207, 5220, 5275, 5323, 5338, 5413, 5625, 5710, 5713, 5765, 5801, 5836, 5839, 5849, 5855, 5910, 6038, 6075, 6087, 6089, 6102, 6143, 6183, 6228, 6252, 6391, 6401, 6517, 6518, 6528, 6551, 6658, 6661, 6796, 6821, 6857, 6926, 6939, 7049, 7078, 7111, 7127, 7176, 7208, 7223, 7238, 7243, 7276, 7284, 7323, 7358, 7466, 7528, 7530, 7538, 7543, 7551, 7596, 7618, 7620, 7640, 7688, 7689, 7706, 7715, 7784, 7827, 7828, 7829, 7865, 7899, 7908, 7966, 7970, 8060, 8173, 8178, 8209, 8237, 8257, 8274, 8276, 8550, 8560, 8570, 8580, 8668, 8684, 8761, 8801, 8816, 9016, 9177, 9212, 9219, 9243, 9244, 9374, 9497, 9554, 9575, 9662, 9696, 9700, 9712, 9736, 9754, 9755, 9824, 9936]", "target": 3804}, {"ids": "[1052, 1064, 1070, 1184, 1196, 1205, 1252, 1303, 1333, 1470, 1484, 1542, 1566, 1583, 1592, 1626, 1660, 1747, 1778, 1782, 1865, 1894, 1942, 2003, 2157, 2182, 2184, 2187, 2212, 2224, 2265, 2313, 2334, 2417, 2490, 2539, 2588, 2589, 2645, 2820, 2860, 2881, 2919, 3025, 3059, 3140, 3158, 3164, 3174, 3205, 3230, 3243, 3401, 3438, 3460, 3469, 3597, 3602, 3619, 3639, 3644, 3684, 3686, 3713, 3719, 3727, 3728, 3749, 3776, 3815, 3824, 3843, 3844, 3853, 3930, 3942, 3944, 4002, 4009, 4080, 4088, 4098, 4247, 4304, 4310, 4401, 4414, 4476, 4713, 4715, 4732, 4761, 4767, 4786, 4793, 4811, 4822, 4845, 4856, 4925, 4940, 4958, 4961, 5070, 5098, 5104, 5145, 5171, 5202, 5256, 5285, 5434, 5469, 5482, 5511, 5513, 5679, 5731, 5753, 5786, 5845, 5922, 5925, 6037, 6134, 6199, 6227, 6309, 6356, 6402, 6475, 6481, 6500, 6572, 6592, 6609, 6794, 6795, 6798, 6895, 6982, 7055, 7113, 7171, 7174, 7213, 7269, 7373, 7478, 7485, 7496, 7508, 7546, 7656, 7781, 7843, 7851, 7866, 7897, 8004, 8055, 8121, 8122, 8145, 8148, 8155, 8193, 8272, 8273, 8311, 8316, 8534, 8588, 8789, 8804, 8834, 8850, 8940, 9068, 9095, 9121, 9135, 9224, 9240, 9265, 9377, 9393, 9400, 9451, 9540, 9571, 9587, 9591, 9593, 9710, 9732, 9764, 9900, 9934, 9978]", "target": 1052}, {"ids": "[1005, 1012, 1078, 1166, 1172, 1208, 1276, 1290, 1295, 1320, 1325, 1352, 1411, 1445, 1475, 1544, 1575, 1701, 1779, 1818, 1913, 2018, 2055, 2116, 2144, 2154, 2156, 2213, 2271, 2272, 2283, 2326, 2349, 2369, 2370, 2394, 2443, 2448, 2458, 2577, 2678, 2715, 2734, 2747, 2751, 2827, 2867, 2869, 2876, 2911, 2988, 2998, 3025, 3104, 3109, 3125, 3209, 3312, 3331, 3368, 3401, 3441, 3513, 3593, 3609, 3838, 3882, 3903, 4000, 4020, 4026, 4032, 4106, 4112, 4118, 4140, 4151, 4196, 4215, 4245, 4337, 4414, 4471, 4483, 4563, 4571, 4572, 4599, 4639, 4715, 4767, 4794, 4853, 4959, 4983, 4989, 5013, 5097, 5099, 5109, 5133, 5144, 5176, 5192, 5224, 5266, 5291, 5306, 5375, 5394, 5406, 5439, 5477, 5491, 5583, 5625, 5640, 5694, 5699, 5700, 5763, 5798, 5838, 5878, 5894, 5978, 5998, 6023, 6026, 6075, 6087, 6164, 6209, 6249, 6257, 6302, 6342, 6358, 6392, 6485, 6533, 6545, 6628, 6645, 6650, 6815, 6817, 6879, 6972, 7058, 7148, 7157, 7219, 7282, 7326, 7377, 7408, 7526, 7546, 7627, 7717, 7805, 7858, 7915, 7936, 7942, 7975, 7976, 8040, 8111, 8127, 8140, 8234, 8246, 8258, 8286, 8338, 8412, 8434, 8502, 8527, 8757, 8935, 9029, 9096, 9145, 9193, 9218, 9232, 9256, 9350, 9362, 9454, 9552, 9624, 9688, 9697, 9702, 9758, 9819]", "target": 5134}, {"ids": "[1001, 1051, 1073, 1099, 1246, 1255, 1268, 1291, 1336, 1341, 1443, 1481, 1496, 1522, 1533, 1534, 1539, 1620, 1658, 1659, 1704, 1731, 1750, 1790, 1926, 2034, 2054, 2058, 2086, 2119, 2145, 2300, 2466, 2515, 2615, 2646, 2721, 2928, 3035, 3057, 3078, 3102, 3112, 3124, 3141, 3205, 3209, 3231, 3311, 3333, 3451, 3503, 3512, 3550, 3551, 3581, 3611, 3643, 3680, 3718, 3816, 3832, 3834, 3876, 3894, 3905, 3909, 4022, 4254, 4291, 4318, 4338, 4419, 4473, 4531, 4540, 4549, 4575, 4607, 4643, 4667, 4743, 4793, 4797, 4881, 4959, 5045, 5082, 5097, 5162, 5191, 5242, 5264, 5288, 5296, 5324, 5343, 5344, 5524, 5548, 5656, 5704, 5727, 5740, 5798, 5842, 5911, 5940, 5941, 5969, 6025, 6134, 6181, 6218, 6235, 6273, 6326, 6369, 6382, 6388, 6401, 6409, 6622, 6636, 6662, 6694, 6703, 6711, 6725, 6762, 6817, 6820, 6873, 6946, 7024, 7085, 7105, 7109, 7136, 7182, 7217, 7289, 7375, 7396, 7406, 7445, 7446, 7500, 7536, 7571, 7681, 7738, 7757, 7797, 7939, 7940, 7957, 8024, 8068, 8114, 8145, 8389, 8433, 8498, 8506, 8596, 8612, 8652, 8779, 8802, 8833, 8841, 8854, 8856, 8886, 9060, 9136, 9163, 9188, 9194, 9247, 9314, 9320, 9395, 9485, 9570, 9579, 9596, 9660, 9715, 9747, 9766, 9775, 9786, 9884, 9914, 9925, 9961, 9980, 9998]", "target": 9998}],
      post: "class _Probe(list):\n    def __getitem__(self, i):\n        if isinstance(i, slice):\n            raise RuntimeError(\"no slices: read one die at a time, with ids[i]\")\n        _P[0] += 1\n        if _P[0] > 8:\n            raise RuntimeError(\"probe limit: that was read number 9. Binary search needs at most 8 reads for 200 dies\")\n        _emit(\"read\", i % len(self), _P[0])\n        return list.__getitem__(self, i)\n    def _scan(self, *a):\n        raise RuntimeError(\"no scanning: in, index(), count(), for and sorted() read every die. Read single dies with ids[i]\")\n    __iter__ = __contains__ = __reversed__ = index = count = _scan\n_P = [0]\nids = _Probe(ids)",
      start: "# ids (200 sorted die IDs) and target are already set. Every ids[i] is one probe: 8 at most.\n",
      par: 12,
      checks: [{ t: "var", name: "pos", values: [52, 0, -1, 199], why: "Keep lo and hi around the part of ids that could still hold target; read the middle one and throw away the half that cannot. If lo passes hi, the die is missing: -1." },
        { t: "printed", text: "{pos}" }],
      hint: "lo, hi, pos = 0, len(ids) - 1, -1. While lo <= hi: mid = (lo + hi) // 2 and d = ids[mid] (read it ONCE). If d == target: pos = mid and break; if d < target: lo = mid + 1; otherwise hi = mid - 1." },

    { id: "2-11", world: 2, lesson: 9, title: "Sort the bin", kind: "algo", view: "bars", list: "delays", show: "delays",
      brief: "The speed-binning machine has jammed, and its <code>delays</code> list (path delays in ps) must be sorted <b>in place</b>, smallest first, by hand: <code>sorted()</code> and <code>.sort()</code> are out of order today. Write insertion sort on <code>delays</code> itself (every write into the list is drawn on the board), then print it. Hidden tests sort other bins, one already in order and one backwards. Watch how many writes each one needs.",
      variants: [{"delays": "[797, 680, 725, 964, 808, 717, 774, 641, 694, 630, 971]"}, {"delays": "[644, 922, 841, 794, 710, 973, 734, 824, 773, 858]"}, {"delays": "[693, 741, 763, 819, 822, 884, 905, 926, 929, 934]"}, {"delays": "[953, 918, 891, 847, 846, 837, 827, 791, 693, 673, 669]"}],
      post: "class _Watch(list):\n    def __setitem__(self, i, v):\n        list.__setitem__(self, i, v)\n        if isinstance(i, slice):\n            _emit(\"all\", list.__repr__(self))\n        else:\n            _emit(\"set\", i % len(self), v)\ndelays = _Watch(delays)",
      start: "# delays is already set. Sort it in place: change delays itself, without sorted() or .sort().\n",
      par: 8,
      checks: [{ t: "nosrc", re: "sorted\\s*\\(|\\.sort\\s*\\(", msg: "sorted() and .sort() are out of order today: write the sort yourself." },
        { t: "var", name: "delays", values: ["[630, 641, 680, 694, 717, 725, 774, 797, 808, 964, 971]", "[644, 710, 734, 773, 794, 824, 841, 858, 922, 973]", "[693, 741, 763, 819, 822, 884, 905, 926, 929, 934]", "[669, 673, 693, 791, 827, 837, 846, 847, 891, 918, 953]"], why: "For each position i from 1: take item = delays[i], move every bigger item before it one place to the right, and drop item into the gap." },
        { t: "printed", text: "{delays}" }],
      hint: "for i in range(1, len(delays)): item = delays[i]; j = i - 1; while j >= 0 and delays[j] > item: delays[j + 1] = delays[j] and j -= 1; finally delays[j + 1] = item." },

    { id: "2-12", world: 2, lesson: 9, title: "Design hierarchy", kind: "algo", view: "tree", list: "design", show: "total",
      brief: "A chip is a tree of modules. <code>design</code> is the top module: a dictionary with its <code>\"name\"</code>, the number of standard <code>\"cells\"</code> placed directly in it, and a list <code>\"subs\"</code> of its submodules, each a dictionary of the same shape, to any depth. Put the total number of cells in the whole design in <code>total</code>, the number of levels of the hierarchy (the top alone is 1) in <code>depth</code>, and print <code>412 cells, 3 levels</code>. A function that calls itself on each submodule does it in a few lines. Hidden tests use other designs, up to 5 levels deep.",
      variants: [{"design": "{\"name\": \"top\", \"cells\": 63, \"subs\": [{\"name\": \"div\", \"cells\": 71, \"subs\": [{\"name\": \"decoder\", \"cells\": 81, \"subs\": []}, {\"name\": \"phy\", \"cells\": 81, \"subs\": []}, {\"name\": \"pll\", \"cells\": 43, \"subs\": []}]}, {\"name\": \"cpu\", \"cells\": 73, \"subs\": [{\"name\": \"crc\", \"cells\": 83, \"subs\": []}, {\"name\": \"spi\", \"cells\": 64, \"subs\": []}, {\"name\": \"mul\", \"cells\": 104, \"subs\": []}]}, {\"name\": \"timer\", \"cells\": 17, \"subs\": [{\"name\": \"fifo\", \"cells\": 9, \"subs\": []}, {\"name\": \"regfile\", \"cells\": 120, \"subs\": []}, {\"name\": \"alu\", \"cells\": 91, \"subs\": []}]}]}"}, {"design": "{\"name\": \"top\", \"cells\": 22, \"subs\": [{\"name\": \"cache\", \"cells\": 103, \"subs\": [{\"name\": \"timer\", \"cells\": 7, \"subs\": [{\"name\": \"fifo\", \"cells\": 95, \"subs\": []}, {\"name\": \"cpu\", \"cells\": 12, \"subs\": []}]}, {\"name\": \"regfile\", \"cells\": 10, \"subs\": [{\"name\": \"crc\", \"cells\": 9, \"subs\": []}]}]}]}"}, {"design": "{\"name\": \"top\", \"cells\": 95, \"subs\": [{\"name\": \"pll\", \"cells\": 65, \"subs\": []}, {\"name\": \"crc\", \"cells\": 47, \"subs\": []}, {\"name\": \"cpu\", \"cells\": 88, \"subs\": []}]}"}, {"design": "{\"name\": \"top\", \"cells\": 24, \"subs\": [{\"name\": \"tags\", \"cells\": 44, \"subs\": [{\"name\": \"spi\", \"cells\": 65, \"subs\": [{\"name\": \"decoder\", \"cells\": 12, \"subs\": [{\"name\": \"regfile\", \"cells\": 41, \"subs\": []}]}]}, {\"name\": \"uart\", \"cells\": 88, \"subs\": [{\"name\": \"crc\", \"cells\": 79, \"subs\": [{\"name\": \"pll\", \"cells\": 36, \"subs\": []}, {\"name\": \"cpu\", \"cells\": 45, \"subs\": []}]}, {\"name\": \"mem_ctrl\", \"cells\": 35, \"subs\": []}]}]}]}"}],
      start: "# design is already set: {\"name\": ..., \"cells\": ..., \"subs\": [modules of the same shape]}\n",
      par: 7,
      checks: [{ t: "var", name: "total", values: [900, 258, 295, 469], why: "A module's total is its own cells plus the totals of its submodules: a recursive function, whose base case is a module with no submodules." },
        { t: "var", name: "depth", values: [3, 4, 2, 5], why: "A module's depth is 1 plus the deepest depth among its submodules (just 1 if it has none)." },
        { t: "printed", text: "{total} cells, {depth} levels" }],
      hint: "def total_cells(m): return m[\"cells\"] + sum(total_cells(s) for s in m[\"subs\"]). def levels(m): return 1 + max((levels(s) for s in m[\"subs\"]), default=0). The sum of nothing is 0 and default=0 handles a module with no submodules, so these are the base cases." },

    { id: "2-13", world: 2, lesson: 10, title: "Scan chain", kind: "graph", list: "links", show: "order", rank: true,
      brief: "On a test day every flip-flop of a chip is joined into one long <b>scan chain</b>: a linked list made of silicon. <code>links</code> gives, for each flip-flop, the one after it, or <code>None</code> at the end of the chain. Start at <code>first</code>, follow the links, and put the flip-flops you pass in a list <code>order</code>. Put the ones the chain never reaches in a sorted list <code>missing</code>. Then print <code>order</code>. Beware: on one hidden die a link was wired backwards, and the chain runs round in a circle. Stop when you meet a flip-flop for the second time.",
      variants: [{"links": "{\"ff1\": \"ff5\", \"ff2\": \"ff6\", \"ff3\": \"ff7\", \"ff4\": \"ff9\", \"ff5\": \"ff8\", \"ff6\": None, \"ff7\": \"ff1\", \"ff8\": \"ff2\", \"ff9\": None}", "first": "\"ff3\""}, {"links": "{\"ff1\": \"ff6\", \"ff2\": \"ff4\", \"ff3\": \"ff5\", \"ff4\": \"ff1\", \"ff5\": None, \"ff6\": \"ff3\"}", "first": "\"ff2\""}, {"links": "{\"ff1\": \"ff4\", \"ff2\": \"ff8\", \"ff3\": \"ff5\", \"ff4\": \"ff7\", \"ff5\": \"ff8\", \"ff6\": \"ff2\", \"ff7\": None, \"ff8\": \"ff3\"}", "first": "\"ff6\""}, {"links": "{\"ff1\": None}", "first": "\"ff1\""}],
      start: "# links and first are already set. links[\"ff3\"] is the flip-flop after ff3 (or None).\n",
      par: 7,
      checks: [{ t: "var", name: "order", values: ["['ff3', 'ff7', 'ff1', 'ff5', 'ff8', 'ff2', 'ff6']", "['ff2', 'ff4', 'ff1', 'ff6', 'ff3', 'ff5']", "['ff6', 'ff2', 'ff8', 'ff3', 'ff5']", "['ff1']"], why: "Begin at first. While there is a flip-flop, and you have not seen it before, append it and move on to links[it]." },
        { t: "var", name: "missing", values: ["['ff4', 'ff9']", "[]", "['ff1', 'ff4', 'ff7']", "[]"], why: "The names in links that are not in order, sorted." },
        { t: "printed", text: "{order}" }],
      hint: "order = [] and ff = first. while ff is not None and ff not in order: append ff to order, then ff = links[ff]. missing = sorted(set(links) - set(order))." },

    { id: "2-14", world: 2, lesson: 10, title: "Levelise", kind: "graph", list: "drivers", show: "deepest",
      brief: "How many gates deep is this block? <code>drivers</code> gives, for each gate, the list of gates that drive its inputs (an empty list if it is fed only by pins). A gate fed only by pins is at <b>level 1</b>; any other gate is one more than the highest level among its drivers. Put the highest level in <code>depth</code>, and the gates at that level in a sorted list <code>deepest</code>. Print <code>4 levels</code>. One hidden block has 60 gates that branch and rejoin again and again: working out the same gate's level more than once will take for ever.",
      variants: [{"drivers": "{\"g1\": [], \"g2\": [\"g5\", \"g7\"], \"g3\": [], \"g4\": [\"g2\", \"g8\"], \"g5\": [\"g1\", \"g3\"], \"g6\": [\"g3\"], \"g7\": [\"g1\"], \"g8\": [\"g6\"], \"g9\": [\"g2\"]}"}, {"drivers": "{\"g1\": [\"g4\"], \"g2\": [\"g1\", \"g3\"], \"g3\": [], \"g4\": [], \"g5\": [\"g2\"], \"g6\": [\"g3\", \"g5\"]}"}, {"drivers": "{\"g1\": [], \"g2\": [], \"g3\": []}"}, {"drivers": "{\"a0\": [], \"b0\": [], \"a1\": [\"a0\", \"b0\"], \"b1\": [\"a0\", \"b0\"], \"a2\": [\"a1\", \"b1\"], \"b2\": [\"a1\", \"b1\"], \"a3\": [\"a2\", \"b2\"], \"b3\": [\"a2\", \"b2\"], \"a4\": [\"a3\", \"b3\"], \"b4\": [\"a3\", \"b3\"], \"a5\": [\"a4\", \"b4\"], \"b5\": [\"a4\", \"b4\"], \"a6\": [\"a5\", \"b5\"], \"b6\": [\"a5\", \"b5\"], \"a7\": [\"a6\", \"b6\"], \"b7\": [\"a6\", \"b6\"], \"a8\": [\"a7\", \"b7\"], \"b8\": [\"a7\", \"b7\"], \"a9\": [\"a8\", \"b8\"], \"b9\": [\"a8\", \"b8\"], \"a10\": [\"a9\", \"b9\"], \"b10\": [\"a9\", \"b9\"], \"a11\": [\"a10\", \"b10\"], \"b11\": [\"a10\", \"b10\"], \"a12\": [\"a11\", \"b11\"], \"b12\": [\"a11\", \"b11\"], \"a13\": [\"a12\", \"b12\"], \"b13\": [\"a12\", \"b12\"], \"a14\": [\"a13\", \"b13\"], \"b14\": [\"a13\", \"b13\"], \"a15\": [\"a14\", \"b14\"], \"b15\": [\"a14\", \"b14\"], \"a16\": [\"a15\", \"b15\"], \"b16\": [\"a15\", \"b15\"], \"a17\": [\"a16\", \"b16\"], \"b17\": [\"a16\", \"b16\"], \"a18\": [\"a17\", \"b17\"], \"b18\": [\"a17\", \"b17\"], \"a19\": [\"a18\", \"b18\"], \"b19\": [\"a18\", \"b18\"], \"a20\": [\"a19\", \"b19\"], \"b20\": [\"a19\", \"b19\"], \"a21\": [\"a20\", \"b20\"], \"b21\": [\"a20\", \"b20\"], \"a22\": [\"a21\", \"b21\"], \"b22\": [\"a21\", \"b21\"], \"a23\": [\"a22\", \"b22\"], \"b23\": [\"a22\", \"b22\"], \"a24\": [\"a23\", \"b23\"], \"b24\": [\"a23\", \"b23\"], \"a25\": [\"a24\", \"b24\"], \"b25\": [\"a24\", \"b24\"], \"a26\": [\"a25\", \"b25\"], \"b26\": [\"a25\", \"b25\"], \"a27\": [\"a26\", \"b26\"], \"b27\": [\"a26\", \"b26\"], \"a28\": [\"a27\", \"b27\"], \"b28\": [\"a27\", \"b27\"], \"a29\": [\"a28\", \"b28\"], \"b29\": [\"a28\", \"b28\"]}"}],
      start: "# drivers is already set. drivers[\"g4\"] is the list of gates that drive g4.\n",
      par: 9,
      checks: [{ t: "var", name: "depth", values: [4, 5, 1, 30], why: "A gate's level is 1 plus the highest level among its drivers, or just 1 if it has none." },
        { t: "var", name: "deepest", values: ["['g4', 'g9']", "['g6']", "['g1', 'g2', 'g3']", "['a29', 'b29']"], why: "All the gates whose level equals depth, sorted by name." },
        { t: "printed", text: "{depth} levels" }],
      hint: "def level(g): return 1 + max((level(d) for d in drivers[g]), default=0). Put @functools.cache on the line above it (and import functools), so that each gate is worked out once. Then levels = {g: level(g) for g in drivers}." },

    { id: "2-15", world: 2, lesson: 10, title: "Maze Router", kind: "maze", list: "grid", show: "path",
      brief: "<b>World boss.</b> Connect pin S to pin T with the shortest possible wire. <code>grid</code> is a list of strings: <code>\".\"</code> is free and <code>\"#\"</code> is blocked. <code>start</code> and <code>goal</code> are squares, <code>(row, column)</code>, and the wire may go up, down, left and right. Put the route in <code>path</code>, a list of squares from <code>start</code> to <code>goal</code> with both included, and its number of steps in <code>length</code>. If the two pins cannot be joined, <code>path</code> is <code>[]</code> and <code>length</code> is <code>-1</code>. Print <code>length</code>. Any shortest route will do. Hidden tests route five other dies.",
      variants: [{"grid": "[\"..............\", \".####..######.\", \".#........##..\", \".#.####......#\", \"...#..#.####..\", \".###..#.#..#..\", \"......#....#..\", \".####.####....\", \"......#.......\"]", "start": "(2, 5)", "goal": "(8, 13)"}, {"grid": "[\"....#.....\", \".##.#.###.\", \".#..#...#.\", \".#.####.#.\", \".#......#.\", \".########.\", \"..........\"]", "start": "(2, 2)", "goal": "(2, 9)"}, {"grid": "[\"....#....\", \"....#....\", \"....#....\", \"#####....\", \".........\"]", "start": "(0, 0)", "goal": "(4, 8)"}, {"grid": "[\"..............\", \"..............\", \"..............\", \"..............\", \"..............\", \"..............\", \"..............\", \"..............\", \"..............\"]", "start": "(0, 0)", "goal": "(8, 13)"}, {"grid": "[\".......\", \"######.\", \".......\", \".######\", \".......\"]", "start": "(0, 0)", "goal": "(4, 6)"}, {"grid": "[\".......\"]", "start": "(0, 6)", "goal": "(0, 0)"}],
      start: "from collections import deque\n# grid, start and goal are already set. A square is (row, column).\n",
      par: 16,
      checks: [{ t: "var", name: "length", values: [14, 19, -1, 21, 22, 6], why: "The shortest route's number of steps (one less than the number of squares in path), or -1 if there is no route." },
        { t: "route", name: "path", length: "length" },
        { t: "printed", text: "{length}" }],
      hint: "came = {start: None} and q = deque([start]). While q: r, c = q.popleft(); for each of the four neighbours that is on the grid, is \".\" and is not in came: came[it] = (r, c) and append it to q. Afterwards, if goal is in came, follow came back from goal to None, collecting squares, and reverse the list. length = len(path) - 1 is right even when path is empty." },

    { id: "3-1", world: 3, lesson: 11, title: "Log miner", kind: "files", show: "times",
      brief: "Ground floor of the Tape-out Tower. A simulation has left its log in a file called <code>sim.log</code>. Each line has a kind of message, a time in ns and some text. Open the file, and put the times of the <code>ERROR</code> messages, as integers, in a list <code>times</code>. Only lines whose <b>first word</b> is exactly <code>ERROR</code> count. Then print <code>3 errors</code> (with the right number). Hidden tests use other logs; some have blank lines.",
      variants: [{"$files": {"sim.log": "INFO 0 reset released\nINFO 120 first write\nERROR 340 fifo overflow\nINFO 350 no ERROR for a while\nERROR 910 bad parity on byte 7\nWARN 915 retry\nERROR 1200 timeout\nINFO 1300 done\n"}}, {"$files": {"sim.log": "INFO 0 reset released\n\nINFO 55 looking for an ERROR\nWARN 60 ERROR 70 was expected here\nINFO 80 done\n"}}, {"$files": {"sim.log": "ERROR 5 clock stopped"}}, {"$files": {"sim.log": "INFO 0 start\nERRORS so far: 0\nERROR 42 x on the bus\nERRORS so far: 1\n\nERROR 42 x on the bus\nERRORS so far: 2\n"}}],
      start: "# The file sim.log is in the same folder as your program.\n",
      par: 6,
      checks: [{ t: "var", name: "times", values: ["[340, 910, 1200]", "[]", "[5]", "[42, 42]"], why: "Take the second word of each line that starts with ERROR and a space, and make it an int." },
        { t: "expect", name: "n", values: [3, 0, 1, 2] }, { t: "printed", text: "{n} errors" }],
      hint: "times = [], then: with open(\"sim.log\") as f: and, indented under it, for line in f:. If line.startswith(\"ERROR \"), with a space after the R, then append int(line.split()[1]). At the end, print(len(times), \"errors\")." },

    { id: "3-2", world: 3, lesson: 11, title: "Broken meter", kind: "files", show: "mean",
      brief: "First floor. A voltmeter writes one reading on each line of <code>readings.txt</code>, but it is faulty, and some lines hold rubbish instead of a number. Put the mean of the good readings, rounded to 3 decimal places, in <code>mean</code>, or 0 if there are none. Put the number of lines that <code>float()</code> cannot read in <code>bad</code> (a blank line is one of them). Then print <code>3 bad readings</code>. Do not guess which lines are rubbish: try each one, and catch the <code>ValueError</code>.",
      variants: [{"$files": {"readings.txt": "1.82\n1.79\nERR\n1.80\n\n1.85\nover\n1.81\n"}}, {"$files": {"readings.txt": "3.3\n3.3\n"}}, {"$files": {"readings.txt": "--\nERR\n"}}, {"$files": {"readings.txt": "-0.5\n1e-3\n2,5\n0.25\n1.2 V\n"}}],
      start: "# The file readings.txt is in the same folder as your program.\n",
      par: 10,
      checks: [{ t: "src", re: "except\\s*\\(?\\s*ValueError", msg: "Catch the error by name: except ValueError. A bare except would hide your own mistakes as well." },
        { t: "var", name: "mean", values: [1.814, 3.3, 0, -0.083], why: "The sum of the good readings divided by how many there are, rounded with round(x, 3); 0 if there are none." },
        { t: "var", name: "bad", values: [3, 0, 2, 2], why: "Add 1 each time float(line) raises ValueError." },
        { t: "printed", text: "{bad} bad readings" }],
      hint: "Keep a list good and a counter bad. For each line: try: good.append(float(line)), then except ValueError: bad += 1. Afterwards mean = round(sum(good) / len(good), 3) if good else 0." },

    { id: "3-3", world: 3, lesson: 11, title: "Paper trail", kind: "files", show: "",
      brief: "Second floor. The regression writes <code>results.csv</code>, with a header line naming the columns; the manager wants JSON. Write a file <code>summary.json</code> holding an object with two keys: <code>\"tests\"</code>, the number of rows, and <code>\"failed\"</code>, a list of the <code>test</code> names whose <code>status</code> is <code>FAIL</code>, in file order. Beware: a test's name may contain a comma, and the columns may be in another order. If there is no <code>results.csv</code> at all, do not crash: write a summary with 0 tests and no failures.",
      variants: [{"$files": {"results.csv": "test,status,ms\nsmoke,PASS,12\n\"fifo, full\",FAIL,212\nuart_tx,PASS,41\n\"spi, mode 3\",FAIL,57\n"}}, {"$files": {"results.csv": "test,status,ms\n"}}, {"$files": {}}, {"$files": {"results.csv": "ms,status,test\n9,FAIL,FAIL_safe\n7,PASS,\"a, b, FAIL\"\n"}}],
      start: "import csv, json\n",
      par: 9,
      checks: [{ t: "json", name: "summary.json", values: [{"tests": 4, "failed": ["fifo, full", "spi, mode 3"]}, {"tests": 0, "failed": []}, {"tests": 0, "failed": []}, {"tests": 2, "failed": ["FAIL_safe"]}] }],
      hint: "In a try: with open(\"results.csv\", newline=\"\") as f: rows = list(csv.DictReader(f)). Then except FileNotFoundError: rows = []. Each row is a dict, so row[\"status\"] works whatever the column order. Finally, with open(\"summary.json\", \"w\") as f: json.dump({...}, f)." },

    { id: "3-4", world: 3, lesson: 12, title: "Gate builder", kind: "gates", show: "table",
      brief: "Third floor. The gate machine makes everything out of NANDs. Write a class <code>Nand</code>: <code>Nand()</code> makes a gate, its method <code>out(a, b)</code> returns 0 if both inputs are 1 and otherwise 1, and its attribute <code>uses</code> counts how often <b>that</b> gate's <code>out</code> has been called. Then write a class <code>Xor</code>. Each <code>Xor</code> object owns a list <code>gates</code> of four <code>Nand</code> objects of its own, and its <code>out(a, b)</code> works out the exclusive OR with them, joined as in the drawing, using each one once. The tower makes two <code>Xor</code> objects, and uses only one of them.",
      start: "class Nand:\n    def __init__(self):\n        self.uses = 0\n",
      par: 13, after: "def _t4():\n    g = globals()\n    if not isinstance(g.get('Nand'), type) or not isinstance(g.get('Xor'), type):\n        return 'write the classes Nand and Xor', '', ''\n    x, y = Xor(), Xor()\n    t = [x.out(a, b) for a in (0, 1) for b in (0, 1)]\n    ok = all(isinstance(k, Nand) for k in x.gates)\n    return t, [k.uses for k in x.gates] if ok else 'gates must hold Nand objects', [k.uses for k in y.gates]\ntable, used, unused = _t4()",
      checks: [{ t: "var", name: "table", values: ["[0, 1, 1, 0]"], why: "Those are the outputs of an Xor object for inputs 00, 01, 10 and 11." },
        { t: "var", name: "used", values: ["[4, 4, 4, 4]"], why: "Those are the uses of the first Xor's four gates after four calls of its out()." },
        { t: "var", name: "unused", values: ["[0, 0, 0, 0]"], why: "The second Xor has never been used. Are the gates made in __init__, one set for each object?" }],
      hint: "In Nand.out: self.uses += 1, then return 0 if a and b else 1. In Xor.__init__: self.gates = [Nand(), Nand(), Nand(), Nand()]. In Xor.out: p, q, r, s = self.gates, then n = p.out(a, b), and return s.out(q.out(a, n), r.out(b, n))." },

    { id: "3-5", world: 3, lesson: 12, title: "Family business", kind: "floor", list: "data", show: "total",
      brief: "Fourth floor. The floorplanner knows only ordinary cells, which are all 2 units high: the class <code>Cell</code> is written for you. Add two subclasses. A <code>Macro</code> is made with a name, a width <b>and a height</b>, and its area is width times height. A <code>Filler</code> is made like a <code>Cell</code>, but its area counts as 0. Then turn <code>data</code>, a list of tuples such as <code>(\"macro\", \"ram\", 12, 6)</code> and <code>(\"cell\", \"u1\", 3)</code>, into a list <code>block</code> of objects of the right classes, in the same order. Add up their areas in <code>total</code>, and print it. Hidden tests use other blocks.",
      variants: [{"data": "[(\"cell\", \"u1\", 3), (\"cell\", \"u2\", 5), (\"macro\", \"ram\", 12, 6), (\"filler\", \"f1\", 2), (\"cell\", \"u3\", 4)]"}, {"data": "[(\"macro\", \"rom\", 4, 4), (\"cell\", \"big\", 9), (\"filler\", \"f1\", 30)]"}, {"data": "[(\"filler\", \"f1\", 1), (\"filler\", \"f2\", 8)]"}, {"data": "[(\"cell\", \"a\", 1), (\"macro\", \"m1\", 2, 10), (\"macro\", \"m2\", 5, 3), (\"cell\", \"b\", 7), (\"cell\", \"c\", 2)]"}],
      start: "class Cell:\n    def __init__(self, name, width):\n        self.name, self.width = name, width\n    def area(self):\n        return self.width * 2\n\n# data is already set. Write Macro and Filler here, then make block.\n",
      par: 18, after: "def _t5():\n    g = globals()\n    if not isinstance(g.get('block'), list): return 'make the list block', ''\n    fam = all(isinstance(x, Cell) for x in block) and all(isinstance(g.get(c), type) and Cell in g[c].__bases__ for c in ('Macro', 'Filler'))\n    return [type(x).__name__ for x in block] if fam else 'Macro and Filler must inherit from Cell', [x.area() for x in block]\nkinds, areas = _t5()",
      checks: [{ t: "src", re: "super\\s*\\(\\s*\\)\\s*\\.\\s*__init__", msg: "Let Cell do its part: call super().__init__(name, width) in Macro's __init__." },
        { t: "var", name: "kinds", values: ["['Cell', 'Cell', 'Macro', 'Filler', 'Cell']", "['Macro', 'Cell', 'Filler']", "['Filler', 'Filler']", "['Cell', 'Macro', 'Macro', 'Cell', 'Cell']"], why: "Those are the classes of the objects in block." },
        { t: "var", name: "areas", values: ["[6, 10, 72, 0, 8]", "[16, 18, 0]", "[0, 0]", "[2, 20, 15, 14, 4]"], why: "Those are the areas of the objects in block, from their own area() methods." },
        { t: "var", name: "total", values: [96, 34, 0, 55], why: "The sum of x.area() for every x in block." },
        { t: "printed", text: "{total}" }],
      hint: "class Macro(Cell): def __init__(self, name, width, height): super().__init__(name, width), then self.height = height; and def area(self): return self.width * self.height. A class is a value like any other, so KIND = {\"cell\": Cell, \"macro\": Macro, \"filler\": Filler} and block = [KIND[k](*rest) for k, *rest in data]." },

    { id: "3-6", world: 3, lesson: 13, title: "Endless stream", kind: "stream", show: "alarms",
      brief: "Fifth floor. A sensor sends <code>samples</code>: an iterator that <b>never ends</b>. Write a <b>generator</b> function <code>over(source, limit)</code> that yields a tuple <code>(position, value)</code> for each value in <code>source</code> that is greater than <code>limit</code>. Positions count from 0. Then put the first three that <code>over(samples, limit)</code> gives in a list <code>alarms</code>, and take <b>not one sample more</b> than that needs: every sample you take is gone, and the next floor wants the rest. Hidden tests use other streams.",
      variants: [{"limit": 80, "feed": "[41, 55, 83, 62, 80, 91, 77, 85, 60, 95]"}, {"limit": 50, "feed": "[10, 20, 30, 40, 51]"}, {"limit": 5, "feed": "[6]"}, {"limit": 70, "feed": "[12, 69, 70, 71, 33, 90, 8, 64, 2, 15, 44]"}],
      start: "from itertools import islice\n# samples and limit are already set.\n",
      par: 6, post: "class _Samples:\n    def __init__(self, feed): self.feed, self.n = feed, 0\n    def __iter__(self): return self\n    def __next__(self):\n        if self.n >= 300: raise RuntimeError('the tower is flooded: you took 300 samples, and the stream never ends')\n        v = self.feed[self.n % len(self.feed)]\n        if self.n < 29: _emit('take', self.n, v)\n        self.n += 1\n        return v\nsamples = _feed = _Samples(feed)\ndel feed",
      after: "taken = _feed.n\ndef _t6():\n    f = globals().get('over')\n    if not callable(f): return 'write a generator function called over'\n    g = f(iter([7, 3, 9, 8]), 7)\n    if not hasattr(g, '__next__'): return 'over() gave a ' + type(g).__name__ + ', not a generator'\n    return repr(list(g))\ntrial = _t6()",
      checks: [{ t: "src", re: "\\byield\\b", msg: "Make over() a generator: use yield." },
        { t: "var", name: "trial", values: ["[(2, 9), (3, 8)]"], why: "That is what list(over(iter([7, 3, 9, 8]), 7)) gives. The position is that in source, and 7 is not greater than 7." },
        { t: "var", name: "alarms", values: ["[(2, 83), (5, 91), (7, 85)]", "[(4, 51), (9, 51), (14, 51)]", "[(0, 6), (1, 6), (2, 6)]", "[(3, 71), (5, 90), (14, 71)]"], why: "A list of the first three tuples that over(samples, limit) yields." },
        { t: "var", name: "taken", values: [8, 15, 3, 15], why: "That is how many samples your program took. Stop at the third alarm, before the loop asks for another." }],
      hint: "def over(source, limit): for i, v in enumerate(source): if v > limit: yield i, v. enumerate() is lazy, so it is safe here. Then alarms = list(islice(over(samples, limit), 3)), which stops as soon as it has three." },

    { id: "3-7", world: 3, lesson: 13, title: "Stubborn probe", kind: "probe", show: "readings",
      brief: "Sixth floor. A prober measures test sites: <code>touch(site)</code> returns a voltage, but with a dirty contact it raises <code>ContactError</code>, and another touch may work. Write a <b>decorator</b> <code>stubborn</code>. A function decorated with it, if it raises <code>ContactError</code>, is called again, up to <b>three calls in all</b>; if the third fails too, its <code>ContactError</code> reaches the caller. It must work on any function, with any arguments, and keep the function's name. Then make a list <code>readings</code>, with one item for each of the <code>sites</code>: the result of <code>measure(site)</code>, or <code>None</code> if that raises <code>ContactError</code>.",
      variants: [{"contacts": "[[\"A1\", 0, 1.21], [\"A2\", 2, 1.19], [\"B1\", 1, 1.24], [\"B2\", 5, 1.3], [\"C1\", 0, 1.2]]"}, {"contacts": "[[\"A1\", 0, 0.9], [\"A2\", 0, 0.8]]"}, {"contacts": "[[\"X1\", 3, 1.1], [\"X2\", 2, 1.0], [\"X3\", 9, 1.4]]"}, {"contacts": "[[\"P\", 4, 0.0], [\"Q\", 1, 0.0]]"}],
      start: "import functools\n# sites, touch() and ContactError are already set. Write stubborn here:\n\n\n@stubborn\ndef measure(site):\n    return touch(site)\n",
      par: 20, post: "class ContactError(Exception): pass\n_C = {n: [f, v, 0] for n, f, v in contacts}\nsites = list(_C)\ndel contacts\ndef touch(site):\n    c = _C[site]\n    c[2] += 1\n    if c[2] <= c[0]:\n        if c[2] <= 6: _emit('touch', site, None)\n        raise ContactError('no contact at ' + site)\n    if c[2] <= 6: _emit('touch', site, c[1])\n    return c[1]",
      after: "tries = [c[2] for c in _C.values()]\ndef _t7():\n    g = globals()\n    s, m = g.get('stubborn'), g.get('measure')\n    if not callable(s) or not callable(m): return 'write stubborn and measure', '', ''\n    log = []\n    @s\n    def probe_twice(a, b=0):\n        log.append(1)\n        if len(log) < 3: raise ContactError('x')\n        return a - b\n    try: r = probe_twice(9, b=4)\n    except Exception as e: r = type(e).__name__\n    @s\n    def broken(): raise ContactError('still no contact')\n    try: t = 'gave ' + repr(broken())\n    except Exception as e: t = type(e).__name__ + ': ' + str(e)\n    return getattr(m, '__name__', '?'), r, t\nname, trial, hopeless = _t7()",
      checks: [{ t: "var", name: "trial", values: [5], why: "That is what a decorated function gave for (9, b=4), after failing twice. Does the wrapper take *args and **kwargs, and return the result?" },
        { t: "var", name: "hopeless", values: ["ContactError: still no contact"], why: "That is what happened with a function that fails every time." },
        { t: "var", name: "name", values: ["measure"], why: "That is measure.__name__. Put @functools.wraps(f) on the wrapper." },
        { t: "var", name: "readings", values: ["[1.21, 1.19, 1.24, None, 1.2]", "[0.9, 0.8]", "[None, 1.0, None]", "[None, 0.0]"], why: "One item for each site, in order: a voltage, or None." },
        { t: "var", name: "tries", values: ["[1, 3, 2, 3, 1]", "[1, 1]", "[3, 3, 3]", "[3, 2]"], why: "That is how often each site was touched. Measure each site once, and let the decorator do the rest." }],
      hint: "def stubborn(f): @functools.wraps(f), def wrapper(*args, **kwargs): for attempt in range(3): try: return f(*args, **kwargs), except ContactError: if attempt == 2: raise. After the loop's function, return wrapper. Then for each site: try: readings.append(measure(site)), except ContactError: readings.append(None)." },

    { id: "3-8", world: 3, lesson: 14, title: "Pattern hunter", kind: "hunt", show: "caught",
      brief: "Seventh floor. Labels come down a belt, and only real lot numbers may pass. A lot number has <b>one capital letter</b>, <b>one or two digits</b>, a <b>hyphen</b> and <b>four digits</b>. It may end there, or go on with <b>.W</b> and <b>two digits</b>, the wafer number. Put a regular expression in a variable <code>pattern</code>, with a group named <code>wafer</code> around the two digits of the wafer number. The tower uses <code>re.fullmatch(pattern, label)</code> on each label. Hidden tests use other labels, so describe the lot numbers; do not list them.",
      variants: [{"labels": "[\"N7-0412.W03\", \"T28-1190\", \"n7-0412\", \"K65-412\", \"A5-20261\", \"N7-0412.W3\", \"R16-0007.W25\", \"N7_0412\", \"M130-0412\"]"}, {"labels": "[\"B4-0000\", \"B4-0000xW11\", \"AB4-0000\", \"B4-0000.W\", \"B40-9999.W00\", \"B4-0000.W111\", \"-0000\", \" B4-0000\"]"}, {"labels": "[\"x\", \"Q9-1234.w05\"]"}, {"labels": "[\"Z1-1111.W11\", \"Z1-1111.W11.W12\", \"Z11-1111\", \"Z-1111\", \"Z1-11a1\", \"Z1 -1111.W11\"]"}],
      start: "# labels is already set, if you want to try your pattern on it.\npattern = r\"\"\n",
      par: 1, post: "_labels = list(labels)",
      after: "def _t8():\n    import re\n    p = globals().get('pattern')\n    if not isinstance(p, (str, re.Pattern)): return 'put the pattern, a string, in a variable called pattern', ''\n    try: p = re.compile(p)\n    except re.error as e: return 'Python cannot read the pattern: ' + str(e), ''\n    ms = [m for m in map(p.fullmatch, _labels) if m]\n    return [m[0] for m in ms], [m['wafer'] for m in ms] if 'wafer' in p.groupindex else 'there is no group called wafer'\ncaught, wafers = _t8()",
      checks: [{ t: "var", name: "caught", values: ["['N7-0412.W03', 'T28-1190', 'R16-0007.W25']", "['B4-0000', 'B40-9999.W00']", "[]", "['Z1-1111.W11', 'Z11-1111']"], why: "Those are the labels that your pattern matches from end to end." },
        { t: "var", name: "wafers", values: ["['03', None, '25']", "[None, '00']", "[]", "['11', None]"], why: "That is the group wafer of each label caught: two digits, or None when there is no wafer number." }],
      hint: "[A-Z] is one capital letter, \\d{1,2} one or two digits, \\d{4} four. A dot must be written \\. or it matches anything. An optional part is (...)? and a named group is (?P<wafer>...). So: r\"[A-Z]\\d{1,2}-\\d{4}(\\.W(?P<wafer>\\d\\d))?\"" },

    { id: "3-9", world: 3, lesson: 14, title: "Slack line", kind: "files", show: "fails",
      brief: "Eighth floor. The timing tool has left a report in <code>sta.rpt</code>. Each path in it has a line <code>Endpoint: name (...)</code> and, some lines later, its slack and <code>MET</code> or <code>VIOLATED</code>. Make a list <code>fails</code> of tuples <code>(endpoint, slack)</code> for the <b>violated</b> paths only, the worst (most negative) first, with the slack as a <code>float</code>. Then print <code>2 violations</code> (with the right number). Hidden tests use other reports; one begins with comments.",
      variants: [{"$files": {"sta.rpt": "Startpoint: a_reg (flip-flop clocked by clk)\nEndpoint: acc_reg[18] (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n  -0.806   slack (VIOLATED)\n\nStartpoint: a_reg (flip-flop clocked by clk)\nEndpoint: acc_reg[4] (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n   5.377   slack (MET)\n\nStartpoint: a_reg (flip-flop clocked by clk)\nEndpoint: sat (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n  -0.893   slack (VIOLATED)\n\nStartpoint: a_reg (flip-flop clocked by clk)\nEndpoint: en_q_reg (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n   0.699   slack (MET)\n"}}, {"$files": {"sta.rpt": "Startpoint: a_reg (flip-flop clocked by clk)\nEndpoint: q (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n   0.000   slack (MET)\n\nStartpoint: a_reg (flip-flop clocked by clk)\nEndpoint: u1/u2/d_reg[3] (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n  12.500   slack (MET)\n"}}, {"$files": {"sta.rpt": "# slack (VIOLATED) means that the path is too slow\n# Endpoint: where a path ends\nStartpoint: a_reg (flip-flop clocked by clk)\nEndpoint: top/fifo/wr_ptr[0] (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n  -0.001   slack (VIOLATED)\n"}}, {"$files": {"sta.rpt": "Startpoint: a_reg (flip-flop clocked by clk)\nEndpoint: x[1] (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n  -2.000   slack (VIOLATED)\n\nStartpoint: a_reg (flip-flop clocked by clk)\nEndpoint: y (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n   3.250   slack (MET)\n\nStartpoint: a_reg (flip-flop clocked by clk)\nEndpoint: x[2] (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n  -10.125   slack (VIOLATED)\n\nStartpoint: a_reg (flip-flop clocked by clk)\nEndpoint: out (flip-flop clocked by clk)\nPath Type: max\n  7.669   data arrival time\n  -0.500   slack (VIOLATED)\n"}}],
      start: "import re\n# The file sta.rpt is in the same folder as your program.\n",
      par: 10,
      checks: [{ t: "src", re: "\\bre\\s*\\.", msg: "Use a function of the re module." },
        { t: "var", name: "fails", values: ["[('sat', -0.893), ('acc_reg[18]', -0.806)]", "[]", "[('top/fifo/wr_ptr[0]', -0.001)]", "[('x[2]', -10.125), ('x[1]', -2.0), ('out', -0.5)]"], why: "Remember the name on each Endpoint line until its slack line comes." },
        { t: "expect", name: "n", values: [2, 0, 1, 3] }, { t: "printed", text: "{n} violations" }],
      hint: "Go line by line. if m := re.match(r\"Endpoint: (\\S+)\", line): end = m[1]. Then if m := re.match(r\"\\s*(-\\S+)\\s+slack\", line): append (end, float(m[1])). A violated path has a negative slack, so ask for the minus sign; re.match looks only at the start of the line, so the comments do no harm. Sort with fails.sort(key=lambda f: f[1])." }
  ],

  // the commands Bit Bot understands, shown in the game's reference panel
  api: [
    ["move()", "roll one square forward"],
    ["turn_left()", "turn a quarter turn to the left, on the spot"],
    ["turn_right()", "turn a quarter turn to the right, on the spot"],
    ["probe()", "touch the square below with the probe needle; gives True on a pad"],
    ["say(text)", "show text in a speech bubble"],
    ["print(...)", "ordinary Python print: goes to the console"]
  ]
};
