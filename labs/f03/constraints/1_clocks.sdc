# Step 1: the clocks, and nothing else.
create_clock           -name clk12   -period 83.333 [get_ports clk12]
create_clock           -name adc_clk -period 100.0  [get_ports adc_clk]
create_generated_clock -name clk48 -source [get_ports clk12] -multiply_by 4 [get_nets clk48]
