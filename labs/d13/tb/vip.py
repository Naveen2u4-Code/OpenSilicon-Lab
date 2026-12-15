"""D13 teaching VIP. One outstanding transfer, aligned words, active or passive."""
import cocotb
from cocotb.triggers import FallingEdge, RisingEdge
from pyuvm import (uvm_active_passive_enum, uvm_agent, uvm_analysis_port, uvm_driver, uvm_monitor,
                   uvm_sequence, uvm_sequence_item, uvm_sequencer)


class Transfer(uvm_sequence_item):
    def __init__(self, addr, write=False, data=0, strobe=15, skew=0, stall=0):
        super().__init__("transfer")
        self.addr, self.write, self.data = addr, write, data
        self.strobe = strobe if write else 0
        self.skew = skew    # W acceptance cycle minus AW acceptance cycle
        self.stall = stall  # response stalls requested on AXI, waits observed on APB
        self.resp = None


class Raw(uvm_sequence):
    """Bypass RAL to exercise byte enables, channel timing and illegal addresses."""
    def __init__(self, item):
        super().__init__("raw")
        self.item = item

    async def body(self):
        await self.start_item(self.item)
        await self.finish_item(self.item)


class Driver(uvm_driver):
    async def run_phase(self):
        d = cocotb.top
        for pin in self.inputs.split():
            getattr(d, pin).value = 0
        while True:
            item = await self.seq_item_port.get_next_item()
            await self.drive(d, item)
            self.seq_item_port.item_done()


class AxiDriver(Driver):
    inputs = "s_awvalid s_wvalid s_arvalid s_bready s_rready s_awaddr s_araddr s_wdata s_wstrb"

    async def drive(self, d, t):
        aw = w = ar = False
        stalls = t.stall
        for cycle in range(40):
            await FallingEdge(d.clk)
            d.s_awaddr.value = d.s_araddr.value = t.addr
            d.s_wdata.value = t.data
            d.s_wstrb.value = t.strobe
            d.s_awvalid.value = t.write and not aw and cycle >= -t.skew
            d.s_wvalid.value = t.write and not w and cycle >= t.skew
            d.s_arvalid.value = not t.write and not ar
            d.s_bready.value = t.write and stalls == 0
            d.s_rready.value = not t.write and stalls == 0
            await RisingEdge(d.clk)
            aw |= bool(d.s_awvalid.value and d.s_awready.value)
            w |= bool(d.s_wvalid.value and d.s_wready.value)
            ar |= bool(d.s_arvalid.value and d.s_arready.value)
            valid = d.s_bvalid.value if t.write else d.s_rvalid.value
            if valid:
                if stalls:
                    stalls -= 1
                    continue
                t.resp = int(d.s_bresp.value if t.write else d.s_rresp.value)
                if not t.write:
                    t.data = int(d.s_rdata.value)
                await FallingEdge(d.clk)
                d.s_bready.value = d.s_rready.value = 0
                return
        raise AssertionError(f"AXI timeout at {t.addr:#04x}")


class AxiMonitor(uvm_monitor):
    async def run_phase(self):
        d = cocotb.top
        aw = w = ar = held = None
        cycle = 0
        while True:
            await RisingEdge(d.clk)
            if not d.rst_n.value:
                aw = w = ar = held = None
                continue
            cycle += 1
            # Check BVALID before recording this edge's requests. Both handshakes
            # must have occurred on earlier edges, even when BREADY is low.
            response = None
            if d.s_bvalid.value:
                assert aw and w, "early BVALID before AW and W were both accepted"
                response = ("B", int(d.s_bresp.value))
                if d.s_bready.value:
                    t = Transfer(aw[0], True, w[0], w[1], w[2] - aw[1])
                    t.resp = response[1]
                    self.ap.write(t)
                    aw = w = None
            if d.s_rvalid.value:
                assert ar is not None, "RVALID without AR"
                response = ("R", int(d.s_rresp.value), int(d.s_rdata.value))
                if d.s_rready.value:
                    t = Transfer(ar, data=response[2])
                    t.resp = response[1]
                    self.ap.write(t)
                    ar = None
            assert held is None or held == response, "response changed under backpressure"
            held = response if (d.s_bvalid.value and not d.s_bready.value or
                                d.s_rvalid.value and not d.s_rready.value) else None
            if d.s_awvalid.value and d.s_awready.value:
                assert aw is None
                aw = int(d.s_awaddr.value), cycle
            if d.s_wvalid.value and d.s_wready.value:
                assert w is None
                w = int(d.s_wdata.value), int(d.s_wstrb.value), cycle
            if d.s_arvalid.value and d.s_arready.value:
                assert ar is None
                ar = int(d.s_araddr.value)


class ApbDriver(Driver):
    inputs = "psel penable paddr pwrite pwdata pstrb"

    async def drive(self, d, t):
        await FallingEdge(d.pclk)
        d.psel.value = 1
        d.paddr.value, d.pwrite.value = t.addr, t.write
        d.pwdata.value, d.pstrb.value = t.data, t.strobe
        await FallingEdge(d.pclk)
        d.penable.value = 1
        for _ in range(40):
            await RisingEdge(d.pclk)
            if d.pready.value:
                t.resp = int(d.pslverr.value)
                if not t.write:
                    t.data = int(d.prdata.value)
                await FallingEdge(d.pclk)
                d.psel.value = d.penable.value = 0
                return
        raise AssertionError(f"APB timeout at {t.addr:#04x}")


class ApbMonitor(uvm_monitor):
    async def run_phase(self):
        d = cocotb.top
        setup = None
        while True:
            await RisingEdge(d.pclk)
            if not d.presetn.value:
                setup = None
                continue
            if not d.psel.value:
                assert setup is None, "PSEL dropped before completion"
                continue
            pins = (int(d.paddr.value), bool(d.pwrite.value),
                    int(d.pwdata.value), int(d.pstrb.value))
            if not d.penable.value:
                assert setup is None, "ACCESS expected after SETUP"
                setup, waits = pins, 0
                assert pins[1] or not pins[3], "PSTRB during read"
            else:
                assert pins == setup, "missing SETUP or unstable APB request"
                if d.pready.value:
                    t = Transfer(*pins, stall=waits)
                    t.resp = int(d.pslverr.value)
                    if not t.write:
                        t.data = int(d.prdata.value)
                    self.ap.write(t)
                    setup = None
                else:
                    waits += 1


class BusAgent(uvm_agent):
    def build_phase(self):
        super().build_phase()
        driver, monitor = self.types
        self.mon = monitor("monitor", self)
        self.mon.ap = uvm_analysis_port("ap", self.mon)
        if self.get_is_active() == uvm_active_passive_enum.UVM_ACTIVE:
            self.seq = uvm_sequencer("seq", self)
            self.drv = driver("driver", self)

    def connect_phase(self):
        if self.get_is_active() == uvm_active_passive_enum.UVM_ACTIVE:
            self.drv.seq_item_port.connect(self.seq.seq_item_export)
