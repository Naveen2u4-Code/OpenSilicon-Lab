# Capstone specification: an 8-bit, 1 MS/s SAR ADC with a digital back end

Version 1.0. Every design and verification decision in the project is checked against this
document. Change it only through a written change request agreed by the whole team.

## 1. What the chip does

It converts an analog voltage between 0 and VREF into 8-bit codes, one million times a
second, and buffers the codes in a FIFO until a host reads them.

```
            +-----------------------------------------------------------+
 vin  ----->| T/H --+--> comparator --cmp-->  SAR controller  --code--> FIFO |--> rdata, empty, count
            |       |        ^                  |      |                |   |<-- pop
            |       +--- C-DAC <----- dac[7:0] -+      +-- sample       |   |--> overflow
 VREF ----->|                                                           |   |<-- clr_ovf
            +-----------------------------------------------------------+
               analog front end (milestones A1-A3)      digital back end (milestones D1-D3)
```

## 2. Performance

| Parameter | Symbol | Min | Typ | Max | Unit | Conditions |
|---|---|---|---|---|---|---|
| Resolution | N | | 8 | | bit | |
| Sample rate | fs | | 1 | | MS/s | fclk = 10 MHz, 10 cycles per conversion |
| Input range | | 0 | | VREF | V | single-ended |
| Reference | VREF | | 1.8 | | V | external, ideal for this project |
| LSB | | | 7.03 | | mV | VREF / 256 |
| Effective number of bits | ENOB | 7.5 | | | bit | fin = 61.5 kHz, 0.98 full scale |
| Differential non-linearity | DNL | -0.5 | | 0.5 | LSB | no missing codes |
| Integral non-linearity | INL | -1 | | 1 | LSB | ideal-LSB definition |
| Comparator decision time | | | | 50 | ns | 1/100 LSB input, half a clock period |
| Comparator noise | | | | 0.2 | LSB rms | input-referred |
| FIFO depth | | | 16 | | words | |

## 3. Interfaces

| Signal | Dir | Description |
|---|---|---|
| clk | in | 10 MHz clock |
| rst_n | in | asynchronous active-low reset, synchronised on the chip (D04) |
| run | in | convert continuously while high; the conversion in progress always finishes |
| sample | out | to the T/H: track while high, hold from its falling edge |
| dac[7:0] | out | to the C-DAC: bit i switches the 2^i-unit capacitor group to VREF |
| cmp | in | from the comparator: 1 when vin >= vdac; valid before the rising edge |
| pop | in | host: remove the oldest code (ignored when empty) |
| rdata[7:0] | out | oldest code in the FIFO (fall-through), valid while !empty |
| empty, count[4:0] | out | FIFO status |
| overflow | out | sticky: a code arrived while the FIFO was full and was lost |
| clr_ovf | in | clear overflow |

## 4. Conversion timing

One conversion is 10 clock cycles: 1 SAMPLE cycle, 8 bit-trial cycles (MSB first), 1 DONE
cycle in which the code is written into the FIFO. During a bit trial the controller drives
`dac = result | trial`; the comparator decides at the falling edge; the controller keeps the
trial bit at the next rising edge if `cmp = 1`.

## 5. Verification requirements

1. With an ideal front end, every code equals floor(vin / LSB), in order, none lost.
2. Conversions are exactly 10 cycles apart while `run` is high.
3. A host slower than 1 code per 10 cycles fills the FIFO; lost codes set `overflow`; the
   codes that are kept stay in order.
4. ENOB, DNL and INL meet section 2 across Monte Carlo mismatch (model) and in the
   mixed-signal simulation with the designed comparator's measured noise and offset.
5. RTL is lint-clean (`verilator --lint-only -Wall`) and synthesises without latches.

## 6. Out of scope for version 1.0

Reference buffer, input driver, calibration, a serial host interface, power-down. Each is a
stretch goal (see the capstone page).
