/* Python Arcade levels. A level is playable when its lesson is published (page set in python-course.js).
   grid: w, h, bot [x, y, dir] (dir E S W N; x to the right, y down), pads [[x, y]], blocks [[x, y]] (keep-out)
   checks: {t:"printed", text} a printed line equals text · {t:"pads"} every pad probed ·
           {t:"at", x, y} Bit Bot ends there · {t:"said", text}
   par: the line limit for the second star (lines that are not blank and not comments). */
window.ARCADE = {
  worlds: [
    { n: 1, name: "Power-on Island", color: "#1f9d6b", phase: "Basics (P01–P05)" },
    { n: 2, name: "Wafer Works", color: "#3776ab", phase: "Data structures (P06–P10)" },
    { n: 3, name: "Tape-out Tower", color: "#c27a00", phase: "Writing real programs (P11–P15)" },
    { n: 4, name: "Silicon Summit", color: "#be185d", phase: "Advanced (P16–P20)" }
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
    { id: "1-8", world: 1, lesson: 3, title: "Signal decoder" },
    { id: "1-9", world: 1, lesson: 3, title: "Label every pad" },
    { id: "1-10", world: 1, lesson: 4, title: "Probe the top row" },
    { id: "1-11", world: 1, lesson: 4, title: "Around the core" },
    { id: "1-12", world: 1, lesson: 4, title: "Find the pad" },
    { id: "1-13", world: 1, lesson: 5, title: "Routines" },
    { id: "1-14", world: 1, lesson: 5, title: "Spiral in" },
    { id: "1-15", world: 1, lesson: 5, title: "Boss: the full pad ring" }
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
