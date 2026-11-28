## F01 lab: Xilinx Design Constraints (XDC) for the Arty A7-35T, the Vivado counterpart of
## constraints/icebreaker.pcf. XDC is Tcl: every line is a Tcl command.
##
## Pin assignment and I/O standard: what the PCF file does with "set_io".
set_property -dict { PACKAGE_PIN E3  IOSTANDARD LVCMOS33 } [get_ports CLK100MHZ]
set_property -dict { PACKAGE_PIN D9  IOSTANDARD LVCMOS33 } [get_ports btn0]
set_property -dict { PACKAGE_PIN D10 IOSTANDARD LVCMOS33 } [get_ports uart_rxd_out]
set_property -dict { PACKAGE_PIN H5  IOSTANDARD LVCMOS33 } [get_ports led0]
set_property -dict { PACKAGE_PIN J5  IOSTANDARD LVCMOS33 } [get_ports led1]

## Timing: the clock. This replaces nextpnr's "--freq 12". Without it, Vivado does not
## know the period and reports every path as unconstrained.
create_clock -name sys_clk -period 10.000 -waveform {0 5} [get_ports CLK100MHZ]

## The button and the UART/LED outputs are asynchronous to the board's other chips.
## The button goes through a reset synchronizer, the outputs are slow, so these paths are
## not timed (F03 covers set_input_delay / set_output_delay for real interfaces).
set_false_path -from [get_ports btn0]
set_false_path -to   [get_ports {uart_rxd_out led0 led1}]

## Bitstream options
set_property CFGBVS VCCO        [current_design]
set_property CONFIG_VOLTAGE 3.3 [current_design]
