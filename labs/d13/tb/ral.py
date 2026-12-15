"""The D08 register maps. Both agents accept the same transaction type."""
from pyuvm import (uvm_access_e, uvm_endianness_e, uvm_reg, uvm_reg_adapter,
                   uvm_reg_block, uvm_reg_field, uvm_status_e)

from vip import Transfer


class Adapter(uvm_reg_adapter):
    def reg2bus(self, rw):
        # RAL accesses whole words. Raw sequences also drive partial writes.
        return Transfer(rw.addr, rw.kind == uvm_access_e.UVM_WRITE, rw.data)

    def bus2reg(self, item, rw):
        rw.data = item.data
        rw.status = uvm_status_e.UVM_IS_OK if item.resp == 0 else uvm_status_e.UVM_NOT_OK


class Registers(uvm_reg_block):
    def __init__(self, axi):
        super().__init__("regs")
        self.bus = self.create_map("bus", 0, 4, uvm_endianness_e.UVM_LITTLE_ENDIAN)
        names = ("CTRL", "STATUS", "DATA", "SCRATCH") if axi else ("ID", "R1", "R2", "R3")
        self.words = {}
        for addr, name in zip(range(0, 16, 4), names):
            reg = uvm_reg(name, 32)
            reg.configure(self)
            rights = "RO" if name in ("STATUS", "ID") else "RW"
            if name == "STATUS":
                uvm_reg_field("writes").configure(reg, 16, 0, "RO", True, 0, True, False, False)
                uvm_reg_field("tag").configure(reg, 16, 16, "RO", False, 0xD008, True, False, False)
            else:
                uvm_reg_field("value").configure(reg, 32, 0, rights, False, 0, True, False, False)
            self.bus.add_reg(reg, addr, rights)
            self.words[addr] = reg
            setattr(self, name, reg)
        self.lock_model()
        self.bus.set_auto_predict(True)
