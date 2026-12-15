"""Check the same register operations over AXI4-Lite and APB4."""
import os
import random

import cocotb
import pyuvm
from cocotb.clock import Clock
from cocotb.triggers import FallingEdge, Timer
from pyuvm import uvm_env, uvm_status_e, uvm_subscriber, uvm_test

from ral import Adapter, Registers
from vip import ApbDriver, ApbMonitor, AxiDriver, AxiMonitor, BusAgent, Raw, Transfer

AXI = os.environ["BUS"] == "axi"
WAITS = int(os.environ["WAITS"])
SEED = int(os.environ["SEED"])
OK = uvm_status_e.UVM_IS_OK
RO = 4 if AXI else 0


class Scoreboard(uvm_subscriber):
    """An independent model driven only by completed transfers at the pins."""
    def build_phase(self):
        self.ref = {0: 0, 4: 0xD0080000 if AXI else 0, 8: 0, 12: 0}
        self.checked = 0
        self.hits = set()
        self.errors_seen = set()

    def write(self, t):
        self.checked += 1
        if not AXI:
            assert t.stall == WAITS, f"expected {WAITS} waits, got {t.stall}"
        bad = t.addr not in self.ref or (t.write and t.addr == RO)
        expected_resp = (2 if AXI else 1) if bad else 0
        context = f"transfer {self.checked} addr={t.addr:#04x}"
        assert t.resp == expected_resp, f"{context} expected resp={expected_resp}, got {t.resp}"
        if bad:
            self.errors_seen.add((t.write, t.addr))
        elif t.write:
            lane_mask = sum(0xff << (8*i) for i in range(4) if t.strobe & (1 << i))
            self.ref[t.addr] = (self.ref[t.addr] & ~lane_mask) | (t.data & lane_mask)
            if AXI:
                self.ref[4] = 0xD0080000 | ((self.ref[4] + 1) & 0xffff)
            self.hits.add((t.addr, t.strobe))
        else:
            expected = self.ref[t.addr]
            assert t.data == expected, f"{context} expected {expected:#010x}, got {t.data:#010x}"


class Env(uvm_env):
    def build_phase(self):
        self.regs = Registers(AXI)
        self.agent = BusAgent("agent", self)
        self.agent.types = (AxiDriver, AxiMonitor) if AXI else (ApbDriver, ApbMonitor)
        self.sb = Scoreboard("sb", self)

    def connect_phase(self):
        if hasattr(self.agent, "seq"):
            self.regs.bus.set_sequencer(self.agent.seq, Adapter("adapter"))
        self.agent.mon.ap.connect(self.sb.analysis_export)


@pyuvm.test()
class RegisterTest(uvm_test):
    def build_phase(self):
        self.env = Env("env", self)

    async def raw(self, *args, **kwargs):
        await Raw(Transfer(*args, **kwargs)).start(self.env.agent.seq)

    async def run_phase(self):
        self.raise_objection()
        d = cocotb.top
        clk, reset, storage = (d.clk, d.rst_n, d.data) if AXI else (d.pclk, d.presetn, d.r2)
        regs, sb = self.env.regs, self.env.sb
        rng = random.Random(SEED)
        reset.value = 0
        cocotb.start_soon(Clock(clk, 10, unit="ns").start())
        await Timer(35, unit="ns")
        await FallingEdge(clk)
        reset.value = 1
        regs.reset()
        for reg in regs.words.values():
            assert await reg.read() == (OK, reg.get_reset())

        target = regs.DATA if AXI else regs.R2
        target.set(0x11223344)
        assert target.needs_update() and target.get_mirrored_value() == 0
        assert await target.update() == OK
        assert target.get_mirrored_value() == int(storage.value) == 0x11223344
        before = sb.checked
        assert await target.update() == OK and sb.checked == before

        # A raw access bypasses map auto-prediction. Inspect storage without
        # performing another transfer, then bring the mirror up to date.
        await self.raw(8, True, 0xAABBCCDD, 5, skew=3, stall=2)
        print(f"mirror={target.get_mirrored_value():08X} storage={int(storage.value):08X}")
        assert target.get_mirrored_value() == 0x11223344
        assert int(storage.value) == 0x11BB33DD
        assert await target.read() == (OK, 0x11BB33DD)
        assert target.get_mirrored_value() == 0x11BB33DD

        await self.raw(RO, True, 0xffffffff)
        await self.raw(0x10, True, 1)
        await self.raw(0x10)
        assert sb.errors_seen == {(True, RO), (True, 16), (False, 16)}

        # Cross the writable offsets with every possible four-bit byte enable.
        goals = {(addr, mask) for addr in regs.words if addr != RO for mask in range(16)}

        async def exercise(addr, mask):
            await self.raw(addr, True, rng.getrandbits(32), mask,
                           skew=rng.choice([-2, 0, 2]), stall=rng.randrange(4))
            await self.raw(addr, stall=rng.randrange(4))

        for _ in range(24):
            await exercise(rng.choice(sorted(regs.words.keys() - {RO})), rng.randrange(16))
        holes = sorted(goals - sb.hits)
        print(f"seed={SEED} initial={len(sb.hits)}/48 missing={len(holes)}")
        for addr, mask in holes:
            await exercise(addr, mask)
        for addr, reg in regs.words.items():
            status, value = await reg.read()
            assert status == OK
            if addr != RO:
                assert reg.get_mirrored_value() == value
        assert sb.hits == goals
        assert sb.checked == 14 + 2 * (24 + len(holes)), f"observed {sb.checked} transfers"
        print(f"D13 PASS checked={sb.checked} coverage=48/48 errors_checked=3")
        self.drop_objection()
