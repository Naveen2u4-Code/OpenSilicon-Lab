# Verification plan: alu_pipe (D11 lab)

| | |
|---|---|
| DUT | `rtl/alu_pipe.sv`: the D03 ALU (`rtl/alu8.v`) behind one register, with in_valid / out_valid |
| Level | IP (block) level |
| Specification | op table in `rtl/alu8.v`, interface contract in `rtl/alu_pipe.sv` |
| Reference model | `scoreboard::predict()` in `tb/alu_pkg.sv` |
| Simulator | Verilator 5 with z3 (constraint solver) |
| Sign-off | rand, corner and closure pass on 10 seeds; functional coverage 100 %; every assertion passes; every cover property hit; DUT code coverage reviewed |

## 1. Features and how each is checked

| ID | Feature | Check | Coverage |
|---|---|---|---|
| A1 | the 8 operations compute y as in the op table | scoreboard (reference model) | cg_op, cg_cross |
| A2 | Z and N agree with y | scoreboard, assertion a_zn | cp_zero |
| A3 | C: carry (ADD), borrow (SUB), shifted-out bit (shifts), 0 otherwise | scoreboard, assertion a_logic_cv | cp_sub_eq |
| A4 | V: signed overflow of ADD and SUB, 0 otherwise | scoreboard, assertion a_logic_cv | cp_add_ovf, cp_sub_ovf, cp_min_min |
| A5 | operand corner values 0x00, 0x7F, 0x80, 0xFF | scoreboard | cg_operands, cg_cross |
| P1 | a valid input gives a valid output one cycle later | assertion a_valid_next | cover c_back_to_back |
| P2 | no output without an input | assertion a_no_extra, scoreboard (orphan outputs) | cover c_gap |
| P3 | outputs hold while out_valid is 0 | assertion a_hold | cp_gap |
| P4 | outputs are never X while valid | assertion a_known | |
| R1 | reset clears out_valid and the outputs | assertion window after reset (disable iff) | |

## 2. Tests

| Test | Stimulus | Purpose |
|---|---|---|
| rand | `alu_tx`: uniform operands and ops, back to back | baseline; shows what unaimed random misses |
| corner | `alu_corner_tx`: corner operand classes, a == b, idle gaps | targets A3-A5 and P2-P3 |
| closure | `alu_corner_tx` until functional coverage is 100 % | measures how much stimulus closure needs |

## 3. Status

| Item | Status |
|---|---|
| `make` (three tests, seed 1) | pass |
| `make seeds` (closure, 10 seeds) | 100 % in 163 to 387 transactions |
| `make bugs` | every injected bug caught by corner and closure; rand (seed 1) misses BUG_1 to BUG_3 and catches BUG_4 only through an assertion |
| `make codecov TEST=rand` | 99.1 % DUT code coverage while functional coverage is 80 %, the same 99.1 % as the corner test that catches all four bugs: code coverage alone is not sign-off |
