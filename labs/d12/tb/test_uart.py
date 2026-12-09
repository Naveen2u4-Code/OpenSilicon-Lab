"""D12 lab: the tests. A test configures the environment, picks a virtual sequence and
raises the objection that keeps the run phase alive.

    make                    all five tests
    make TEST=ErrorTest     one test
"""
import os

import cocotb
import pyuvm
from cocotb.clock import Clock
from cocotb.triggers import Timer
from pyuvm import uvm_factory, uvm_test

from uart_env import UartEnv, topology
from uart_items import DuplexVSeq, ErrLineItem, LineItem, OneAtATimeVSeq, SkewLineItem, rng

SEED = int(os.environ.get("SEED", "1"))
N = int(os.environ.get("N", "40"))


class BaseTest(uvm_test):
    """Everything the tests share. It has no @pyuvm.test(), so it never runs itself."""

    def build_phase(self):
        rng.seed(SEED)          # every test starts from the seed, so it fails the same way alone
        self.env = UartEnv.create("env", self)

    def end_of_elaboration_phase(self):
        if os.environ.get("TOPOLOGY"):
            self.logger.info("topology\n" + "\n".join(topology(self)))

    def make_vseq(self):
        return OneAtATimeVSeq("vseq", n=N)

    async def run_phase(self):
        self.raise_objection()
        dut = cocotb.top
        dut.rst_n.value = 0
        cocotb.start_soon(Clock(dut.clk, 10, unit="ns").start())
        await Timer(105, unit="ns")
        dut.rst_n.value = 1
        await Timer(1, unit="us")
        await self.make_vseq().start(None)              # a virtual sequence: no sequencer
        await Timer(5, unit="us")                       # drain: the last frame must finish
        self.drop_objection()

    def report_phase(self):
        sb = self.env.sb
        print(f"{'PASS' if not sb.errors else 'FAIL'} {self.get_type_name()} errors={sb.errors}", flush=True)

    def final_phase(self):
        assert self.env.sb.errors == 0, f"{self.env.sb.errors} scoreboard errors"


@pyuvm.test()
class SmokeTest(BaseTest):
    """Eight bytes each way, well apart. Does anything work at all?"""

    def make_vseq(self):
        return OneAtATimeVSeq("vseq", n=8, min_gap=2)


@pyuvm.test()
class RandTest(BaseTest):
    """Random bytes and random gaps, one direction at a time."""


@pyuvm.test()
class ErrorTest(BaseTest):
    """The same sequence as RandTest, with bad stop bits and glitches: one override."""

    def build_phase(self):
        uvm_factory().set_type_override_by_type(LineItem, ErrLineItem)
        super().build_phase()


@pyuvm.test()
class SkewTest(BaseTest):
    """The same sequence again, from a sender 3 % off frequency."""

    def build_phase(self):
        uvm_factory().set_type_override_by_type(LineItem, SkewLineItem)
        super().build_phase()


@pyuvm.test()
class DuplexTest(BaseTest):
    """Both directions at once: a different virtual sequence."""

    def make_vseq(self):
        return DuplexVSeq("vseq", n=N)
