/* D07 lab: one 64 KiB region at 0x10000 for code, data and stack. The same image runs
   on the core (rtl/mem.sv) and on qemu-riscv32 in user mode. */
OUTPUT_ARCH(riscv)
ENTRY(_start)
SECTIONS
{
  . = 0x10000;
  .text   : { *(.text.start) *(.text .text.*) }
  .rodata : { *(.rodata .rodata.* .srodata .srodata.*) }
  .data   : { *(.data .data.*) }
  __global_pointer$ = . + 0x800;
  .sdata  : { *(.sdata .sdata.*) }
  .bss    : { *(.sbss .sbss.*) *(.bss .bss.*) *(COMMON) }
  . = ALIGN(16);
  .stack (NOLOAD) : { . += 0x2000; __stack_top = .; }
  ASSERT(. <= 0x20000, "program does not fit in 64 KiB")
}
