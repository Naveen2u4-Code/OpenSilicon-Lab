# D07 lab: start-up code. Sets the stack and global pointers, calls main(), and
# passes main's return value to the exit system call.
    .section .text.start
    .globl _start
_start:
    .option push
    .option norelax
    la   gp, __global_pointer$
    .option pop
    la   sp, __stack_top
    call main
    li   a7, 93               # exit(a0)
    ecall
1:  j    1b
