-- F02 demo: two drivers on one std_logic signal, and arithmetic that wraps and extends.
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
entity resolve is end entity;
architecture sim of resolve is
  signal w, a, b : std_logic := 'Z';
begin
  w <= a;                          -- two drivers
  w <= b;
  process
    variable u : unsigned(3 downto 0) := "1111";
    variable s : signed(3 downto 0)   := "1111";
  begin
    wait for 1 ns; report "Z with Z: " & std_logic'image(w);
    a <= '1';      wait for 1 ns; report "1 with Z: " & std_logic'image(w);
    b <= '0';      wait for 1 ns; report "1 with 0: " & std_logic'image(w);
    a <= 'H';      wait for 1 ns; report "H with 0: " & std_logic'image(w);
    b <= 'Z';      wait for 1 ns; report "H with Z: " & std_logic'image(w);
    report "unsigned 1111 = " & integer'image(to_integer(u)) & ", signed 1111 = " & integer'image(to_integer(s));
    report "unsigned 1111 + 1 = " & to_string(u + 1) & ", with one more bit: " & to_string(resize(u, 5) + 1);
    report "resize to 6 bits: unsigned " & to_string(resize(u, 6)) & ", signed " & to_string(resize(s, 6));
    wait;
  end process;
end architecture;
