# Step 4: as step 3, for MODE 3, whose result is taken 3 clocks after x changed.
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

# adc_clk and clk48 come from two oscillators, so paths between them cannot be timed as if they were related.
# The toggle goes into a synchroniser: not timed. The bus must arrive before it is read, so it gets a limit: less
# than the two clocks (41.7 ns) that the toggle spends in the synchroniser. See rtl/cdc_sample.sv.
set_false_path -to [get_cells u_cdc.sync1]
set_max_delay 20.0 -datapath_only -from [get_cells u_cdc.cap[*]] -to [get_cells x[*]]

# x and acc change only when a new sample comes, at least 4 clocks apart, and acc takes the result 3 clocks after x.
set_multicycle_path 3 -setup -from [get_cells x[*]] -to [get_cells acc[*]]
set_multicycle_path 2 -hold  -from [get_cells x[*]] -to [get_cells acc[*]]
set_multicycle_path 3 -setup -from [get_cells acc[*]]  -to [get_cells acc[*]]
set_multicycle_path 2 -hold  -from [get_cells acc[*]]  -to [get_cells acc[*]]
