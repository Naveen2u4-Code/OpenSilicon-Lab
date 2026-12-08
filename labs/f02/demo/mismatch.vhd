-- F02 demo: this file is wrong on purpose. Read the compiler's messages.
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
entity mismatch is
  port (a, b : in std_logic_vector(7 downto 0); y : out std_logic_vector(8 downto 0));
end entity;
architecture rtl of mismatch is
  signal n : natural;
begin
  y <= a + b;
  n <= a;
end architecture;
