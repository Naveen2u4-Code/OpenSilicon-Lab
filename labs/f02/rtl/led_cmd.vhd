-- F02 lab: a command FSM in the two-process style. Commands are two characters: which LED (R or G)
-- and what to do (1 = on, 0 = off, T = toggle). It answers K, or ? if it did not understand.
library ieee;
use ieee.std_logic_1164.all;
use work.uart_pkg.all;

entity led_cmd is
  port (
    clk      : in  std_logic;
    rst      : in  std_logic;
    rx_data  : in  byte_t;                          -- from uart_rx
    rx_valid : in  std_logic;
    tx_data  : out byte_t;                          -- to uart_tx, valid/ready handshake
    tx_valid : out std_logic;
    tx_ready : in  std_logic;
    leds     : out std_logic_vector(1 downto 0)     -- leds(0) = red, leds(1) = green
  );
end entity;

architecture rtl of led_cmd is
  type state_t is (WAIT_LED, WAIT_ACTION, ANSWER);
  type regs_t is record                             -- every register of this block, in one record
    state : state_t;
    which : natural range 0 to 1;
    leds  : std_logic_vector(1 downto 0);
    reply : byte_t;
  end record;
  constant RESET_VALUE : regs_t := (state => WAIT_LED, which => 0, leds => "00", reply => x"00");
  signal r, r_next : regs_t := RESET_VALUE;
begin

  registers : process (clk)                         -- process 1: the flip-flops
  begin
    if rising_edge(clk) then
      if rst = '1' then
        r <= RESET_VALUE;
      else
        r <= r_next;
      end if;
    end if;
  end process;

  next_state : process (all)                        -- process 2: combinational logic
  begin
    r_next <= r;                                    -- default: keep everything. No latches!
    case r.state is
      when WAIT_LED =>
        if rx_valid = '1' then
          r_next.reply <= to_byte('K');
          r_next.state <= WAIT_ACTION;
          if rx_data = to_byte('R') then
            r_next.which <= 0;
          elsif rx_data = to_byte('G') then
            r_next.which <= 1;
          else
            r_next.reply <= to_byte('?');
            r_next.state <= ANSWER;
          end if;
        end if;

      when WAIT_ACTION =>
        if rx_valid = '1' then
          r_next.state <= ANSWER;
          if rx_data = to_byte('1') then
            r_next.leds(r.which) <= '1';
          elsif rx_data = to_byte('0') then
            r_next.leds(r.which) <= '0';
          elsif rx_data = to_byte('T') then
            r_next.leds(r.which) <= not r.leds(r.which);
          else
            r_next.reply <= to_byte('?');
          end if;
        end if;

      when ANSWER =>                                -- hold the reply until the transmitter takes it
        if tx_ready = '1' then
          r_next.state <= WAIT_LED;
        end if;
    end case;
  end process;

  tx_data  <= r.reply;
  tx_valid <= '1' when r.state = ANSWER else '0';
  leds     <= r.leds;

end architecture;
