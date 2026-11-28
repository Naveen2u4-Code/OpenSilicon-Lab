/* D07 lab: insertion sort and a checksum. Exercises loads, stores, branches, calls
   and multiplication (__mulsi3 from libgcc). Exit code = checksum & 0xff. */
#define N 64
static int v[N];

static unsigned lcg(unsigned *s) { *s = *s * 1103515245u + 12345u; return *s >> 16; }

int main(void) {
    unsigned seed = 2026;
    for (int i = 0; i < N; i++) v[i] = (int)(lcg(&seed) % 1000) - 500;
    for (int i = 1; i < N; i++) {           /* insertion sort */
        int key = v[i], j = i - 1;
        while (j >= 0 && v[j] > key) { v[j + 1] = v[j]; j--; }
        v[j + 1] = key;
    }
    for (int i = 1; i < N; i++) if (v[i - 1] > v[i]) return 255;   /* not sorted */
    unsigned sum = 0;
    for (int i = 0; i < N; i++) sum = sum * 31u + (unsigned)v[i];
    return sum & 0xff;
}
