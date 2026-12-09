"""D12 lab: sequence items (what to send) and sequences (in which order).

LineItem      one frame on a serial line. ErrLineItem and SkewLineItem extend it; a test
              swaps them in with a factory override, and no other file changes.
HostItem      one byte at the host interface.
*Seq          ordinary sequences: they run on one sequencer.
*VSeq         virtual sequences: they run on no sequencer and start others on several.
"""
import random

import cocotb
from cocotb.triggers import Timer
from pyuvm import ConfigDB, uvm_sequence, uvm_sequence_item

rng = random.Random()           # seeded by the test


# ------------------------------------------------------------------ items
class LineItem(uvm_sequence_item):
    """A frame: a good one at the nominal rate unless a derived class says otherwise."""

    def __init__(self, name="line_item"):
        super().__init__(name)
        self.data, self.stop_ok, self.gap = 0, True, 0    # gap: idle bits before the frame
        self.skew = 0                                     # clocks added to every bit
        self.glitch = False                               # a short low pulse before the frame
        self.start_ns = self.end_ns = 0.0                 # filled in by the monitor

    def randomize(self):
        self.data = rng.choice([0x00, 0xFF, 0x55, 0xAA]) if rng.random() < 0.3 else rng.randrange(256)
        self.gap = 0 if rng.random() < 0.5 else rng.randint(1, 5)

    def __str__(self):
        return f"0x{self.data:02x}{'' if self.stop_ok else ' BAD STOP'}"


class ErrLineItem(LineItem):
    """One frame in four has a bad stop bit; one in four is preceded by a glitch."""

    def randomize(self):
        super().randomize()
        self.stop_ok = rng.random() >= 0.25
        self.glitch = rng.random() < 0.25


class SkewLineItem(LineItem):
    """A sender whose clock is 3 % fast or slow (31 or 33 clocks per bit), back to back."""

    def randomize(self):
        super().randomize()
        self.gap = 0
        self.skew = rng.choice([-1, 1])


class HostItem(uvm_sequence_item):
    """A byte at the host interface. gap is in bit times."""

    def __init__(self, name="host_item"):
        super().__init__(name)
        self.data, self.ferr, self.gap = 0, False, 0

    def randomize(self):
        self.data = rng.randrange(256)
        self.gap = 0 if rng.random() < 0.5 else rng.randint(1, 5)

    def __str__(self):
        return "framing error" if self.ferr else f"0x{self.data:02x}"


# ------------------------------------------------------------------ sequences
class RandSeq(uvm_sequence):
    """n random items of type item_class. min_gap > 0 keeps the items apart."""

    def __init__(self, name="rand_seq", item_class=LineItem, n=10, min_gap=0):
        super().__init__(name)
        self.item_class, self.n, self.min_gap = item_class, n, min_gap

    async def body(self):
        for _ in range(self.n):
            item = self.item_class.create("item")   # the factory decides the real class
            await self.start_item(item)             # wait for the sequencer's grant
            item.randomize()                        # late: just before it is driven
            item.gap = max(item.gap, self.min_gap)
            await self.finish_item(item)            # wait until the driver calls item_done


class UartVSeq(uvm_sequence):
    """Base virtual sequence: finds the two sequencers the environment published."""

    def __init__(self, name="uart_vseq", n=40, min_gap=0):
        super().__init__(name)
        self.n, self.min_gap = n, min_gap

    async def pre_body(self):
        self.host_seqr = ConfigDB().get(None, "", "HOST_SEQR")
        self.line_seqr = ConfigDB().get(None, "", "LINE_SEQR")
        self.host_seq = RandSeq("host_seq", HostItem, self.n, self.min_gap)
        self.line_seq = RandSeq("line_seq", LineItem, self.n, self.min_gap)


class OneAtATimeVSeq(UartVSeq):
    """Transmit everything, then receive everything."""

    async def body(self):
        await self.host_seq.start(self.host_seqr)
        await Timer(5, unit="us")       # let the last frame leave
        await self.line_seq.start(self.line_seqr)


class DuplexVSeq(UartVSeq):
    """Both directions at once: the Python form of fork ... join."""

    async def body(self):
        a = cocotb.start_soon(self.host_seq.start(self.host_seqr))
        b = cocotb.start_soon(self.line_seq.start(self.line_seqr))
        await a
        await b
