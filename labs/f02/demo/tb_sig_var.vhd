-- F02 demo: six clock edges through sig_var.vhd.
library ieee;
use ieee.std_logic_1164.all;
entity tb_sig_var is end entity;
architecture sim of tb_sig_var is
  signal clk, d : std_logic := '0';
  signal q_sig, q_var : std_logic;
begin
  dut : entity work.sig_var port map (clk => clk, d => d, q_sig => q_sig, q_var => q_var);
  process
    constant PATTERN : std_logic_vector(0 to 5) := "110100";
  begin
    for i in PATTERN'range loop
      d <= PATTERN(i);
      wait for 5 ns;
      clk <= '1';
      wait for 1 ns;
      report "edge " & integer'image(i) & ": d = " & std_logic'image(d) &
             "  q_sig = " & std_logic'image(q_sig) & "  q_var = " & std_logic'image(q_var);
      wait for 4 ns;
      clk <= '0';
    end loop;
    wait;
  end process;
end architecture;
