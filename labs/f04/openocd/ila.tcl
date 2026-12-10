# F04 lab: commands for the logic analyzer in rtl/ila.sv, written in OpenOCD's Tcl.
# A JTAG register is read and written in the same scan: drscan shifts our bits in and
# returns the bits that came out, as hexadecimal, one word per field.

# Arm. Fields go in from bit 0 up, exactly as ila.sv lists them.
proc ila_arm {value mask pre div edge} {
    irscan f04.tap 0x8
    drscan f04.tap 8 $value 8 $mask 8 $pre 8 $div 1 $edge 1 1
}

# 0 idle, 1 filling the history, 2 waiting for the trigger, 3 after the trigger, 4 done
proc ila_state {} {
    irscan f04.tap 0xA
    set r [drscan f04.tap 16 0]
    return [expr {"0x$r" & 7}]
}

# Read all 256 samples, oldest first, into a file that scripts/ila2vcd.py understands.
proc ila_read {file pre div} {
    irscan f04.tap 0x9
    set f [open $file w]
    puts $f "# F04 logic analyzer capture, read by OpenOCD: index probes(hex); trigger at $pre; one sample every [expr {$div + 1}] clocks"
    puts $f "# probes: 7 btn_n  6 btn_s  5 btn_use  4 press  3..0 presses\[3:0\]"
    for {set i 0} {$i < 256} {incr i} {
        set r [drscan f04.tap 16 0]
        puts $f "SAMPLE $i [string range $r end-1 end]"
    }
    close $f
}

# The probes right now: mask 0 makes every sample a trigger, so sample `pre` is "now".
proc ila_peek {} {
    ila_arm 0 0 0 0 0
    while {[ila_state] != 4} { runtest 100 }
    irscan f04.tap 0x9
    set r [drscan f04.tap 16 0]
    return [expr {"0x$r" & 0xff}]
}
