# D07 lab: self-checking test of all 37 RV32I instructions.
# Each TEST computes a value into t0 and compares it with the expected value in t1;
# on a mismatch the program exits with the test number, otherwise it exits with 0.
# Run it on the core and on QEMU: both must exit 0 with identical register traces.

#define CHECK(n, expect) li t1, expect; li a0, n; bne t0, t1, fail

    .option norelax               # keep "la" as auipc + addi (no gp-relative rewriting)
    .section .text.start
    .globl _start
_start:
    la   sp, __stack_top
    la   s0, data                 # s0 = scratch data area

# ---- U-type: LUI, AUIPC
    lui  t0, 0x12345
    CHECK(1, 0x12345000)
    auipc t0, 0                   # t0 = address of this instruction
    la   t2, 1f
1:  addi t2, t2, -12              # back over la (auipc + addi) to the auipc above
    sub  t0, t0, t2
    CHECK(2, 0)

# ---- register-immediate ALU
    li   t2, -5
    addi t0, t2, 7
    CHECK(3, 2)
    slti t0, t2, 0
    CHECK(4, 1)
    sltiu t0, t2, 0               # -5 is a huge unsigned number
    CHECK(5, 0)
    xori t0, t2, -1               # NOT
    CHECK(6, 4)
    ori  t0, x0, 0x7f0
    CHECK(7, 0x7f0)
    andi t0, t2, 0xff
    CHECK(8, 0xfb)
    slli t0, t2, 4
    CHECK(9, -80)
    srli t0, t2, 28
    CHECK(10, 0xf)
    srai t0, t2, 1                # arithmetic: keeps the sign
    CHECK(11, -3)

# ---- register-register ALU
    li   t2, 100
    li   t3, -7
    add  t0, t2, t3
    CHECK(12, 93)
    sub  t0, t3, t2
    CHECK(13, -107)
    li   t4, 3
    sll  t0, t2, t4
    CHECK(14, 800)
    slt  t0, t3, t2
    CHECK(15, 1)
    sltu t0, t3, t2
    CHECK(16, 0)
    xor  t0, t2, t3
    CHECK(17, 100 ^ -7)
    srl  t0, t3, t4
    CHECK(18, 0x1fffffff)
    sra  t0, t3, t4
    CHECK(19, -1)
    or   t0, t2, t4
    CHECK(20, 103)
    and  t0, t2, t3
    CHECK(21, 100 & -7)
    add  x0, t2, t2               # writes to x0 are discarded
    mv   t0, x0
    CHECK(22, 0)

# ---- stores and loads, every width and offset
    li   t2, 0x80c1d2e3
    sw   t2, 0(s0)
    lw   t0, 0(s0)
    CHECK(23, 0x80c1d2e3)
    lb   t0, 3(s0)
    CHECK(24, -128)
    lbu  t0, 3(s0)
    CHECK(25, 0x80)
    lh   t0, 2(s0)
    CHECK(26, 0xffff80c1)
    lhu  t0, 2(s0)
    CHECK(27, 0x80c1)
    li   t2, 0x55
    sb   t2, 1(s0)
    lw   t0, 0(s0)
    CHECK(28, 0x80c155e3)
    li   t2, 0x1234
    sh   t2, 2(s0)
    lw   t0, 0(s0)
    CHECK(29, 0x123455e3)
    li   t2, -1
    sw   t2, 4(s0)
    lw   t0, 4(s0)
    CHECK(30, -1)

# ---- branches: each one taken and not taken
    li   t2, -1
    li   t3, 1
    li   t0, 0
    beq  t2, t3, fail_b
    addi t0, t0, 1
    bne  t2, t3, 1f
    j    fail_b
1:  blt  t3, t2, fail_b
    blt  t2, t3, 1f
    j    fail_b
1:  bge  t2, t3, fail_b
    bge  t3, t2, 1f
    j    fail_b
1:  bltu t2, t3, fail_b           # unsigned: 0xffffffff > 1
    bltu t3, t2, 1f
    j    fail_b
1:  bgeu t3, t2, fail_b
    bgeu t2, t3, 1f
    j    fail_b
1:  beq  t2, t2, 1f
    j    fail_b
1:  CHECK(31, 1)

# ---- jumps: JAL and JALR link to pc + 4; JALR clears bit 0 of the target
    jal  ra, 1f
2:  j    fail_b
1:  la   t2, 2b
    sub  t0, ra, t2
    CHECK(32, 0)
    la   t2, 3f
    addi t2, t2, 1                # odd address: bit 0 must be ignored
    jalr ra, 0(t2)
    j    fail_b
3:  la   t2, 3b
    sub  t0, ra, t2
    CHECK(33, -4)

# ---- a loop: sum 1..10
    li   t0, 0
    li   t2, 10
1:  add  t0, t0, t2
    addi t2, t2, -1
    bnez t2, 1b
    CHECK(34, 55)
    fence                         # a no-op on this core

# ---- all passed: print and exit 0
    li   a7, 64
    li   a0, 1
    la   a1, msg
    la   a2, msgend
    sub  a2, a2, a1               # length of the message
    ecall
    li   a0, 0
    li   a7, 93
    ecall

fail_b:
    li   a0, 99
fail:
    li   a7, 93                   # exit(test number)
    ecall

    .data
msg:    .ascii "isa_test: all 34 tests passed\n"
msgend:
    .align 4
data:   .space 16
