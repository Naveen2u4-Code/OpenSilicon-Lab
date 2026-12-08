-- F02 lab: UART receiver, 8N1 (1 start bit, 8 data bits LSB first, 1 stop bit).
--
-- rx is asynchronous, so it goes through a synchroniser first. A low level starts a frame;
-- the FSM waits half a bit, checks that the line is still low, and from there samples once per
-- bit, in the middle of each bit. valid is high for one clock when a byte has arrived; frame_err
-- is high for one clock if the stop bit was not 1.
library ieee;
use ieee.std_logic_1164.all;
use work.uart_pkg.all;

entity uart_rx is
  generic (
    CLKS_PER_BIT : positive := 104;       -- 12 MHz / 115200 baud
    SYNC_STAGES  : positive := 2;         -- flip-flops in the synchroniser
    BUG          : natural  := 0          -- 0 = correct; 1 to 4 plant a bug (make break)
  );
  port (
    clk       : in  std_logic;
    rst       : in  std_logic;            -- synchronous, active high
    rx        : in  std_logic;            -- the serial line, idle high
    data      : out byte_t;
    valid     : out std_logic;
    frame_err : out std_logic
  );
end entity;

architecture rtl of uart_rx is
  type state_t is (IDLE, START, BITS, STOP, RECOVER);
  signal state : state_t := IDLE;
  signal sync  : std_logic_vector(0 to SYNC_STAGES);          -- sync(0) is the pin
  signal count : natural range 0 to CLKS_PER_BIT - 1 := 0;    -- clocks inside one bit
  signal nbit  : natural range 0 to 7 := 0;                   -- data bits received
  signal shreg : byte_t := (others => '0');
begin

  sync(0) <= rx;
  gen_sync : for i in 1 to SYNC_STAGES generate               -- one flip-flop per stage
    process (clk)
    begin
      if rising_edge(clk) then
        sync(i) <= sync(i - 1);
      end if;
    end process;
  end generate;

  process (clk)
    variable line_in : std_logic;                             -- a short name for the synchronised line
  begin
    if rising_edge(clk) then
      line_in   := sync(SYNC_STAGES);
      valid     <= '0';                                       -- defaults: one-clock pulses
      frame_err <= '0';

      case state is
        when IDLE =>
          count <= 0;
          nbit  <= 0;
          if line_in = '0' then
            state <= START;
          end if;

        when START =>                                         -- to the middle of the start bit
          if count = CLKS_PER_BIT / 2 - 1 or BUG = 1 then
            count <= 0;
            if line_in = '0' or BUG = 4 then
              state <= BITS;
            else
              state <= IDLE;                                  -- a glitch, not a start bit
            end if;
          else
            count <= count + 1;
          end if;

        when BITS =>                                          -- one sample per bit, LSB first
          if count = CLKS_PER_BIT - 1 then
            count <= 0;
            if BUG = 3 then
              shreg <= shreg(6 downto 0) & line_in;
            else
              shreg <= line_in & shreg(7 downto 1);
            end if;
            if nbit = 7 then
              state <= STOP;
            else
              nbit <= nbit + 1;
            end if;
          else
            count <= count + 1;
          end if;

        when STOP =>
          if count = CLKS_PER_BIT - 1 then
            if line_in = '1' or BUG = 2 then
              valid <= '1';
              state <= IDLE;
            else
              frame_err <= '1';
              state     <= RECOVER;
            end if;
          else
            count <= count + 1;
          end if;

        when RECOVER =>                                       -- wait for the line to go idle again
          if line_in = '1' then
            state <= IDLE;
          end if;
      end case;

      if rst = '1' then                                       -- last, so it overrides everything above
        state     <= IDLE;
        valid     <= '0';
        frame_err <= '0';
      end if;
    end if;
  end process;

  data <= shreg;

end architecture;
