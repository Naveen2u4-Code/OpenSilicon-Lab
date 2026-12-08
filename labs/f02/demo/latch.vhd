-- F02 demo: y is not assigned when en = '0', so it must remember its old value: a latch.
library ieee;
use ieee.std_logic_1164.all;
entity latch is
  port (en, d : in std_logic; y : out std_logic);
end entity;
architecture rtl of latch is
begin
  process (all)
  begin
    if en = '1' then
      y <= d;
    end if;
  end process;
end architecture;
