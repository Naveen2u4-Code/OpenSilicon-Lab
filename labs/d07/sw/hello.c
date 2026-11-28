/* D07 lab: a C program with no C library. Prints through the write system call,
   formats numbers by hand (division comes from libgcc: RV32I has no divide). */
static int sys_write(const char *s, int n) {
    register int a0 asm("a0") = 1;
    register const char *a1 asm("a1") = s;
    register int a2 asm("a2") = n;
    register int a7 asm("a7") = 64;
    asm volatile("ecall" : "+r"(a0) : "r"(a1), "r"(a2), "r"(a7) : "memory");
    return a0;
}
static void puts_(const char *s) { int n = 0; while (s[n]) n++; sys_write(s, n); }
static void putu(unsigned v) {
    char buf[12]; int i = 11; buf[i] = 0;
    do { buf[--i] = '0' + v % 10; v /= 10; } while (v);
    puts_(buf + i);
}

int main(void) {
    puts_("Hello from RV32I!\n");
    unsigned a = 0, b = 1;
    puts_("fib:");
    for (int i = 0; i < 20; i++) {          /* Fibonacci numbers below 10,000 */
        puts_(" "); putu(a);
        unsigned t = a + b; a = b; b = t;
    }
    puts_("\n");
    return 0;
}
