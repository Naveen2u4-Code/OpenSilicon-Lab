# F01 lab: Vivado NON-PROJECT-mode build script for the Arty A7-35T.
# This is the vendor counterpart of "make synth pnr bit report timing".
#
#   vivado -mode batch -source vivado/build.tcl      (run from the lab directory)
#
# Not run on this course's machines (Vivado is not open source; the free "ML Standard"
# edition supports the Artix-7 35T). Every command below is standard Vivado Tcl.
set part  xc7a35ticsg324-1L
set top   arty_top
set out   build_vivado
file mkdir $out

# ---- read sources and constraints           (yosys: read_verilog -sv)
read_verilog -sv {rtl/uart_tx.sv rtl/top.sv rtl/arty_top.sv}
read_xdc vivado/arty_a7.xdc

# ---- synthesis                              (yosys: synth_ice40)
synth_design -top $top -part $part
write_checkpoint -force $out/post_synth.dcp
report_utilization    -file $out/post_synth_util.rpt
report_timing_summary -file $out/post_synth_timing.rpt

# ---- implementation: optimise, place, route (nextpnr-ice40)
opt_design
place_design
phys_opt_design
route_design
write_checkpoint -force $out/post_route.dcp

# ---- reports                                (scripts/report.py, icetime)
report_utilization    -file $out/post_route_util.rpt
report_timing_summary -max_paths 10 -file $out/post_route_timing.rpt
report_clock_utilization -file $out/clock_util.rpt
report_drc            -file $out/drc.rpt

# stop here if timing failed: WNS < 0 means some path is slower than the clock
set wns [get_property SLACK [get_timing_paths -max_paths 1 -nworst 1 -setup]]
puts "Worst negative slack (setup): $wns ns"
if {$wns < 0} { puts "ERROR: timing not met"; exit 1 }

# ---- bitstream                              (icepack)
write_bitstream -force $out/$top.bit

# ---- program over JTAG                      (iceprog / openFPGALoader)
# open_hw_manager; connect_hw_server; open_hw_target
# set_property PROGRAM.FILE $out/$top.bit [current_hw_device]; program_hw_devices
