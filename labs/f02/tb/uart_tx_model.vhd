-- F02 lab: a behavioural stand-in for the Verilog uart_tx, so that GHDL (VHDL only) can simulate top.vhd.
-- For simulation only: a process that waits its way through a frame does not synthesise.
library ieee;
use ieee.std_logic_1164.all;

entity uart_tx is
  generic (CLKS_PER_BIT : integer);
  port (
    clk   : in  std_logic;
    rst   : in  std_logic;
    data  : in  std_logic_vector(7 downto 0);
    valid : in  std_logic;
    ready : out std_logic;
    tx    : out std_logic
  );
end entity;

architecture model of uart_tx is
begin
  process
    variable frame : std_logic_vector(9 downto 0);
  begin
    tx    <= '1';
    ready <= '1';
    wait until rising_edge(clk) and valid = '1' and rst = '0';
    ready <= '0';
    frame := '1' & data & '0';                       -- stop, data, start
    for i in 0 to 9 loop
      tx <= frame(i);
      for n in 1 to CLKS_PER_BIT loop
        wait until rising_edge(clk);
      end loop;
    end loop;
  end process;
end architecture;
