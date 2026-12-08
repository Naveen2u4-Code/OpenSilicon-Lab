-- F02 lab: self-checking testbench for uart_rx.
--
-- A sender procedure drives rx; a monitor process collects every byte and framing error.
-- The BUG generic lets one testbench check every planted bug:  ghdl -r ... tb_uart_rx -gBUG=1
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use work.uart_pkg.all;

entity tb_uart_rx is
  generic (BUG : natural := 0);
end entity;

architecture sim of tb_uart_rx is
  constant TCLK : time     := 83.333 ns;          -- 12 MHz
  constant CPB  : positive := 16;                 -- clocks per bit: small, so the test is quick
  constant TBIT : time     := CPB * TCLK;

  signal clk   : std_logic := '0';
  signal rst   : std_logic := '1';
  signal rx    : std_logic := '1';
  signal data  : byte_t;
  signal valid, frame_err : std_logic;
  signal done  : boolean := false;

  signal n_bytes, n_errs : natural := 0;          -- counted by the monitor
  signal last : byte_t := (others => 'U');
begin

  clk <= not clk after TCLK / 2 when not done;    -- stops when the test is done

  dut : entity work.uart_rx
    generic map (CLKS_PER_BIT => CPB, BUG => BUG)
    port map (clk => clk, rst => rst, rx => rx, data => data, valid => valid, frame_err => frame_err);

  monitor : process (clk)
  begin
    if rising_edge(clk) then
      if valid = '1' then
        last    <= data;
        n_bytes <= n_bytes + 1;
      end if;
      if frame_err = '1' then
        n_errs <= n_errs + 1;
      end if;
    end if;
  end process;

  stimulus : process
    variable fails  : natural := 0;
    variable bytes0 : natural := 0;
    variable errs0  : natural := 0;

    procedure send(b : byte_t; tb : time := TBIT; stop : std_logic := '1') is
    begin
      rx <= '0';
      wait for tb;
      for i in 0 to 7 loop                        -- LSB first
        rx <= b(i);
        wait for tb;
      end loop;
      rx <= stop;
      wait for tb;
      rx <= '1';
    end procedure;

    procedure check(ok : boolean; msg : string) is
    begin
      if not ok then
        fails := fails + 1;
        report "FAIL: " & msg severity warning;
      end if;
    end procedure;

    procedure mark is                             -- remember the counters before a test
    begin
      bytes0 := n_bytes;
      errs0  := n_errs;
    end procedure;

    procedure expect(b : byte_t; what : string) is
    begin
      wait for 2 * TBIT;
      check(n_bytes = bytes0 + 1 and n_errs = errs0 and last = b,
            what & ": sent " & to_hstring(b) & ", got " & to_hstring(last) &
            " (" & integer'image(n_bytes - bytes0) & " bytes, " &
            integer'image(n_errs - errs0) & " errors)");
    end procedure;
  begin
    wait for 5 * TCLK;
    wait until falling_edge(clk);
    rst <= '0';
    wait for 2 * TBIT;

    for i in 0 to 255 loop                        -- 1. every byte, at the exact rate
      mark;
      send(std_logic_vector(to_unsigned(i, 8)));
      expect(std_logic_vector(to_unsigned(i, 8)), "exact rate");
      exit when fails > 3;
    end loop;
    report "1. all 256 bytes at the exact rate: " & integer'image(fails) & " failures so far";

    mark; send(x"A5", TBIT * 1.03); expect(x"A5", "sender 3 % slow");      -- 2. wrong baud rate
    mark; send(x"5A", TBIT * 1.03); expect(x"5A", "sender 3 % slow");
    mark; send(x"A5", TBIT * 0.97); expect(x"A5", "sender 3 % fast");
    mark; send(x"5A", TBIT * 0.97); expect(x"5A", "sender 3 % fast");
    report "2. sender 3 % slow and 3 % fast: " & integer'image(fails) & " failures so far";

    mark;                                         -- 3. a glitch is not a start bit
    rx <= '0';
    wait for TBIT / 8;
    rx <= '1';
    wait for 12 * TBIT;
    check(n_bytes = bytes0 and n_errs = errs0, "a short glitch was taken for a start bit");
    report "3. glitch on an idle line: " & integer'image(fails) & " failures so far";

    mark;                                         -- 4. a missing stop bit
    send(x"3C", stop => '0');
    wait for 2 * TBIT;
    check(n_bytes = bytes0 and n_errs = errs0 + 1, "a missing stop bit must give frame_err, not valid");
    mark; send(x"C3"); expect(x"C3", "the byte after a framing error");
    report "4. missing stop bit, then recovery: " & integer'image(fails) & " failures so far";

    mark;                                         -- 5. bytes with no gap between them
    send(x"12"); send(x"34"); send(x"56");
    wait for 2 * TBIT;
    check(n_bytes = bytes0 + 3 and last = x"56", "three bytes back to back");
    report "5. back to back: " & integer'image(fails) & " failures so far";

    if fails = 0 then
      report "PASS: uart_rx, " & integer'image(n_bytes) & " bytes received";
    else
      report "FAIL: uart_rx, " & integer'image(fails) & " failures" severity error;
    end if;
    done <= true;
    wait;
  end process;

end architecture;
