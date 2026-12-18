/* Python course: single source of truth for python/index.html and the "Python" menu in shell.js.
   When a lesson page is built, set its `page` (relative to the site root), e.g. "python/p01-first-steps.html". */
window.PYCOURSE = {
  phases: [
    {
      id: "basics", title: "Basics", world: 1,
      blurb: "Write and run your first programs: values, text, decisions, loops and functions.",
      lessons: [
        { n: 1, title: "First steps", page: "python/p01-first-steps.html",
          topics: ["Features of Python and where it is used", "Installing Python, IDEs and pip", "The interactive shell (REPL)", "Scripts and running them", "print() and input()", "Comments", "Reading an error message"],
          lab: "A script that greets the user and prints a chip's name, node and die size",
          arcade: "Power-on: wake Bit Bot with its first commands" },
        { n: 2, title: "Numbers, variables and operators", page: "python/p02-numbers-variables.html",
          topics: ["int, float, bool", "Variables and names", "+ − * / // % **", "Type conversion: implicit and explicit", "Bitwise & | ^ ~ << >>", "bin(), hex(), int(text, 2)", "Assignment, membership and identity operators", "Operator precedence"],
          lab: "A unit converter: nanometres, microns, picoseconds, megahertz; a register bit-field calculator",
          arcade: "Bit Flipper: set and clear register bits with expressions" },
        { n: 3, title: "Strings and text", page: "python/p03-strings.html",
          topics: ["Indexing and slicing", "String methods", "f-strings", "Format specs: {x:08b}, {x:#06x}, {t:.3f}", "Escape characters", "Immutability", "%-formatting and str.format()"],
          lab: "Print a truth table and a formatted timing summary",
          arcade: "Signal Decoder: turn bit strings into messages" },
        { n: 4, title: "Decisions and loops", page: "python/p04-decisions-loops.html",
          topics: ["Comparison and logical operators", "if / elif / else and nested conditions", "while", "for and range()", "break, continue, pass, else on loops", "Nested loops", "Primes, perfect numbers and text puzzles"],
          lab: "A number-guessing game; generate every input pattern of a 4-input gate",
          arcade: "Probe Station: steer Bit Bot across the die with loops" },
        { n: 5, title: "Functions", page: "python/p05-functions.html",
          topics: ["def and return", "Positional, keyword, default and variable-length arguments", "Scope: local and global", "Docstrings", "Recursion", "lambda, map, filter, reduce", "Modules: math, random, datetime", "Your own modules and packages"],
          lab: "A library of small helpers: parity, Gray code, two's complement",
          arcade: "Reusable Routines: solve big mazes with your own functions" }
      ]
    },
    {
      id: "ds", title: "Data structures", world: 2,
      blurb: "Hold and organise data: lists, dictionaries, sets, stacks, queues, trees and graphs, and how fast each one is.",
      lessons: [
        { n: 6, title: "Lists and tuples", page: "python/p06-lists-tuples.html",
          topics: ["Creating, indexing, slicing", "append, insert, pop, remove and other methods", "Sorting with key=", "List comprehensions", "Tuples: properties, unpacking, count() and index()", "Iterating with enumerate() and zip()", "Aliasing versus copying"],
          lab: "A wafer report: mean, median, fastest dies, outliers and a histogram of measured delays, without changing the data",
          arcade: "Wafer Sorter: bin dies by test result" },
        { n: 7, title: "Dictionaries and sets", page: "python/p07-dicts-sets.html",
          topics: ["Keys and values", "get(), setdefault(), items(), update(), pop()", "Dictionary comprehensions", "Iterating over keys, values and items", "Counting with dicts and Counter", "Nested dicts", "Sets: add, remove, union, intersection, difference", "Lists versus sets: how fast is searching?"],
          lab: "A tiny netlist as a dict: fan-out of every net, nets with no driver",
          arcade: "Netlist Librarian: find the busiest net" },
        { n: 8, title: "Stacks, queues and heaps", page: "python/p08-stacks-queues-heaps.html",
          topics: ["A list as a stack", "collections.deque as a queue", "heapq: a priority queue", "bisect", "Big-O: why it matters", "Timing your own code"],
          lab: "Check bracket balance in a Verilog file; schedule jobs by priority",
          arcade: "Job Scheduler: keep the licence queue moving" },
        { n: 9, title: "Searching, sorting and recursion", page: "python/p09-search-sort-recursion.html",
          topics: ["Linear and binary search", "Selection, insertion and merge sort", "Recursion done properly", "Comparing algorithms by measurement", "sorted() and its guarantees"],
          lab: "Race four sorting algorithms and plot their running times",
          arcade: "Sort Race: beat the clock with the right algorithm" },
        { n: 10, title: "Linked lists, trees and graphs", page: "python/p10-lists-trees-graphs.html",
          topics: ["Nodes and references", "Linked lists", "Binary search trees", "Graphs as adjacency lists", "BFS and DFS", "Topological sort"],
          lab: "Levelise a gate netlist with a topological sort; route on a grid with breadth-first search",
          arcade: "Maze Router: connect pins around blockages (world boss)" }
      ]
    },
    {
      id: "real", title: "Writing real programs", world: 3,
      blurb: "Programs that read files, survive bad input, are organised into classes and modules, and run from the command line.",
      lessons: [
        { n: 11, title: "Files and exceptions", page: "python/p11-files-exceptions.html",
          topics: ["open() and with", "File modes: r, w, a, x, b", "read(), readline(), readlines(), write(), seek()", "Reading, writing and appending", "CSV and JSON files", "pathlib", "try / except / else / finally", "Built-in exceptions", "Raising your own errors", "Running a module as a script: __name__"],
          lab: "Count the lines, words and characters of a text file and list its longest words; read a CSV of test results and write a JSON summary",
          arcade: "Log Miner: dig the failures out of a simulation log" },
        { n: 12, title: "Object-oriented Python", page: "python/p12-classes-objects.html",
          topics: ["Classes, objects, attributes and methods", "The constructor __init__ and self", "Inheritance: single, multiple, multilevel, hierarchical", "Method overriding and super()", "Method overloading in Python", "Encapsulation: private attributes and properties", "Polymorphism", "Special methods and dataclasses"],
          lab: "Gate, Net and Circuit classes that evaluate a small circuit; a basic calculator built from classes",
          arcade: "Gate Builder: assemble working logic from your own classes" },
        { n: 13, title: "Iterators, generators and decorators", page: "python/p13-iterators-generators-decorators.html",
          topics: ["The iterator protocol", "Generators and yield", "Generator expressions", "itertools and functools", "Decorators", "Context managers"],
          lab: "A lazy reader for huge log files; a @timed decorator",
          arcade: "Endless Stream: process data that never fits in memory" },
        { n: 14, title: "Regular expressions and parsing", page: "python/p14-regular-expressions.html",
          topics: ["re.search, match, findall", "Groups and named groups", "Greedy and lazy", "Compiling patterns", "Parsing a timing report", "When a parser beats a regex"],
          lab: "Extract worst slack and failing paths from an OpenSTA report; list a Verilog module's ports",
          arcade: "Pattern Hunter: catch every match, and nothing else" },
        { n: 15, title: "Command-line tools and environments", page: "python/p15-command-line-tools.html",
          topics: ["argparse", "subprocess: running other tools", "logging", "Virtual environments and pip", "Project layout", "Packaging a script"],
          lab: "A regression runner that runs Icarus on every test and prints a pass/fail table; a file organiser that sorts a folder by file type",
          arcade: "Automation Factory: chain tools into one command (world boss)" }
      ]
    },
    {
      id: "adv", title: "Advanced Python for engineers", world: 4,
      blurb: "Numbers, matrices and data analysis, Python on real hardware, tested and fast code, verification with Python, and a final project.",
      lessons: [
        { n: 16, title: "NumPy, SciPy and Matplotlib", page: "python/p16-numpy-scipy-matplotlib.html",
          topics: ["Arrays, dtypes and random matrices", "Matrix add, subtract, multiply (@)", "Solving linear equations: inv() and solve()", "Vectorising a loop", "Plotting waveforms and data read from a file", "Histograms", "Curve fitting with polyfit", "scipy.stats: do two data sets have the same mean?", "FFT of a sampled signal"],
          lab: "Solve the node voltages of a resistor network with matrices; fit a line through measured delay against load; plot an ngspice transient and measure its rise time",
          arcade: "Vector Sprint: replace slow loops with array maths" },
        { n: 17, title: "Data analysis with pandas", page: "python/p17-pandas.html",
          topics: ["Series and DataFrame", "Reading CSV and Excel files", "Selecting and filtering rows", "Cleaning missing values", "groupby and summary statistics", "Plotting from a DataFrame", "Jupyter notebooks"],
          lab: "Analyse a wafer-test CSV: yield per wafer and per bin, the worst dies, and a report with plots",
          arcade: "Yield Analyst: answer questions about a whole lot of wafers" },
        { n: 18, title: "Python on a Raspberry Pi: GPIO and sensors", page: null,
          topics: ["Installing Raspberry Pi OS: Imager or an image file", "First boot, SSH and Thonny", "GPIO pins and the gpiozero library", "Blinking an LED", "PWM: setting LED brightness from 0 to 100", "Reading a DHT11/DHT22 temperature and humidity sensor", "Logging sensor data to CSV"],
          lab: "Blink and dim an LED, then log temperature and humidity every few seconds and plot the log",
          arcade: "Pin Controller: drive the virtual GPIO header" },
        { n: 19, title: "Testing and code quality", page: null,
          topics: ["pytest", "Fixtures and parametrised tests", "Type hints and mypy", "Formatting and linting with ruff", "Code review habits", "Continuous integration"],
          lab: "Add tests, types and CI to the regression runner",
          arcade: "Bug Hunt: find the bug the tests miss" },
        { n: 20, title: "Performance and concurrency", page: null,
          topics: ["Profiling with cProfile", "Choosing the right data structure", "multiprocessing for many simulations", "threads and the GIL", "asyncio basics"],
          lab: "Run 100 simulations in parallel and measure the speed-up",
          arcade: "Overclock: make it ten times faster" },
        { n: 21, title: "Python for verification", page: "python/p21-verification.html",
          topics: ["Why Python testbenches", "cocotb: coroutines and triggers", "Driving and checking a DUT", "A Python reference model", "Randomised tests", "Coverage"],
          lab: "Check the D10 FIFO with a Python reference model and cocotb, cover 12 request and occupancy combinations and catch four RTL defects",
          arcade: "Verification Arena · find the first incorrect FIFO count" },
        { n: 22, title: "Final project: a logic simulator", page: null,
          topics: ["Reading a gate-level netlist", "Event-driven simulation", "Static timing analysis on a DAG", "A command-line interface", "Tests and documentation"],
          lab: "Build pysim: simulate and time a small netlist, checked against Icarus and OpenSTA",
          arcade: "Silicon Summit: the final challenge" }
      ]
    }
  ],

  // The Python Arcade: one world per phase. Levels are unlocked by the lessons above.
  worlds: [
    { n: 1, name: "Power-on Island", phase: "basics", color: "#1f9d6b", levels: 15,
      story: "Bit Bot has just been powered up on a test die. Give it commands, then loops and functions, to probe every pad.",
      skills: "print, variables, if, loops, functions" },
    { n: 2, name: "Wafer Works", phase: "ds", color: "#3776ab", levels: 15,
      story: "The fab line is jammed. Sort wafers, bin dies, schedule jobs, then route a net through a maze of blockages.",
      skills: "lists, tuples, dicts, sets, stacks, queues, searching, sorting, graphs" },
    { n: 3, name: "Tape-out Tower", phase: "real", color: "#c27a00", levels: 12,
      story: "Each floor of the tower is a broken tool. Read its files, parse its logs, rebuild it with classes and automate it.",
      skills: "files, errors, classes, generators, regex, command-line tools" },
    { n: 4, name: "Silicon Summit", phase: "adv", color: "#be185d", levels: 10,
      story: "Timed challenges and bug hunts on real engineering problems. Only tested, fast code reaches the top.",
      skills: "NumPy, SciPy, pandas, GPIO, testing, performance, verification" }
  ]
};
