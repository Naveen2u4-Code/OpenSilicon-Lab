; D09 lab: the boot program, run by the sequencer in rtl/seq_master.sv.
; Assemble: python3 scripts/asm.py boot.s -o build/boot.hex        (FPGA)
;           python3 scripts/asm.py boot.s -o build/boot_sim.hex -D SIM   (fast simulation)

.equ UART   0x0000          ; peripheral bases (the memory map in rtl/apb_soc.sv)
.equ SPI    0x1000
.equ GPIO   0x2000

.ifdef SIM
.equ BAUDINC 16384          ; tick16 every 4 clocks: one bit = 64 clocks
.equ SPIDIV  1              ; SCK half-period 2 clocks
.equ PRESC   9              ; timer tick every 10 clocks
.equ TCMP    49             ; match every 500 clocks
.else
.equ BAUDINC 10066          ; 115200 baud from 12 MHz: 16 * 115200 * 65536 / 12e6
.equ SPIDIV  2              ; SCK = 12 MHz / (2 * 3) = 2 MHz
.equ PRESC   11999          ; 1 kHz timer tick
.equ TCMP    249            ; match every 250 ms: the LED toggles at 2 Hz
.endif

        WR   UART+0x08, BAUDINC         ; baud rate
        WR   SPI+0x08, SPIDIV<<8        ; SPI mode 0 (CPOL 0, CPHA 0), clock divider
        WR   GPIO+0x08, PRESC           ; timer prescaler
        WR   GPIO+0x0C, TCMP            ; timer compare
        WR   GPIO+0x18, 3               ; IRQ_ENABLE: timer match and button
        PUTS UART, "D09 SoC\r\n"

; read the SPI flash JEDEC ID: CS low, command 0x9F, then three bytes come back
        WR   SPI+0x0C, 1                ; CS active
        WR   SPI+0x00, 0x9F             ; command
        POLL SPI+0x04, 1, 0             ; wait while busy
        PUTS UART, "JEDEC "
        WR   SPI+0x00, 0x00             ; dummy byte clocks out the manufacturer ID
        POLL SPI+0x04, 1, 0
        RD   SPI+0x00
        PUTHEX UART
        WR   SPI+0x00, 0x00             ; memory type
        POLL SPI+0x04, 1, 0
        RD   SPI+0x00
        PUTHEX UART
        WR   SPI+0x00, 0x00             ; capacity
        POLL SPI+0x04, 1, 0
        RD   SPI+0x00
        PUTHEX UART
        WR   SPI+0x0C, 0                ; CS inactive
        PUTS UART, "\r\n"

; main loop: echo received characters, toggle the LED on every timer match,
; print '!' when the button is pressed
loop:   BEQ  UART+0x04, 2, 2, echo      ; STATUS.rx_valid
        BEQ  GPIO+0x14, 1, 1, blink     ; IRQ_STATUS.timer
        BEQ  GPIO+0x14, 2, 2, button    ; IRQ_STATUS.button
        JMP  loop
echo:   RD   UART+0x00                  ; reading DATA clears rx_valid
        POLL UART+0x04, 1, 0
        TXB  UART+0x00
        JMP  loop
blink:  XOR  GPIO+0x00, 1               ; toggle GPIO_OUT[0] (green LED)
        WR   GPIO+0x14, 1               ; clear the timer flag (write 1 to clear)
        JMP  loop
button: WR   GPIO+0x14, 2
        PUTS UART, "!"
        JMP  loop
