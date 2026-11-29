# D02 lab: Tcl basics, as self-checking exercises.
#   tclsh tcl/basics.tcl
# Each check prints ok/FAIL; the script ends with PASS only if every check passed.
# Work through it top to bottom: every block is one idea you will use in EDA tool scripts.

set fails 0
set checks 0
proc check {name got want} {
    global fails checks
    incr checks
    if {$got eq $want} {
        puts [format "  ok    %-34s %s" $name $got]
    } else {
        puts [format "  FAIL  %-34s got '%s', want '%s'" $name $got $want]
        incr fails
    }
}

puts "1. Substitution: \$ for variables, \[ \] for commands, \{ \} stops both"
set w 8
check "double quotes substitute"    "W=$w"                  "W=8"
check "braces do not"               {W=$w}                  {W=$w}
check "command substitution"        [expr {$w * 2}]         16
check "nested command"              [string length [string repeat ab $w]] 16
check "backslash escapes"           "cost \$5"              {cost $5}

puts "2. Everything is a string; expr does the maths"
set period 10.0
check "frequency in MHz"            [expr {1000.0 / $period}]       100.0
check "integer division"            [expr {7 / 2}]                  3
check "real division"               [expr {7 / 2.0}]                3.5
check "format to 2 decimals"        [format %.2f [expr {2.0 / 3}]]  0.67
check "incr"                        [incr w 8]                      16

puts "3. Lists"
set cells [list INV_X1 NAND2_X1 NOR2_X1]
lappend cells DFF_X1
check "llength"                     [llength $cells]                4
check "lindex end"                  [lindex $cells end]             DFF_X1
check "lsearch -glob"               [lsearch -glob $cells NAND*]    1
check "lsort"                       [lsort $cells]                  {DFF_X1 INV_X1 NAND2_X1 NOR2_X1}
check "split a path"                [lindex [split top/u_alu/add0 /] 1]  u_alu
check "join with commas"            [join {a b c} ,]                a,b,c
set flops {}
foreach c $cells { if {[string match DFF* $c]} { lappend flops $c } }
check "foreach + string match"      $flops                          DFF_X1

puts "4. Arrays and dicts"
set clk(core) 10.0
set clk(io)   25.0
check "array lookup"                $clk(io)                        25.0
check "array names (sorted)"        [lsort [array names clk]]       {core io}
set cfg [dict create die 200 core_margin 10 util 0.6]
dict set cfg util 0.55
check "dict get"                    [dict get $cfg util]            0.55
check "dict exists"                 [dict exists $cfg pins]         0

puts "5. Strings and regular expressions"
set line "  5.12   data arrival time"
check "string trim"                 [string trim $line]             "5.12   data arrival time"
check "string map"                  [string map {_X1 ""} NAND2_X1]  NAND2
check "regexp capture"              [regexp {([-0-9.]+)\s+data arrival} $line -> t] 1
check "  captured value"            $t                              5.12
check "regsub"                      [regsub -all {\[(\d+)\]} {q[3]} {_\1}] q_3

puts "6. Procs, default arguments, return"
proc core_side {area util {aspect 1.0}} {
    # side of a square core that holds 'area' um^2 of cells at utilisation 'util'
    return [format %.1f [expr {sqrt($area / $util / $aspect)}]]
}
check "proc with default"           [core_side 3600 0.6]            77.5
check "proc, all arguments"         [core_side 3600 0.6 2.0]        54.8

puts "7. Errors and files"
check "catch an error"              [catch {expr {1 / 0}} msg]      1
check "  error message"             $msg                            "divide by zero"
set tmp [file join [pwd] build tcl_scratch.txt]
file mkdir [file dirname $tmp]
set fh [open $tmp w]
puts $fh "Error: net n1 has no driver"
puts $fh "Info: 42 cells"
puts $fh "Error: net n7 has no driver"
close $fh
set errors 0
set fh [open $tmp r]
while {[gets $fh l] >= 0} { if {[string match Error:* $l]} { incr errors } }
close $fh
check "count Error: lines in a file" $errors                        2
check "file rootname/extension"     [file rootname alu8.v][file extension alu8.v]  alu8.v

puts ""
if {$fails == 0} {
    puts "PASS: Tcl basics, $checks checks"
} else {
    puts "FAIL: $fails of $checks checks"
    exit 1
}
