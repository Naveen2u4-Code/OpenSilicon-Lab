## F03 lab: the constraints of constraints/4_multicycle.sdc, for Vivado. Not run: Vivado is not installed here.
## Pins are left out: this file is for closing timing, not for a board.

# ---- clocks. Vivado works out the MMCM's output clock by itself; this line only gives it a name.
create_clock -name clk100  -period 10.0  [get_ports clk100]
create_clock -name adc_clk -period 100.0 [get_ports adc_clk]
create_generated_clock -name clk48 [get_pins mmcm/CLKOUT0]
# the copy of clk48 that goes to the other chip: the output delays are measured from it
create_generated_clock -name dac_clk -source [get_pins fwd/C] -divide_by 1 [get_ports dac_clk]

# ---- the chips on the board
set_input_delay  -clock adc_clk -max 8.0 [get_ports {adc_d[*]}]
set_input_delay  -clock adc_clk -min 2.0 [get_ports {adc_d[*]}]
set_output_delay -clock dac_clk -max 5.0  [get_ports {dac_d[*]}]
set_output_delay -clock dac_clk -min -1.0 [get_ports {dac_d[*]}]
set_false_path -from [get_ports {range_sw[*]}]
set_false_path -to   [get_ports alarm]

# ---- the crossing. A register's cell is called signal_reg in Vivado.
set_false_path -to [get_cells u_cdc/sync1_reg]
set_max_delay -datapath_only 20.0 -from [get_cells {u_cdc/*cap_reg[*]}] -to [get_cells {u_cdc/x_reg[*]}]

# ---- only for MODE 3
# set_multicycle_path 3 -setup -from [get_cells {u_cdc/x_reg[*]}]  -to [get_cells {u_en/acc_reg[*]}]
# set_multicycle_path 2 -hold  -from [get_cells {u_cdc/x_reg[*]}]  -to [get_cells {u_en/acc_reg[*]}]
# set_multicycle_path 3 -setup -from [get_cells {u_en/acc_reg[*]}] -to [get_cells {u_en/acc_reg[*]}]
# set_multicycle_path 2 -hold  -from [get_cells {u_en/acc_reg[*]}] -to [get_cells {u_en/acc_reg[*]}]
