// D04 lab: shared types for the three FSMs.
//
// A package holds declarations that several modules (and the testbenches) need:
// typedefs, enums, structs, parameters and functions. Compile it FIRST, then
// import what you need inside each module:  import fsm_pkg::*;
//
// Only declarations go in a package: no always blocks, no signals, no instances.
`timescale 1ns/1ps
`default_nettype none

package fsm_pkg;

  // ------------------------------------------------------------ vending machine
  // A coin input is one of three things per clock, so an enum says exactly that.
  // Without an explicit base type an enum is a 32-bit int; give it one.
  typedef enum logic [1:0] {
    COIN_NONE = 2'b00,
    COIN_5    = 2'b01,    // a Rs 5 coin
    COIN_10   = 2'b10     // a Rs 10 coin
  } coin_t;               // 2'b11 is unused (illegal): the FSM treats it as no coin

  // ------------------------------------------------------------ traffic lights
  typedef enum logic [1:0] {
    RED    = 2'b00,
    YELLOW = 2'b01,
    GREEN  = 2'b10
  } light_t;

  // A packed struct is a bit vector with named fields: hw is bits [3:2], farm is [1:0].
  // It can be assigned, compared and passed through a port as one 4-bit value.
  typedef struct packed {
    light_t hw;           // highway
    light_t farm;         // farm road
  } lights_t;

  // Packages may also hold functions and tasks. Keep them 'automatic'. (Yosys 0.33
  // cannot parse a function with a typedef argument inside a package, so this lab
  // keeps its helper functions in the testbenches.)
endpackage

`default_nettype wire
