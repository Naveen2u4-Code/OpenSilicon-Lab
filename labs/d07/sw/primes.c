/* D07 lab: sieve of Eratosthenes; returns the number of primes below 2000 (303 ->
   exit code 303 & 0xff = 47). Byte loads and stores in a tight loop. */
#define LIMIT 2000
static unsigned char composite[LIMIT];

int main(void) {
    int count = 0;
    for (int i = 2; i < LIMIT; i++) {
        if (composite[i]) continue;
        count++;
        for (int j = i + i; j < LIMIT; j += i) composite[j] = 1;
    }
    return count;
}
