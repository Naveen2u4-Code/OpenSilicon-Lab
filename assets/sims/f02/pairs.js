/* F02 · SystemVerilog / VHDL pairs for the translator. Every pair was compiled with Icarus or Verilator and with GHDL. */
window.F02_PAIRS = [
 {
  "id": "module",
  "name": "Module and ports",
  "sv": "module and_gate (\n  input  logic       a,\n  input  logic [3:0] b,\n  output logic [3:0] y\n);\n  assign y = {4{a}} & b;\nendmodule",
  "vhdl": "library ieee;\nuse ieee.std_logic_1164.all;\n\nentity and_gate is\n  port (\n    a : in  std_logic;\n    b : in  std_logic_vector(3 downto 0);\n    y : out std_logic_vector(3 downto 0)\n  );\nend entity;\n\narchitecture rtl of and_gate is\nbegin\n  y <= b when a = '1' else \"0000\";\nend architecture;",
  "note": "One Verilog module becomes two things: an <b>entity</b> (the ports) and an <b>architecture</b> (the contents). Port declarations are separated by semicolons, with none after the last. Writing to a signal outside a process is the equivalent of <code>assign</code>."
 },
 {
  "id": "ff",
  "name": "Register with reset",
  "sv": "always_ff @(posedge clk)\n  if (rst) q <= '0;\n  else     q <= d;",
  "vhdl": "process (clk)\nbegin\n  if rising_edge(clk) then\n    if rst = '1' then\n      q <= (others => '0');\n    else\n      q <= d;\n    end if;\n  end if;\nend process;",
  "note": "The clock edge is an ordinary <code>if</code> inside the process. <code>(others =&gt; '0')</code> is the equivalent of <code>'0</code>: all bits zero, whatever the width. A condition must be a boolean, so write <code>rst = '1'</code>, not just <code>rst</code>."
 },
 {
  "id": "aff",
  "name": "Asynchronous reset",
  "sv": "always_ff @(posedge clk or posedge rst)\n  if (rst) q <= '0;\n  else     q <= d;",
  "vhdl": "process (clk, rst)\nbegin\n  if rst = '1' then\n    q <= (others => '0');\n  elsif rising_edge(clk) then\n    q <= d;\n  end if;\nend process;",
  "note": "The reset is tested before the clock edge, and is in the sensitivity list. Note the spelling: <code>elsif</code>, one word, no second e."
 },
 {
  "id": "counter",
  "name": "Counter",
  "sv": "logic [7:0] cnt;\nalways_ff @(posedge clk)\n  if (en) cnt <= cnt + 1'b1;\nassign q = cnt;",
  "vhdl": "signal cnt : unsigned(7 downto 0) := (others => '0');\nbegin\n\nprocess (clk)\nbegin\n  if rising_edge(clk) then\n    if en = '1' then\n      cnt <= cnt + 1;\n    end if;\n  end if;\nend process;\nq <= std_logic_vector(cnt);",
  "note": "<code>+</code> is not defined for <code>std_logic_vector</code>, because VHDL cannot know whether it is signed. Count in <code>unsigned</code>, and convert to <code>std_logic_vector</code> at the port. An <code>unsigned</code> wraps round at its width, as in Verilog."
 },
 {
  "id": "comb",
  "name": "Combinational block",
  "sv": "always_comb begin\n  y = a;              // default\n  if (sel) y = b;\nend",
  "vhdl": "process (all)\nbegin\n  y <= a;             -- default\n  if sel = '1' then\n    y <= b;\n  end if;\nend process;",
  "note": "<code>process (all)</code> is VHDL-2008's <code>always_comb</code>. Older code lists every input by hand. The default line prevents a latch in both languages. Two assignments to one signal in a process are fine: the last one wins."
 },
 {
  "id": "mux",
  "name": "Multiplexer",
  "sv": "assign y = sel ? b : a;\n\nalways_comb\n  case (op)\n    2'b00:   z = a;\n    2'b01:   z = b;\n    default: z = '0;\n  endcase",
  "vhdl": "y <= b when sel = '1' else a;\n\nwith op select z <=\n  a               when \"00\",\n  b               when \"01\",\n  (others => '0') when others;",
  "note": "<code>when ... else</code> is the conditional operator and <code>with ... select</code> the case, for use outside a process. VHDL insists that every choice is covered, and <code>std_logic</code> has nine values, so <code>when others</code> is nearly always needed."
 },
 {
  "id": "fsm",
  "name": "State machine",
  "sv": "typedef enum logic [1:0]\n  {IDLE, RUN, DONE} state_t;\nstate_t state;\n\nalways_ff @(posedge clk)\n  if (rst) state <= IDLE;\n  else case (state)\n    IDLE:    if (en) state <= RUN;\n    RUN:     state <= DONE;\n    default: state <= IDLE;\n  endcase",
  "vhdl": "type state_t is (IDLE, RUN, DONE);\nsignal state : state_t := IDLE;\nbegin\n\nprocess (clk)\nbegin\n  if rising_edge(clk) then\n    case state is\n      when IDLE =>\n        if en = '1' then\n          state <= RUN;\n        end if;\n      when RUN  => state <= DONE;\n      when DONE => state <= IDLE;\n    end case;\n    if rst = '1' then\n      state <= IDLE;\n    end if;\n  end if;\nend process;",
  "note": "An enumeration type has no bit pattern: the synthesis tool chooses one. Because all three names are covered, <code>when others</code> is not needed, and if you add a state later and forget it here, the compiler tells you."
 },
 {
  "id": "param",
  "name": "Parameters and instances",
  "sv": "module delay #(parameter int N = 8) (\n  input  logic clk,\n  input  logic [N-1:0] d,\n  output logic [N-1:0] q\n);\n  always_ff @(posedge clk) q <= d;\nendmodule\n\nmodule two (\n  input  logic clk,\n  input  logic [15:0] d,\n  output logic [15:0] q\n);\n  logic [15:0] m;\n  delay #(.N(16)) u1 (.clk(clk), .d(d), .q(m));\n  delay #(.N(16)) u2 (.clk(clk), .d(m), .q(q));\nendmodule",
  "vhdl": "library ieee;\nuse ieee.std_logic_1164.all;\nentity delay is\n  generic (N : positive := 8);\n  port (clk : in  std_logic;\n        d   : in  std_logic_vector(N - 1 downto 0);\n        q   : out std_logic_vector(N - 1 downto 0));\nend entity;\narchitecture rtl of delay is\nbegin\n  q <= d when rising_edge(clk);\nend architecture;\n\nlibrary ieee;\nuse ieee.std_logic_1164.all;\nentity two is\n  port (clk : in  std_logic;\n        d   : in  std_logic_vector(15 downto 0);\n        q   : out std_logic_vector(15 downto 0));\nend entity;\narchitecture rtl of two is\n  signal m : std_logic_vector(15 downto 0);\nbegin\n  u1 : entity work.delay\n    generic map (N => 16) port map (clk => clk, d => d, q => m);\n  u2 : entity work.delay\n    generic map (N => 16) port map (clk => clk, d => m, q => q);\nend architecture;",
  "note": "A parameter is a <b>generic</b>. <code>=&gt;</code> points from the port's name to your signal, so <code>d =&gt; m</code> is <code>.d(m)</code>. The label (<code>u1</code>) is compulsory, and <code>work</code> is the library your own files are compiled into. The <code>use</code> clauses must be repeated before each entity."
 },
 {
  "id": "gen",
  "name": "Generate loop",
  "sv": "for (genvar i = 0; i < 8; i++) begin : g\n  assign y[i] = a[i] ^ b[7-i];\nend",
  "vhdl": "g : for i in 0 to 7 generate\n  y(i) <= a(i) xor b(7 - i);\nend generate;",
  "note": "Round brackets index a vector. Loop variables are declared by the loop itself. The logical operators are words: <code>and or not xor nand nor xnor</code>."
 },
 {
  "id": "slice",
  "name": "Slices, concatenation, literals",
  "sv": "assign y = {a[3:0], b[7:4]};\nassign z = {8{sel}};\nlocalparam logic [7:0] K = 8'hA5;",
  "vhdl": "constant K : std_logic_vector(7 downto 0) := x\"A5\";\nbegin\n\ny <= a(3 downto 0) & b(7 downto 4);\nz <= (others => sel);",
  "note": "<code>&amp;</code> joins vectors; it is not an AND. Single quotes are for one bit (<code>'0'</code>), double quotes for a vector (<code>\"0101\"</code>), and <code>x\"A5\"</code> is hexadecimal."
 },
 {
  "id": "arith",
  "name": "Adder with carry out",
  "sv": "logic [8:0] sum;\nassign sum = a + b;        // 9 bits: the left side sets it\nassign y = sum[7:0];\nassign co = sum[8];",
  "vhdl": "signal sum : unsigned(8 downto 0);\nbegin\n\nsum <= resize(unsigned(a), 9) + resize(unsigned(b), 9);\ny   <= std_logic_vector(sum(7 downto 0));\nco  <= sum(8);",
  "note": "In Verilog the 9-bit left side silently widens the operands. In VHDL the width of a sum is the width of its wider operand, so you must <code>resize</code> first. Forget it and the compiler or simulator stops you, because 8 bits do not fit a 9-bit signal."
 },
 {
  "id": "mem",
  "name": "Block RAM",
  "sv": "logic [7:0] ram [0:511];\nalways_ff @(posedge clk) begin\n  if (en) ram[addr] <= d;\n  q <= ram[addr];\nend",
  "vhdl": "type ram_t is array (0 to 511) of std_logic_vector(7 downto 0);\nsignal ram : ram_t;\nbegin\n\nprocess (clk)\nbegin\n  if rising_edge(clk) then\n    if en = '1' then\n      ram(to_integer(unsigned(addr))) <= d;\n    end if;\n    q <= ram(to_integer(unsigned(addr)));\n  end if;\nend process;",
  "note": "Arrays are types: declare the type, then a signal of it. An index is an integer, hence the double conversion: vector to <code>unsigned</code> (how to read the bits), then to <code>integer</code>. The registered read lets it become block RAM (F01)."
 }
];
