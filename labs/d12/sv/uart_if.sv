// D12 lab: the pins, as an interface. Classes reach it through a virtual interface.
`timescale 1ns/1ps
interface uart_if (input logic clk);
  logic       rst_n;
  logic       tx_start;
  logic [7:0] tx_data;
  logic       tx_busy;
  logic [7:0] rx_data;
  logic       rx_valid, rx_ferr;
  logic       txd, rxd;
endinterface

// One serial line. The same agent class is used for rxd and txd, so it sees only "pin".
interface line_if (input logic clk, input logic rst_n);
  logic pin;
endinterface
