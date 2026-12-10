# F04 lab: one debug session, run by "make openocd" (or by hand on the real board).
#   1. find the TAP and check its IDCODE      2. arm the logic analyzer
#   3. wait for the trigger                    4. read the capture into a file
#   5. read the count live
# On the simulated board time moves only while TCK runs, so waiting is "runtest N".
# On the real board you would press the button yourself while it waits.
source [file dirname [info script]]/ila.tcl
init
scan_chain

set PRE 32
set DIV 15
# trigger: probe 7 (the raw button pin) falls; 32 samples of history; one sample every 16 clocks
ila_arm 0x00 0x80 $PRE $DIV 1
echo "ila: armed, waiting for the button"

set waited 0
while {[ila_state] != 4 && $waited < 200} {
    runtest 2000
    incr waited
}
echo "ila: state [ila_state] after $waited polls"
ila_read build/ila_openocd.txt $PRE $DIV
echo "ila: capture written to build/ila_openocd.txt"

# Let the other presses happen, then look at the count without stopping the design.
runtest 100000
set p [ila_peek]
echo [format "ila: probes now 0x%02x, presses\[3:0\] = %d" $p [expr {$p & 15}]]
shutdown
