"""D12 lab: two agents.

LineAgent  one serial line. Active (driver + sequencer + monitor) on rxd, where the
           testbench plays the far end; passive (monitor only) on txd, which the DUT drives.
HostAgent  the parallel host interface.

Each agent gets a config object from the ConfigDB. Nothing here names the test, the
scoreboard or the other agent, which is why an agent can be reused.
"""
from dataclasses import dataclass
from typing import Any

from cocotb.triggers import FallingEdge, RisingEdge, Timer
from cocotb.utils import get_sim_time
from pyuvm import (uvm_agent, uvm_analysis_port, uvm_driver, uvm_monitor, uvm_sequencer)

from uart_items import HostItem, LineItem

CLK_NS = 10


@dataclass
class UartCfg:
    dut: Any
    pin: Any = None         # LineAgent: the pin to drive and watch
    bit_clks: int = 32

    @property
    def bit_ns(self):
        return self.bit_clks * CLK_NS


# ------------------------------------------------------------------ serial line
class LineDriver(uvm_driver):
    def build_phase(self):
        self.cfg = self.cdb_get("cfg")

    async def run_phase(self):
        pin = self.cfg.pin
        pin.value = 1
        await RisingEdge(self.cfg.dut.rst_n)
        while True:
            it = await self.seq_item_port.get_next_item()
            await self.drive(pin, it)
            self.seq_item_port.item_done()

    async def drive(self, pin, it):
        if it.gap:
            await Timer(it.gap * self.cfg.bit_ns, unit="ns")
        if it.glitch:                                   # low for a quarter of a bit
            pin.value = 0
            await Timer(self.cfg.bit_ns // 4, unit="ns")
            pin.value = 1
            await Timer(2 * self.cfg.bit_ns, unit="ns")
        bit = self.cfg.bit_ns + it.skew * CLK_NS
        for b in [0] + [(it.data >> i) & 1 for i in range(8)]:
            pin.value = b
            await Timer(bit, unit="ns")
        if it.stop_ok:
            pin.value = 1
            await Timer(bit, unit="ns")
        else:                                           # low through the middle of the stop bit
            pin.value = 0
            await Timer(bit * 3 // 4, unit="ns")
            pin.value = 1
            await Timer(2 * bit, unit="ns")


class LineMonitor(uvm_monitor):
    """Rebuilds frames from the pin. It never drives and never compares."""

    def build_phase(self):
        self.cfg = self.cdb_get("cfg")
        self.ap = uvm_analysis_port("ap", self)
        self.glitches = 0

    async def run_phase(self):
        pin, bit = self.cfg.pin, self.cfg.bit_ns
        await RisingEdge(self.cfg.dut.rst_n)
        while True:
            await FallingEdge(pin)
            it = LineItem("seen")
            it.start_ns = get_sim_time("ns")
            await Timer(bit // 2, unit="ns")            # the middle of the start bit
            if pin.value == 1:
                self.glitches += 1
                continue
            for i in range(8):
                await Timer(bit, unit="ns")
                it.data |= int(pin.value) << i
            await Timer(bit, unit="ns")                 # the middle of the stop bit
            it.stop_ok = pin.value == 1
            it.end_ns = get_sim_time("ns") + bit / 2
            self.logger.debug("%s", it)
            self.ap.write(it)                           # to every subscriber
            if not it.stop_ok and pin.value == 0:
                await RisingEdge(pin)


class LineAgent(uvm_agent):
    def build_phase(self):
        super().build_phase()                           # reads is_active from the ConfigDB
        self.mon = LineMonitor.create("mon", self)
        if self.active():
            self.seqr = uvm_sequencer("seqr", self)
            self.drv = LineDriver.create("drv", self)

    def connect_phase(self):
        if self.active():
            self.drv.seq_item_port.connect(self.seqr.seq_item_export)


# ------------------------------------------------------------------ host interface
class HostDriver(uvm_driver):
    def build_phase(self):
        self.cfg = self.cdb_get("cfg")

    async def run_phase(self):
        dut = self.cfg.dut
        dut.tx_start.value = 0
        dut.tx_data.value = 0
        await RisingEdge(dut.rst_n)
        while True:
            it = await self.seq_item_port.get_next_item()
            if it.gap:
                await Timer(it.gap * self.cfg.bit_ns, unit="ns")
            await FallingEdge(dut.clk)                  # drive away from the active edge
            dut.tx_start.value = 1
            dut.tx_data.value = it.data
            await FallingEdge(dut.clk)
            dut.tx_start.value = 0
            while dut.tx_busy.value == 1:
                await FallingEdge(dut.clk)
            self.seq_item_port.item_done()


class HostMonitor(uvm_monitor):
    """Two analysis ports: bytes the DUT accepted for transmission, bytes it received."""

    def build_phase(self):
        self.cfg = self.cdb_get("cfg")
        self.tx_ap = uvm_analysis_port("tx_ap", self)
        self.rx_ap = uvm_analysis_port("rx_ap", self)

    async def run_phase(self):
        dut = self.cfg.dut
        await RisingEdge(dut.rst_n)
        while True:
            await RisingEdge(dut.clk)                   # reads the values before the edge
            if dut.tx_start.value == 1 and dut.tx_busy.value == 0:
                it = HostItem("tx")
                it.data = int(dut.tx_data.value)
                self.tx_ap.write(it)
            if dut.rx_valid.value == 1 or dut.rx_ferr.value == 1:
                it = HostItem("rx")
                it.ferr = dut.rx_ferr.value == 1
                it.data = int(dut.rx_data.value)
                self.rx_ap.write(it)


class HostAgent(uvm_agent):
    def build_phase(self):
        super().build_phase()
        self.mon = HostMonitor.create("mon", self)
        if self.active():
            self.seqr = uvm_sequencer("seqr", self)
            self.drv = HostDriver.create("drv", self)

    def connect_phase(self):
        if self.active():
            self.drv.seq_item_port.connect(self.seqr.seq_item_export)
