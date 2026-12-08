-- F02 lab: testbench for the whole design. It types commands on rx, reads the answers on tx (with a
-- second copy of our own uart_rx) and checks the LEDs.
library ieee;
use ieee.std_logic_1164.all;
use work.uart_pkg.all;

entity tb_top is
end entity;

architecture sim of tb_top is
  constant TCLK : time     := 83.333 ns;
  constant CPB  : positive := 16;
  signal clk    : std_logic := '0';
  signal btn_n  : std_logic := '0';
  signal rx     : std_logic := '1';
  signal tx, ledg_n, ledr_n, got_valid : std_logic;
  signal got, answer : byte_t := x"00";
  signal n_answers : natural := 0;
  signal done   : boolean := false;
begin
  clk <= not clk after TCLK / 2 when not done;

  dut : entity work.top
    generic map (CLKS_PER_BIT => CPB)
    port map (clk => clk, btn_n => btn_n, rx => rx, tx => tx, ledg_n => ledg_n, ledr_n => ledr_n);

  listener : entity work.uart_rx
    generic map (CLKS_PER_BIT => CPB)
    port map (clk => clk, rst => '0', rx => tx, data => got, valid => got_valid, frame_err => open);

  process (clk)
  begin
    if rising_edge(clk) and got_valid = '1' then
      answer    <= got;
      n_answers <= n_answers + 1;
    end if;
  end process;

  process
    variable fails : natural := 0;

    procedure send(c : character) is
      constant frame : std_logic_vector(9 downto 0) := '1' & to_byte(c) & '0';
    begin
      for i in 0 to 9 loop
        rx <= frame(i);
        wait for CPB * TCLK;
      end loop;
    end procedure;

    -- type a command, then check the answer and the two LEDs (red, green; '1' = lit)
    procedure try(cmd : string; reply : character; red, green : std_logic) is
      constant n0 : natural := n_answers;
    begin
      for i in cmd'range loop
        send(cmd(i));
      end loop;
      wait for 14 * CPB * TCLK;
      report "sent " & cmd & ": answer x""" & to_hstring(answer) & """, red = " &
             std_logic'image(not ledr_n) & ", green = " & std_logic'image(not ledg_n);
      if n_answers /= n0 + 1 or answer /= to_byte(reply) or ledr_n /= not red or ledg_n /= not green then
        fails := fails + 1;
        report "FAIL: wrong answer or LEDs after " & cmd severity warning;
      end if;
    end procedure;
  begin
    wait for 10 * TCLK;
    btn_n <= '1';
    wait for 10 * TCLK;
    try("R1", 'K', '1', '0');
    try("GT", 'K', '1', '1');
    try("RT", 'K', '0', '1');
    try("G7", '?', '0', '1');
    try("x",  '?', '0', '1');
    try("G0", 'K', '0', '0');
    if fails = 0 then
      report "PASS: top, 6 commands";
    else
      report "FAIL: top, " & integer'image(fails) & " failures" severity error;
    end if;
    done <= true;
    wait;
  end process;
end architecture;
