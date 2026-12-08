# F03 lab: build, look at the timing, and try harder if it fails. Vivado, non-project mode. Not run on this course's machines.
#
#   vivado -mode batch -source vivado/close.tcl -tclargs 0        (the number is MODE; run from the lab directory)
set mode [expr {[llength $argv] ? [lindex $argv 0] : 2}]
set out  build_vivado/mode$mode
file mkdir $out

read_verilog -sv {rtl/cdc_sample.sv rtl/energy.sv vivado/xilinx_top.sv}
read_xdc vivado/top.xdc
synth_design -top xilinx_top -part xc7a35ticsg324-1L -generic MODE=$mode        ;# add -retiming to move registers

# ---- are the constraints complete? Look here before you look at the slack.
check_timing -file $out/check_timing.rpt          ;# no_clock, no_input_delay, unconstrained endpoints
report_clock_interaction -file $out/clocks.rpt    ;# which pairs of clocks are timed, and how
report_cdc -details -file $out/cdc.rpt            ;# crossings without a synchroniser
report_exceptions -ignored -file $out/ignored.rpt ;# exceptions that another one overrides

proc wns {} { get_property SLACK [get_timing_paths -setup -max_paths 1] }

opt_design
place_design
phys_opt_design
route_design
puts "WNS after routing: [wns] ns"

# ---- a little short? Let the tool repair the routed design, at most three times.
for {set i 1} {$i <= 3 && [wns] < 0 && [wns] > -0.5} {incr i} {
  phys_opt_design -directive AggressiveExplore
  route_design
  puts "try $i: WNS [wns] ns"
}

# ---- report the ten worst endpoints in one line each
puts [format "%8s %7s %8s  %s" slack levels req "from -> to"]
foreach p [get_timing_paths -setup -max_paths 10] {
  puts [format "%8.3f %7d %8.3f  %s -> %s" [get_property SLACK $p] [get_property LOGIC_LEVELS $p] \
        [get_property REQUIREMENT $p] [get_property STARTPOINT_PIN $p] [get_property ENDPOINT_PIN $p]]
}
report_timing_summary -file $out/timing.rpt
report_design_analysis -timing -logic_level_distribution -file $out/analysis.rpt
write_checkpoint -force $out/routed.dcp
if {[wns] < 0} { puts "ERROR: timing not met"; exit 1 }
