# D02 lab: parse a setup-timing report with Tcl.
#   tclsh tcl/parse_timing.tcl tcl/sample_timing.rpt
# Prints one line per path, sorted by slack, then WNS (worst negative slack), TNS (total
# negative slack) and the number of failing endpoints: the three numbers every timing
# summary starts with.

if {$argc != 1} {
    puts stderr "usage: tclsh parse_timing.tcl <report>"
    exit 2
}

proc parse_report {fname} {
    # Returns a list of dicts: {start ... end ... arrival ... required ... slack ... status ...}
    set paths {}
    set fh [open $fname r]
    while {[gets $fh line] >= 0} {
        if {[regexp {^Startpoint:\s+(\S+)} $line -> sp]} {
            set p [dict create start $sp]
        } elseif {[regexp {^Endpoint:\s+(\S+)} $line -> ep]} {
            dict set p end $ep
        } elseif {[regexp {^\s+([-0-9.]+)\s+data arrival time} $line -> t]} {
            # the arrival time appears twice (once negated in the summary): keep the first
            if {![dict exists $p arrival]} { dict set p arrival $t }
        } elseif {[regexp {^\s+([-0-9.]+)\s+data required time} $line -> t]} {
            if {![dict exists $p required]} { dict set p required $t }
        } elseif {[regexp {^\s+([-0-9.]+)\s+slack \((\w+)\)} $line -> s st]} {
            dict set p slack $s
            dict set p status $st
            lappend paths $p
        }
    }
    close $fh
    return $paths
}

proc by_slack {a b} {
    set x [dict get $a slack]
    set y [dict get $b slack]
    if {$x < $y} { return -1 } elseif {$x > $y} { return 1 }
    return 0
}

set paths [lsort -command by_slack [parse_report [lindex $argv 0]]]

puts [format "%-10s %-14s %8s %8s %8s  %s" Startpoint Endpoint Arrival Required Slack Status]
set wns 0.0
set tns 0.0
set nfail 0
foreach p $paths {
    dict with p {
        puts [format "%-10s %-14s %8.2f %8.2f %8.2f  %s" $start $end $arrival $required $slack $status]
        if {$slack < 0} {
            incr nfail
            set tns [expr {$tns + $slack}]
            if {$slack < $wns} { set wns $slack }
        }
    }
}
puts ""
puts [format "paths: %d   failing: %d   WNS: %.2f ns   TNS: %.2f ns" [llength $paths] $nfail $wns $tns]
if {$nfail > 0} {
    set worst [lindex $paths 0]
    puts "worst path: [dict get $worst start] -> [dict get $worst end]"
}
