"""D12 lab: the environment: three agents, a scoreboard and a coverage collector.

    uvm_test_top
      env
        host      HostAgent, active        host interface
        line_rx   LineAgent, active        rxd: the testbench sends frames to the DUT
        line_tx   LineAgent, passive       txd: the DUT sends, the monitor watches
        sb        Scoreboard
        cov       Coverage
"""
import cocotb
from pyuvm import (ConfigDB, uvm_active_passive_enum, uvm_component, uvm_env, uvm_scoreboard,
                   uvm_subscriber, uvm_tlm_analysis_fifo)

from uart_agents import HostAgent, LineAgent, UartCfg


class Scoreboard(uvm_scoreboard):
    """Two independent comparisons, each between an expected and an actual stream:
        transmit   bytes the host gave the DUT   against  frames seen on txd
        receive    frames seen on rxd            against  bytes (or errors) the host got"""

    def build_phase(self):
        self.tx_exp = uvm_tlm_analysis_fifo("tx_exp", self)
        self.tx_act = uvm_tlm_analysis_fifo("tx_act", self)
        self.rx_exp = uvm_tlm_analysis_fifo("rx_exp", self)
        self.rx_act = uvm_tlm_analysis_fifo("rx_act", self)
        self.matched, self.errors = {"transmit": 0, "receive": 0}, 0

    async def run_phase(self):
        cocotb.start_soon(self.compare("transmit", self.tx_exp, self.tx_act))
        cocotb.start_soon(self.compare("receive", self.rx_exp, self.rx_act))

    async def compare(self, name, exp_fifo, act_fifo):
        while True:
            exp = await exp_fifo.get()
            act = await act_fifo.get()
            # for both directions: was it a good frame, and if so which byte
            e = (getattr(exp, "stop_ok", True), exp.data)
            a = (getattr(act, "stop_ok", True) and not getattr(act, "ferr", False), act.data)
            if e == a or (not e[0] and not a[0]):       # the data of a bad frame is not compared
                self.matched[name] += 1
            else:
                self.error(f"{name}: expected {exp}, got {act}")

    def error(self, msg):
        self.errors += 1
        if self.errors <= 3:
            self.logger.error(msg)

    def check_phase(self):
        for name, f in (("tx_exp", self.tx_exp), ("tx_act", self.tx_act),
                        ("rx_exp", self.rx_exp), ("rx_act", self.rx_act)):
            if f.used():
                self.error(f"{f.used()} item(s) left in {name} with nothing to compare against")
        if not any(self.matched.values()) and not self.errors:
            self.error("nothing was compared")

    def report_phase(self):
        m = self.matched
        self.logger.info(f"matched: transmit {m['transmit']}, receive {m['receive']}; errors: {self.errors}")


class Coverage(uvm_subscriber):
    """Subscribes to the rxd monitor (write) and, through a FIFO, to the txd monitor."""
    BINS = ("rx good", "rx bad stop", "rx back to back", "rx after a gap", "rx 0x00", "rx 0xff",
            "tx back to back", "tx after a gap", "glitch", "both directions at once")

    def build_phase(self):
        self.tx_fifo = uvm_tlm_analysis_fifo("tx_fifo", self)
        self.rx, self.glitch_mon = [], None

    def write(self, item):
        self.rx.append(item)

    def extract_phase(self):
        tx = []
        while self.tx_fifo.can_get():
            tx.append(self.tx_fifo.try_get()[1])
        hits = dict.fromkeys(self.BINS, 0)
        for it in self.rx:
            hits["rx good" if it.stop_ok else "rx bad stop"] += 1
            hits["rx 0x00"] += it.stop_ok and it.data == 0x00
            hits["rx 0xff"] += it.stop_ok and it.data == 0xFF
            hits["both directions at once"] += any(it.start_ns < t.end_ns and t.start_ns < it.end_ns for t in tx)
        for name, items in (("rx", self.rx), ("tx", tx)):
            for p, q in zip(items, items[1:]):
                near = q.start_ns - p.end_ns < 160      # less than half a bit
                hits[f"{name} back to back" if near else f"{name} after a gap"] += 1
        hits["glitch"] = self.glitch_mon.glitches
        self.hits = hits

    def report_phase(self):
        miss = [b for b in self.BINS if not self.hits[b]]
        n = len(self.BINS)
        self.logger.info(f"coverage {n - len(miss)}/{n}" + (f"; not hit: {', '.join(miss)}" if miss else ""))


class UartEnv(uvm_env):
    def build_phase(self):                              # top-down: configure, then create
        dut = cocotb.top
        ConfigDB().set(self, "host*", "cfg", UartCfg(dut))
        ConfigDB().set(self, "line_rx*", "cfg", UartCfg(dut, pin=dut.rxd))
        ConfigDB().set(self, "line_tx*", "cfg", UartCfg(dut, pin=dut.txd))
        ConfigDB().set(self, "line_tx", "is_active", uvm_active_passive_enum.UVM_PASSIVE)
        self.host = HostAgent.create("host", self)
        self.line_rx = LineAgent.create("line_rx", self)
        self.line_tx = LineAgent.create("line_tx", self)
        self.sb = Scoreboard.create("sb", self)
        self.cov = Coverage.create("cov", self)

    def connect_phase(self):                            # bottom-up: children are complete
        self.host.mon.tx_ap.connect(self.sb.tx_exp.analysis_export)
        self.line_tx.mon.ap.connect(self.sb.tx_act.analysis_export)
        self.line_rx.mon.ap.connect(self.sb.rx_exp.analysis_export)
        self.host.mon.rx_ap.connect(self.sb.rx_act.analysis_export)
        self.line_rx.mon.ap.connect(self.cov.analysis_export)           # one port, two subscribers
        self.line_tx.mon.ap.connect(self.cov.tx_fifo.analysis_export)
        self.cov.glitch_mon = self.line_rx.mon
        ConfigDB().set(None, "*", "HOST_SEQR", self.host.seqr)          # for virtual sequences
        ConfigDB().set(None, "*", "LINE_SEQR", self.line_rx.seqr)


def topology(comp: uvm_component, depth=0):
    """Lines of the component tree, without the TLM ports and FIFOs."""
    if type(comp).__module__.startswith("pyuvm") and type(comp).__name__ != "uvm_sequencer":
        return []
    note = ""
    if hasattr(comp, "is_active"):
        note = "  active" if comp.active() else "  passive"
    out = [f"{'  ' * depth}{comp.get_name():<{24 - 2 * depth}} {type(comp).__name__}{note}"]
    for c in comp.get_children():
        out += topology(c, depth + 1)
    return out
