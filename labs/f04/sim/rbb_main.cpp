// F04 lab: the board, simulated by Verilator, with a JTAG port that OpenOCD can drive.
//
// OpenOCD's "remote_bitbang" adapter sends one character per pin change over TCP:
//   '0'..'7'  set TCK, TMS, TDI (value = TCK*4 + TMS*2 + TDI)
//   'R'       read TDO; we answer '0' or '1'
//   'B' 'b'   blink an LED (ignored)      'r'..'u' resets (ignored, the TAP has no TRST)
//   'Q'       quit
// Every pin change also advances the 12 MHz clock by CLK_PER_CMD cycles, so simulated time
// moves only while OpenOCD talks to us. A run is therefore the same every time; to let time
// pass, the OpenOCD script uses "runtest N" (N idle TCK cycles).
//
// The button is pressed PRESSES times, with bouncing contacts, and a UART receiver prints
// what the design sends.
#include "Vtop.h"
#include "verilated.h"
#include <arpa/inet.h>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <netinet/in.h>
#include <string>
#include <sys/socket.h>
#include <unistd.h>

static Vtop *top;
static uint64_t cyc = 0;
static const int CLK_PER_CMD = 2;
static const int CLKS_PER_BIT = 104;          // must match the design: 115200 baud at 12 MHz
static const int PRESSES = 3;
static const uint64_t FIRST = 150000, EVERY = 60000, HOLD = 20000;

// ---------------------------------------------------------------- the bouncing button
static uint32_t lcg = 12345;
static uint32_t rnd(uint32_t n) { lcg = lcg * 1103515245u + 12345u; return (lcg >> 8) % n; }
static uint64_t next_change = FIRST;
static int changes_left = 0, phase = 0, level = 1, target = 1;   // phase: 0..2*PRESSES

static void button() {
  if (phase >= 2 * PRESSES || cyc < next_change) return;
  if (changes_left == 0) {                     // start a press (even phase) or a release (odd)
    target = (phase % 2 == 0) ? 0 : 1;
    changes_left = 4 + rnd(6);
  }
  changes_left--;
  level = (changes_left % 2 == 0) ? target : !target;   // the last change lands on target
  if (changes_left > 0) next_change = cyc + 20 + rnd(600);  // contacts bounce for a while
  else {
    level = target;
    phase++;
    next_change = (phase % 2 == 1) ? cyc + HOLD : FIRST + (phase / 2) * EVERY;
  }
  top->btn_n = level;
}

// ---------------------------------------------------------------- UART receiver
static int rx_bit = -1, rx_cnt = 0, rx_prev = 1;
static uint8_t rx_byte = 0;
static std::string line, last_line;
static void uart() {
  int tx = top->tx;
  if (rx_bit < 0) {
    if (rx_prev && !tx) { rx_bit = 0; rx_cnt = CLKS_PER_BIT / 2; }  // start bit: wait half a bit
  } else if (--rx_cnt == 0) {
    rx_cnt = CLKS_PER_BIT;
    if (rx_bit >= 1 && rx_bit <= 8) rx_byte = (rx_byte >> 1) | (tx ? 0x80 : 0);
    if (++rx_bit == 10) {
      rx_bit = -1;
      if (rx_byte == '\n') {
        printf("[%8.3f ms] uart  \"%s\"\n", cyc / 12000.0, line.c_str());
        fflush(stdout);
        last_line = line; line.clear();
      } else if (rx_byte != '\r') line += (char)rx_byte;
    }
  }
  rx_prev = tx;
}

static void step() {
  top->clk = 0; top->eval();
  top->clk = 1; top->eval();
  cyc++;
  button();
  uart();
}

int main(int argc, char **argv) {
  Verilated::commandArgs(argc, argv);
  top = new Vtop;
  top->btn_n = 1; top->tck = 0; top->tms = 1; top->tdi = 0;
  int port = getenv("RBB_PORT") ? atoi(getenv("RBB_PORT")) : 44853;

  int srv = socket(AF_INET, SOCK_STREAM, 0), one = 1;
  setsockopt(srv, SOL_SOCKET, SO_REUSEADDR, &one, sizeof one);
  sockaddr_in a{};
  a.sin_family = AF_INET; a.sin_port = htons(port); a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
  if (bind(srv, (sockaddr *)&a, sizeof a) || listen(srv, 1)) { perror("bind"); return 1; }
  printf("board: waiting for OpenOCD on port %d\n", port); fflush(stdout);
  int c = accept(srv, nullptr, nullptr);
  printf("board: OpenOCD connected\n"); fflush(stdout);

  char buf[4096];
  bool quit = false;
  while (!quit) {
    ssize_t n = recv(c, buf, sizeof buf, 0);
    if (n <= 0) break;
    std::string reply;
    for (ssize_t i = 0; i < n; i++) {
      char ch = buf[i];
      if (ch >= '0' && ch <= '7') {
        int v = ch - '0';
        top->tck = (v >> 2) & 1; top->tms = (v >> 1) & 1; top->tdi = v & 1;
        for (int k = 0; k < CLK_PER_CMD; k++) step();
      } else if (ch == 'R') {
        top->eval();
        reply += top->tdo ? '1' : '0';
      } else if (ch == 'Q') {
        quit = true;
      }
    }
    if (!reply.empty()) send(c, reply.data(), reply.size(), 0);
  }
  printf("board: OpenOCD left after %.3f ms of simulated time; last UART line \"%s\"\n",
         cyc / 12000.0, last_line.c_str());
  close(c); close(srv);
  top->final();
  delete top;
  return 0;
}
