# Step 2: the clocks, and the chips on the board.
create_clock           -name clk12   -period 83.333 [get_ports clk12]
create_clock           -name adc_clk -period 100.0  [get_ports adc_clk]
create_generated_clock -name clk48 -source [get_ports clk12] -multiply_by 4 [get_nets clk48]

# The ADC changes its data 2 to 8 ns after its clock rises; the board adds nothing (clock and data wires match).
set_input_delay  -clock adc_clk -max 8.0 [get_ports adc_d*]
set_input_delay  -clock adc_clk -min 2.0 [get_ports adc_d*]
# The chip that takes the result needs it 5 ns before the next edge of clk48, and 1 ns after.
set_output_delay -clock clk48 -max 5.0  [get_ports dac_d*]
set_output_delay -clock clk48 -min -1.0 [get_ports dac_d*]
# Switches and a lamp: nobody can see a nanosecond.
set_false_path -from [get_ports range_sw*]
set_false_path -to   [get_ports alarm]
