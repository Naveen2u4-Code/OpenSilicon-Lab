# D02 lab: Tcl inside an EDA tool. Yosys runs this script with its own Tcl interpreter:
#   yosys -q -c tcl/yosys_sweep.tcl
# 'yosys -import' turns every Yosys command into a Tcl command, so loops, variables and
# procs drive the tool. OpenSTA, OpenROAD, Magic and the commercial tools work the same way.

yosys -import

proc cells_of {statfile} {
    # read the cell count back from the report Yosys wrote
    set fh [open $statfile r]
    set txt [read $fh]
    close $fh
    regexp {Number of cells:\s+(\d+)} $txt -> n
    return $n
}

file mkdir build
puts [format "%6s %8s %8s" W cells "cells/bit"]
foreach w {4 8 16 32} {
    design -reset
    read_verilog tcl/counter.v
    chparam -set W $w counter
    synth -top counter
    tee -q -o build/stat_w$w.txt stat
    set n [cells_of build/stat_w$w.txt]
    puts [format "%6d %8d %8.2f" $w $n [expr {double($n) / $w}]]
}
