#!/usr/bin/env tclsh
# D02 lab: summarise build/results.csv per corner with TCL.
# Usage: tclsh regress/summarize.tcl build/results.csv
#
# TCL is the command language of OpenROAD, OpenSTA, Magic, Yosys scripts and most
# commercial EDA tools, so it is worth knowing the basics: set, lists, dicts,
# foreach, string/regexp, file I/O, proc.

proc read_csv {path} {
    set fh [open $path r]
    set header [split [gets $fh] ","]
    set rows {}
    while {[gets $fh line] >= 0} {
        if {$line eq ""} continue
        set row [dict create]
        foreach key $header value [split $line ","] { dict set row $key $value }
        lappend rows $row
    }
    close $fh
    return $rows
}

if {$argc != 1} {
    puts stderr "usage: tclsh summarize.tcl results.csv"
    exit 2
}

set rows [read_csv [lindex $argv 0]]
set worst [dict create]
set fails 0

foreach r $rows {
    set corner [dict get $r corner]
    set tp     [dict get $r tp_ps]
    if {[dict get $r status] ne "PASS"} { incr fails }
    if {$tp eq ""} continue
    if {![dict exists $worst $corner] || $tp > [lindex [dict get $worst $corner] 0]} {
        dict set worst $corner [list $tp [dict get $r name]]
    }
}

puts [format "%-8s %12s   %s" corner "worst tp/ps" "run"]
puts [string repeat - 40]
foreach corner [lsort [dict keys $worst]] {
    lassign [dict get $worst $corner] tp name
    puts [format "%-8s %12.2f   %s" $corner $tp $name]
}
puts "\n[llength $rows] runs, $fails failing"
exit [expr {$fails > 0}]
