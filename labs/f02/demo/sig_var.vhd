-- F02 demo: the same two lines with signals and with variables. Not the same hardware!
library ieee;
use ieee.std_logic_1164.all;

entity sig_var is
  port (clk, d : in std_logic; q_sig, q_var : out std_logic);
end entity;

architecture rtl of sig_var is
  signal s : std_logic;
begin
  with_signal : process (clk)
  begin
    if rising_edge(clk) then
      s     <= d;
      q_sig <= s;                  -- the OLD s: two flip-flops
    end if;
  end process;

  with_variable : process (clk)
    variable v : std_logic;
  begin
    if rising_edge(clk) then
      v     := d;
      q_var <= v;                  -- the NEW v: one flip-flop
    end if;
  end process;
end architecture;
