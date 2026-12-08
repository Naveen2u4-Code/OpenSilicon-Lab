-- F02 lab: a package, for things that several files share.
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

package uart_pkg is
  subtype byte_t is std_logic_vector(7 downto 0);
  function to_byte(c : character) return byte_t;      -- 'A' -> x"41"
end package;

package body uart_pkg is
  function to_byte(c : character) return byte_t is
  begin
    return std_logic_vector(to_unsigned(character'pos(c), 8));
  end function;
end package body;
