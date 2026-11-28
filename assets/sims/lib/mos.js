/* Teaching MOSFET model used by the D02 simulations.
   Square law + channel-length modulation + mobility/velocity-saturation factor
   (k_eff = k / (1 + theta*Vov)) + a smooth subthreshold tail (EKV-style overdrive).
   Default numbers are in the range of a 130 nm, 1.8 V process such as SKY130,
   but this is NOT the SKY130 BSIM4 model: the ngspice lab gives the real values.

   Units: volts, amps, metres for W/L given in micrometres (um), farads. */
(function (global) {
  "use strict";
  var VT300 = 0.02585;

  var DEFAULTS = {
    n: { kp: 260e-6, vt: 0.45, lambda: 0.12, theta: 1.4, nsub: 1.45 },
    p: { kp: 85e-6, vt: 0.45, lambda: 0.15, theta: 0.9, nsub: 1.5 },
    cgPerUm: 1.6e-15,  // gate capacitance per um of width (incl. overlap)
    cdPerUm: 1.0e-15   // drain junction + overlap capacitance per um of width
  };

  function veff(vov, nvt) {
    var x = vov / (2 * nvt);
    return x > 40 ? vov : 2 * nvt * Math.log(1 + Math.exp(x));
  }

  /* Drain current magnitude for a device with |Vgs|, |Vds| >= 0.
     dev: { kp, vt, lambda, theta, nsub, W, L, T (kelvin, optional) } */
  function ids(vgs, vds, dev) {
    if (vds <= 0) return 0;
    var vt = VT300 * ((dev.T || 300) / 300);
    var ve = veff(vgs - dev.vt, dev.nsub * vt);
    var k = dev.kp * (dev.W / dev.L) / (1 + dev.theta * ve);
    var i = vds < ve ? k * (ve * vds - 0.5 * vds * vds) : 0.5 * k * ve * ve;
    return i * (1 + dev.lambda * vds);
  }

  function region(vgs, vds, vt) {
    var vov = vgs - vt;
    if (vov <= 0) return "cutoff";
    return vds < vov ? "linear" : "saturation";
  }

  function device(type, W, L, over) {
    var d = Object.assign({}, DEFAULTS[type], { W: W, L: L }, over || {});
    return d;
  }

  /* Inverter output current into the output node (+ charges it): Ip - In */
  function invCurrent(vin, vout, vdd, nmos, pmos) {
    return ids(vdd - vin, vdd - vout, pmos) - ids(vin, vout, nmos);
  }

  global.MOS = {
    ids: ids, region: region, device: device, invCurrent: invCurrent,
    DEFAULTS: DEFAULTS, VT300: VT300
  };
})(window);
