// D12 lab: the module world: clock, reset, interfaces, DUT. It puts the interfaces into the
// config_db and calls run_test(), which creates the test named by +UVM_TESTNAME.
`timescale 1ns/1ps
module tb_top;
  import uvm_pkg::*;
  import uart_pkg::*;

  logic clk = 0;
  always #5 clk = ~clk;

  uart_if u_if (clk);
  line_if rx_if (clk, u_if.rst_n);
  line_if tx_if (clk, u_if.rst_n);
  assign u_if.rxd  = rx_if.pin;
  assign tx_if.pin = u_if.txd;

  uart_dut dut (.clk, .rst_n(u_if.rst_n), .tx_start(u_if.tx_start), .tx_data(u_if.tx_data),
                .tx_busy(u_if.tx_busy), .rx_data(u_if.rx_data), .rx_valid(u_if.rx_valid),
                .rx_ferr(u_if.rx_ferr), .txd(u_if.txd), .rxd(u_if.rxd));

  initial begin
    u_if.rst_n = 0;
    #105 u_if.rst_n = 1;
  end

  initial begin
    uvm_config_db#(virtual uart_if)::set(null, "uvm_test_top.env.host*",    "vif", u_if);
    uvm_config_db#(virtual line_if)::set(null, "uvm_test_top.env.line_rx*", "vif", rx_if);
    uvm_config_db#(virtual line_if)::set(null, "uvm_test_top.env.line_tx*", "vif", tx_if);
    run_test();
  end
endmodule
