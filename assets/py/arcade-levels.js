/* Python Arcade levels. A level is playable when its lesson is published (page set in python-course.js).
   grid: w, h, bot [x, y, dir] (dir E S W N; x to the right, y down), pads [[x, y]], blocks [[x, y]] (keep-out)
   checks: {t:"printed", text} a printed line equals text · {t:"pads"} every pad probed ·
           {t:"at", x, y} Bit Bot ends there · {t:"said", text}
   {t:"noextra"} probe() never ran on a square without a pad ·
   a variant's "$grid" replaces the level's grid for that run (hidden tests on other layouts).
   kind "wafer" (World 2): L.list names the data variable (a list of numbers, or a list of rows for a wafer map) and L.show
   the answer variable drawn on the board; lists come back from the run as their repr, so "var" checks compare that text.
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
      hint: "row.count(\"P\") counts in one row; sum([row.count(\"P\") for row in wafer]) counts the whole wafer. fails = [row.count(\"F\") for row in wafer], then fails.index(max(fails)). Print with f\"Yield: {yield_pct:.1f}%\"." }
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
