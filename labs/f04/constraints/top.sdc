# F04 lab: timing constraints (F03), for Vivado, Quartus or the F03 analyser.
# nextpnr takes only the frequencies: --freq 12, and it finds tck by itself.
create_clock -name clk -period 83.333 [get_ports clk]     ;# 12 MHz oscillator
create_clock -name tck -period 100.0  [get_ports tck]     ;# JTAG, 10 MHz at most

# The two clocks have nothing in common. Each crossing is designed for it (ila.sv):
#   tck -> clk: settings that hold still, and an arm toggle through two flip-flops
#   clk -> tck: the state through two flip-flops, the buffer read only when the capture is done
set_clock_groups -asynchronous -group {clk} -group {tck}

# The button and the LEDs are slow and asynchronous: not timed.
set_false_path -from [get_ports btn_n]
set_false_path -to   [get_ports {ledg_n ledr_n tp}]

# JTAG pins: the adapter changes TMS/TDI on the falling edge of TCK and samples TDO on the
# rising edge, so half a period (50 ns) is shared between the board and the chip.
set_input_delay  -clock tck -clock_fall -max 20.0 [get_ports {tms tdi}]
set_input_delay  -clock tck -clock_fall -min  0.0 [get_ports {tms tdi}]
set_output_delay -clock tck -max 20.0 [get_ports tdo]
set_output_delay -clock tck -min  0.0 [get_ports tdo]
