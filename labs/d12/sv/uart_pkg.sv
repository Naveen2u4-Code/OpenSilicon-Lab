// D12 lab: the UART environment in SystemVerilog UVM. Same components and tests as tb/*.py
// (coverage is left out: D11 showed covergroups).
`timescale 1ns/1ps
package uart_pkg;
  import uvm_pkg::*;
  `include "uvm_macros.svh"

  parameter int BIT = 32;                        // clocks per bit

  // ---------------------------------------------------------------- items
  class line_item extends uvm_sequence_item;
    rand bit [7:0] data;
    rand bit       stop_ok, glitch;
    rand int       gap, skew;                    // idle bits before; clocks added to each bit
    constraint c_gap  { gap dist { 0 := 5, [1:5] := 1 }; }
    constraint c_kind { stop_ok == 1; glitch == 0; skew == 0; }
    `uvm_object_utils(line_item)                 // registers the class with the factory
    function new(string name = "line_item"); super.new(name); endfunction
    virtual function string convert2string();
      string s = $sformatf("0x%02h", data);
      if (!stop_ok) s = {s, " BAD STOP"};
      return s;
    endfunction
  endclass

  class err_line_item extends line_item;
    constraint c_err { stop_ok dist { 1 := 3, 0 := 1 }; glitch dist { 0 := 3, 1 := 1 }; skew == 0; }
    `uvm_object_utils(err_line_item)
    function new(string name = "err_line_item");
      super.new(name);
      c_kind.constraint_mode(0);                 // otherwise stop_ok == 1 leaves dist nothing to choose
    endfunction
  endclass

  class skew_line_item extends line_item;
    constraint c_skew { stop_ok == 1; glitch == 0; skew inside {-1, 1}; gap == 0; }
    `uvm_object_utils(skew_line_item)
    function new(string name = "skew_line_item");
      super.new(name);
      c_kind.constraint_mode(0);  c_gap.constraint_mode(0);
    endfunction
  endclass

  class host_item extends uvm_sequence_item;
    rand bit [7:0] data;
    rand int       gap;
    bit            ferr;
    constraint c_gap { gap dist { 0 := 5, [1:5] := 1 }; }
    `uvm_object_utils(host_item)
    function new(string name = "host_item"); super.new(name); endfunction
    virtual function string convert2string();
      return ferr ? "framing error" : $sformatf("0x%02h", data);
    endfunction
  endclass

  // ---------------------------------------------------------------- line agent
  class line_driver extends uvm_driver #(line_item);
    `uvm_component_utils(line_driver)
    virtual line_if vif;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      super.build_phase(phase);
      if (!uvm_config_db#(virtual line_if)::get(this, "", "vif", vif))
        `uvm_fatal("NOVIF", "no line_if for this driver")
    endfunction
    task hold(bit v, int clks);
      vif.pin = v;
      repeat (clks) @(negedge vif.clk);
    endtask
    task run_phase(uvm_phase phase);
      vif.pin = 1;
      @(posedge vif.rst_n);
      forever begin
        seq_item_port.get_next_item(req);        // req is declared by uvm_driver
        drive(req);
        seq_item_port.item_done();
      end
    endtask
    task drive(line_item it);
      int b = BIT + it.skew;
      if (it.gap > 0) hold(1, it.gap * BIT);
      if (it.glitch) begin hold(0, BIT/4); hold(1, 2*BIT); end
      hold(0, b);
      for (int i = 0; i < 8; i++) hold(it.data[i], b);
      if (it.stop_ok) hold(1, b);
      else begin hold(0, b*3/4); hold(1, 2*b); end
    endtask
  endclass

  class line_monitor extends uvm_monitor;
    `uvm_component_utils(line_monitor)
    virtual line_if vif;
    uvm_analysis_port #(line_item) ap;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      super.build_phase(phase);
      ap = new("ap", this);
      if (!uvm_config_db#(virtual line_if)::get(this, "", "vif", vif))
        `uvm_fatal("NOVIF", "no line_if for this monitor")
    endfunction
    task run_phase(uvm_phase phase);
      line_item it;
      @(posedge vif.rst_n);
      forever begin
        @(negedge vif.pin);
        it = line_item::type_id::create("it");   // a new object for every frame
        repeat (BIT/2) @(posedge vif.clk);
        if (vif.pin) continue;                   // a glitch
        for (int i = 0; i < 8; i++) begin
          repeat (BIT) @(posedge vif.clk);
          it.data[i] = vif.pin;
        end
        repeat (BIT) @(posedge vif.clk);
        it.stop_ok = vif.pin;
        `uvm_info("MON", it.convert2string(), UVM_HIGH)
        ap.write(it);
        if (!vif.pin) @(posedge vif.pin);
      end
    endtask
  endclass

  class line_agent extends uvm_agent;
    `uvm_component_utils(line_agent)
    line_monitor                mon;
    line_driver                 drv;
    uvm_sequencer #(line_item)  seqr;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      super.build_phase(phase);                  // reads is_active from the config_db
      mon = line_monitor::type_id::create("mon", this);
      if (get_is_active() == UVM_ACTIVE) begin
        drv  = line_driver::type_id::create("drv", this);
        seqr = uvm_sequencer#(line_item)::type_id::create("seqr", this);
      end
    endfunction
    function void connect_phase(uvm_phase phase);
      if (get_is_active() == UVM_ACTIVE) drv.seq_item_port.connect(seqr.seq_item_export);
    endfunction
  endclass

  // ---------------------------------------------------------------- host agent
  class host_driver extends uvm_driver #(host_item);
    `uvm_component_utils(host_driver)
    virtual uart_if vif;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      super.build_phase(phase);
      if (!uvm_config_db#(virtual uart_if)::get(this, "", "vif", vif)) `uvm_fatal("NOVIF", "no uart_if")
    endfunction
    task run_phase(uvm_phase phase);
      vif.tx_start = 0;  vif.tx_data = 0;
      @(posedge vif.rst_n);
      forever begin
        seq_item_port.get_next_item(req);
        repeat (req.gap * BIT) @(negedge vif.clk);
        @(negedge vif.clk);
        vif.tx_start = 1;  vif.tx_data = req.data;
        @(negedge vif.clk);
        vif.tx_start = 0;
        while (vif.tx_busy) @(negedge vif.clk);
        seq_item_port.item_done();
      end
    endtask
  endclass

  class host_monitor extends uvm_monitor;
    `uvm_component_utils(host_monitor)
    virtual uart_if vif;
    uvm_analysis_port #(host_item) tx_ap, rx_ap;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      super.build_phase(phase);
      tx_ap = new("tx_ap", this);  rx_ap = new("rx_ap", this);
      if (!uvm_config_db#(virtual uart_if)::get(this, "", "vif", vif)) `uvm_fatal("NOVIF", "no uart_if")
    endfunction
    task run_phase(uvm_phase phase);
      host_item it;
      @(posedge vif.rst_n);
      forever begin
        @(negedge vif.clk); #4;                  // 1 ns before the rising edge: all settled
        if (vif.tx_start && !vif.tx_busy) begin
          it = host_item::type_id::create("tx");  it.data = vif.tx_data;  tx_ap.write(it);
        end
        if (vif.rx_valid || vif.rx_ferr) begin
          it = host_item::type_id::create("rx");  it.data = vif.rx_data;  it.ferr = vif.rx_ferr;  rx_ap.write(it);
        end
      end
    endtask
  endclass

  class host_agent extends uvm_agent;
    `uvm_component_utils(host_agent)
    host_monitor               mon;
    host_driver                drv;
    uvm_sequencer #(host_item) seqr;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      super.build_phase(phase);
      mon  = host_monitor::type_id::create("mon", this);
      drv  = host_driver::type_id::create("drv", this);
      seqr = uvm_sequencer#(host_item)::type_id::create("seqr", this);
    endfunction
    function void connect_phase(uvm_phase phase);
      drv.seq_item_port.connect(seqr.seq_item_export);
    endfunction
  endclass

  // ---------------------------------------------------------------- scoreboard
  class scoreboard extends uvm_scoreboard;
    `uvm_component_utils(scoreboard)
    uvm_tlm_analysis_fifo #(host_item) tx_exp, rx_act;
    uvm_tlm_analysis_fifo #(line_item) tx_act, rx_exp;
    int matched;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      super.build_phase(phase);
      tx_exp = new("tx_exp", this);  tx_act = new("tx_act", this);
      rx_exp = new("rx_exp", this);  rx_act = new("rx_act", this);
    endfunction
    task run_phase(uvm_phase phase);
      fork
        forever begin                            // transmit: host bytes against frames on txd
          host_item h;  line_item l;
          tx_exp.get(h);  tx_act.get(l);
          compare("transmit", l.stop_ok && l.data == h.data, h.convert2string(), l.convert2string());
        end
        forever begin                            // receive: frames on rxd against host bytes
          host_item h;  line_item l;
          rx_exp.get(l);  rx_act.get(h);
          compare("receive", l.stop_ok ? (!h.ferr && l.data == h.data) : h.ferr, l.convert2string(), h.convert2string());
        end
      join
    endtask
    function void compare(string dir, bit ok, string e, string a);
      if (ok) matched++;
      else `uvm_error("SB", $sformatf("%s: expected %s, got %s", dir, e, a))
    endfunction
    function void check_phase(uvm_phase phase);
      int left = tx_exp.used() + tx_act.used() + rx_exp.used() + rx_act.used();
      if (left != 0)    `uvm_error("SB", $sformatf("%0d items left with nothing to compare against", left))
      if (matched == 0) `uvm_error("SB", "nothing matched")
    endfunction
    function void report_phase(uvm_phase phase);
      `uvm_info("SB", $sformatf("%0d comparisons matched", matched), UVM_LOW)
    endfunction
  endclass

  // ---------------------------------------------------------------- environment
  class virtual_sequencer extends uvm_sequencer;
    `uvm_component_utils(virtual_sequencer)
    uvm_sequencer #(host_item) host_seqr;        // handles only: it sends no items itself
    uvm_sequencer #(line_item) line_seqr;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
  endclass

  class uart_env extends uvm_env;
    `uvm_component_utils(uart_env)
    host_agent         host;
    line_agent         line_rx, line_tx;
    scoreboard         sb;
    virtual_sequencer  vseqr;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      super.build_phase(phase);
      uvm_config_db#(uvm_active_passive_enum)::set(this, "line_tx", "is_active", UVM_PASSIVE);
      host    = host_agent::type_id::create("host", this);
      line_rx = line_agent::type_id::create("line_rx", this);
      line_tx = line_agent::type_id::create("line_tx", this);
      sb      = scoreboard::type_id::create("sb", this);
      vseqr   = virtual_sequencer::type_id::create("vseqr", this);
    endfunction
    function void connect_phase(uvm_phase phase);
      host.mon.tx_ap.connect(sb.tx_exp.analysis_export);
      line_tx.mon.ap.connect(sb.tx_act.analysis_export);
      line_rx.mon.ap.connect(sb.rx_exp.analysis_export);
      host.mon.rx_ap.connect(sb.rx_act.analysis_export);
      vseqr.host_seqr = host.seqr;
      vseqr.line_seqr = line_rx.seqr;
    endfunction
  endclass

  // ---------------------------------------------------------------- sequences
  class rand_seq #(type T = line_item) extends uvm_sequence #(T);
    `uvm_object_param_utils(rand_seq #(T))
    int n = 40, min_gap = 0;
    function new(string name = "rand_seq"); super.new(name); endfunction
    task body();
      T it;
      repeat (n) begin
        it = T::type_id::create("it");           // the factory decides the real class
        start_item(it);
        if (!it.randomize()) `uvm_fatal("RND", "constraints cannot be met")
        if (it.gap < min_gap) it.gap = min_gap;
        finish_item(it);
      end
    endtask
  endclass

  class one_at_a_time_vseq extends uvm_sequence;
    `uvm_object_utils(one_at_a_time_vseq)
    `uvm_declare_p_sequencer(virtual_sequencer)
    int n = 40, min_gap = 0;
    rand_seq #(host_item) h;
    rand_seq #(line_item) l;
    function new(string name = "one_at_a_time_vseq"); super.new(name); endfunction
    virtual task body();
      make();
      h.start(p_sequencer.host_seqr);
      #5us;
      l.start(p_sequencer.line_seqr);
    endtask
    function void make();
      h = rand_seq#(host_item)::type_id::create("h");  h.n = n;  h.min_gap = min_gap;
      l = rand_seq#(line_item)::type_id::create("l");  l.n = n;  l.min_gap = min_gap;
    endfunction
  endclass

  class duplex_vseq extends one_at_a_time_vseq;
    `uvm_object_utils(duplex_vseq)
    function new(string name = "duplex_vseq"); super.new(name); endfunction
    virtual task body();
      make();
      fork
        h.start(p_sequencer.host_seqr);
        l.start(p_sequencer.line_seqr);
      join
    endtask
  endclass

  // ---------------------------------------------------------------- tests
  class base_test extends uvm_test;
    `uvm_component_utils(base_test)
    uart_env env;
    int n = 40, min_gap = 0;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      super.build_phase(phase);
      env = uart_env::type_id::create("env", this);
    endfunction
    task run_phase(uvm_phase phase);
      one_at_a_time_vseq v = one_at_a_time_vseq::type_id::create("v");
      phase.raise_objection(this);
      v.n = n;  v.min_gap = min_gap;
      #1us;
      v.start(env.vseqr);
      #5us;                                      // drain: the last frame must finish
      phase.drop_objection(this);
    endtask
  endclass

  class smoke_test extends base_test;
    `uvm_component_utils(smoke_test)
    function new(string name, uvm_component parent); super.new(name, parent); n = 8; min_gap = 2; endfunction
  endclass

  class rand_test extends base_test;
    `uvm_component_utils(rand_test)
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
  endclass

  class error_test extends base_test;
    `uvm_component_utils(error_test)
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      line_item::type_id::set_type_override(err_line_item::get_type());
      super.build_phase(phase);
    endfunction
  endclass

  class skew_test extends base_test;
    `uvm_component_utils(skew_test)
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      line_item::type_id::set_type_override(skew_line_item::get_type());
      super.build_phase(phase);
    endfunction
  endclass

  class duplex_test extends base_test;           // overrides the sequence, not the item
    `uvm_component_utils(duplex_test)
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
      one_at_a_time_vseq::type_id::set_type_override(duplex_vseq::get_type());
      super.build_phase(phase);
    endfunction
  endclass
endpackage
