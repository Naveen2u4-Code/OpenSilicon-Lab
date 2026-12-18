"""Cross-check the streaming receiver against a software transmitter."""
import zlib

import cocotb
from cocotb.clock import Clock
from cocotb.triggers import FallingEdge, ReadOnly, RisingEdge


def frame(payload):
    header = bytes.fromhex("020000000002 020000000001 88b5")
    body = header + payload.ljust(46, b"\0")
    return body + zlib.crc32(body).to_bytes(4, "little")


@cocotb.test()
async def check_frames(dut):
    dut.rst_n.value = dut.valid.value = dut.last.value = dut.data.value = 0
    cocotb.start_soon(Clock(dut.clk, 10, unit="ns").start())

    async def cycle(byte=0, valid=True, last=False, good=False, reset=False):
        await FallingEdge(dut.clk)
        dut.rst_n.value = int(not reset)
        dut.data.value = byte
        dut.valid.value = int(valid)
        dut.last.value = int(last)
        await RisingEdge(dut.clk)
        await ReadOnly()
        assert int(dut.done.value) == (valid and last and not reset)
        assert int(dut.good.value) == good

    async def send(name, packet, expected, gaps=False):
        for i, byte in enumerate(packet):
            if gaps and i % 7 == 0:
                await cycle(0xFF, valid=False, last=True)
            end = i == len(packet) - 1
            await cycle(byte, last=end, good=end and expected)
        dut._log.info("%s bytes=%d good=%d", name, len(packet), expected)

    await cycle(reset=True)
    short = frame(b"123456789")
    await send("padded", short, True)
    for name, offset in (("header", 0), ("payload", 14), ("pad", 59), ("FCS", 63)):
        damaged = bytearray(short)
        damaged[offset] ^= 1
        await send("flipped " + name, damaged, False)
    await send("reversed FCS", short[:-4] + short[-4:][::-1], False)
    await send("no pad", frame(bytes(range(46))), True, gaps=True)
    for byte in short[:20]:
        await cycle(byte)
    await cycle(reset=True, last=True)
    await send("after reset", frame(bytes(i % 256 for i in range(1500))), True)
    await cycle(valid=False)
    dut._log.info("D14 PASS · 3 accepted, 5 rejected")
