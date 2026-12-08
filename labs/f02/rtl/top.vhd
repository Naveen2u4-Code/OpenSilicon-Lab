-- F02 lab: top level for the iCEBreaker board (iCE40 UP5K). Mixed language: uart_rx and led_cmd are
-- VHDL, uart_tx is the SystemVerilog transmitter of F01.
library ieee;
use ieee.std_logic_1164.all;
use work.uart_pkg.all;

entity top is
  generic (CLKS_PER_BIT : positive := 104);      -- 12 MHz / 115200 baud
  port (
    clk    : in  std_logic;                      -- 12 MHz oscillator
    btn_n  : in  std_logic;                      -- push button, active low: reset
    rx     : in  std_logic;                      -- UART from the FTDI chip
    tx     : out std_logic;                      -- UART to the FTDI chip
    ledg_n : out std_logic;                      -- LEDs are active low
    ledr_n : out std_logic
  );
end entity;

architecture rtl of top is
  -- VHDL cannot see inside a Verilog file, so a component declares the module's ports
  component uart_tx is
    generic (CLKS_PER_BIT : integer);
    port (
      clk   : in  std_logic;
      rst   : in  std_logic;
      data  : in  std_logic_vector(7 downto 0);
      valid : in  std_logic;
      ready : out std_logic;
      tx    : out std_logic
    );
  end component;

  signal rsync              : std_logic_vector(1 downto 0) := "11";
  signal rst                : std_logic;
  signal rx_data, tx_data   : byte_t;
  signal rx_valid           : std_logic;
  signal tx_valid, tx_ready : std_logic;
  signal leds               : std_logic_vector(1 downto 0);
begin

  -- reset: asserted at once by the button, released in step with the clock
  process (clk, btn_n)
  begin
    if btn_n = '0' then
      rsync <= "11";
    elsif rising_edge(clk) then
      rsync <= rsync(0) & '0';
    end if;
  end process;
  rst <= rsync(1);

  u_rx : entity work.uart_rx                     -- direct instantiation: no component needed
    generic map (CLKS_PER_BIT => CLKS_PER_BIT)
    port map (
      clk => clk, rst => rst, rx => rx,
      data => rx_data, valid => rx_valid, frame_err => open);

  u_cmd : entity work.led_cmd
    port map (
      clk => clk, rst => rst,
      rx_data => rx_data, rx_valid => rx_valid,
      tx_data => tx_data, tx_valid => tx_valid, tx_ready => tx_ready,
      leds => leds);

  u_tx : component uart_tx                       -- the Verilog module
    generic map (CLKS_PER_BIT => CLKS_PER_BIT)
    port map (
      clk => clk, rst => rst, data => tx_data, valid => tx_valid, ready => tx_ready, tx => tx);

  ledr_n <= not leds(0);
  ledg_n <= not leds(1);

end architecture;
