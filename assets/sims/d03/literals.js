/* D03 · Literal and width explorer: decode a Verilog number literal bit by bit (0/1/x/z),
   then assign it to a wire of another width and see zero/sign extension or truncation,
   with the lint warnings Verilator would give. */
(function () {
  "use strict";
  var el = UI.el;
  var PRESETS = ["8'hA5", "4'b10x1", "8'bz", "8'bx1", "3'd9", "-4'd3", "-4'sd3", "4'sb1011", "'hF", "12'o777", "16'hdead_beef", "42"];
  var MAXW = 64;

  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

  /* Parse a literal -> { bits: ['1','0','x','z'...] MSB first, size, signed, sized, notes[], warn[] } or throw */
  function parse(src) {
    var s = src.trim(), notes = [], warn = [];
    if (!s) throw new Error("Type a literal, e.g. 8'hA5");
    var neg = false;
    if (s[0] === "-") { neg = true; s = s.slice(1).trim(); }
    var m, size, signed, base, digits, sized;
    if ((m = /^(\d[\d_]*)$/.exec(s))) {             // plain decimal: 32-bit signed integer
      size = 32; signed = true; base = "d"; digits = m[1]; sized = false;
      notes.push("A plain decimal number is a 32-bit <b>signed</b> integer.");
    } else if ((m = /^(\d[\d_]*)?\s*'\s*([sS])?\s*([bBoOdDhH])\s*([0-9a-fA-FxXzZ?_]+)$/.exec(s))) {
      sized = !!m[1];
      size = sized ? parseInt(m[1].replace(/_/g, ""), 10) : 32;
      signed = !!m[2]; base = m[3].toLowerCase(); digits = m[4];
      if (!sized) notes.push("No size given: an unsized based literal is <b>32 bits</b> wide. Always write the size.");
      if (size < 1) throw new Error("Size must be at least 1");
      if (size > MAXW) throw new Error("This explorer shows up to " + MAXW + " bits");
    } else {
      throw new Error("Not a literal. Forms: 8'hA5, 4'b10x1, -4'sd3, 'hF, 42");
    }
    if (/^_/.test(digits)) throw new Error("Digits cannot start with _");
    digits = digits.replace(/_/g, "").toLowerCase().replace(/\?/g, "z");
    var bits = [];
    if (base === "d") {
      if (/^[xz]$/.test(digits)) { bits = [digits]; }
      else if (/^\d+$/.test(digits)) {
        var v = BigInt(digits);
        bits = v === 0n ? ["0"] : v.toString(2).split("");
      } else throw new Error("Decimal digits must be 0-9 (or a single x / z)");
    } else {
      var per = { b: 1, o: 3, h: 4 }[base], radix = { b: 2, o: 8, h: 16 }[base];
      for (var i = 0; i < digits.length; i++) {
        var ch = digits[i];
        if (ch === "x" || ch === "z") { for (var k = 0; k < per; k++) bits.push(ch); continue; }
        var dv = parseInt(ch, radix);
        if (isNaN(dv)) throw new Error("'" + ch + "' is not a valid digit in base " + radix);
        dv.toString(2).padStart(per, "0").split("").forEach(function (b) { bits.push(b); });
      }
    }
    // fit the digits into the declared size
    if (bits.length < size) {
      var pad = bits[0] === "x" || bits[0] === "z" ? bits[0] : "0";
      if (pad !== "0") notes.push("The leftmost digit is <b>" + pad + "</b>, so the literal is padded with " + pad + " up to " + size + " bits (not with 0).");
      while (bits.length < size) bits.unshift(pad);
    } else if (bits.length > size) {
      var dropped = bits.slice(0, bits.length - size);
      bits = bits.slice(bits.length - size);
      if (dropped.some(function (b) { return b !== "0"; }))
        warn.push("The digits need more than " + size + " bits; the extra MSBs (" + dropped.join("") + ") are silently <b>dropped</b>. Verilator: <code>%Warning-WIDTHTRUNC</code>.");
    }
    if (neg) {
      if (bits.some(function (b) { return b === "x" || b === "z"; })) bits = bits.map(function () { return "x"; });
      else {
        var mask = (1n << BigInt(size)) - 1n;
        var val = (BigInt("0b" + bits.join("")) ^ mask) + 1n & mask;
        bits = val.toString(2).padStart(size, "0").split("");
      }
      notes.push("The minus sign is an operator applied to the literal: the result is the two's complement of the bits, still " + size + " bits wide" + (signed ? ", signed." : ", and still <b>unsigned</b>."));
    }
    return { bits: bits, size: size, signed: signed, sized: sized, notes: notes, warn: warn };
  }

  function values(bits, signed) {
    if (bits.some(function (b) { return b === "x" || b === "z"; })) return { u: "x", s: "x", hex: hexOf(bits) };
    var u = BigInt("0b" + bits.join(""));
    var sv = signed && bits[0] === "1" ? u - (1n << BigInt(bits.length)) : u;
    return { u: u.toString(), s: sv.toString(), hex: hexOf(bits) };
  }
  function hexOf(bits) {
    var b = bits.slice(), out = "";
    while (b.length % 4) b.unshift("0");
    for (var i = 0; i < b.length; i += 4) {
      var g = b.slice(i, i + 4);
      if (g.every(function (x) { return x === "x"; })) out += "x";
      else if (g.every(function (x) { return x === "z"; })) out += "z";
      else if (g.some(function (x) { return x === "x" || x === "z"; })) out += g.indexOf("z") >= 0 && g.indexOf("x") < 0 ? "Z" : "X";
      else out += parseInt(g.join(""), 2).toString(16);
    }
    return out;
  }

  function bitRow(bits, hiFrom) { // hiFrom: indices (from MSB) that were added by extension
    return "<div class='lbits'>" + bits.map(function (b, i) {
      var idx = bits.length - 1 - i;
      return "<span class='lb b" + b + (hiFrom && i < hiFrom ? " ext" : "") + "' title='bit " + idx + "'><i>" + idx + "</i>" + b + "</span>";
    }).join("") + "</div>";
  }

  function init(root) {
    var inp = el("input", { class: "search mono", value: "-4'd3", spellcheck: "false", "aria-label": "Verilog literal" });
    var chips = el("div", { class: "chips" });
    PRESETS.forEach(function (p) { chips.appendChild(el("button", { type: "button", class: "chip mono", text: p, onclick: function () { inp.value = p; run(); } })); });
    var out = el("div");
    var tw = 8, tsigned = false;
    var wS = UI.slider("Target width W", 1, 32, 1, tw, function (v) { return v + " bit" + (v > 1 ? "s" : ""); }, function (v) { tw = v; run(); });
    var sgn = UI.seg([[false, "wire [W-1:0]"], [true, "wire signed [W-1:0]"]], false, function (v) { tsigned = v; run(); });
    var asn = el("div");

    function run() {
      var p;
      try { p = parse(inp.value); inp.classList.remove("bad"); }
      catch (e) { inp.classList.add("bad"); out.innerHTML = "<p class='errline'>" + esc(e.message) + "</p>"; asn.innerHTML = ""; return; }
      var v = values(p.bits, p.signed);
      out.innerHTML =
        bitRow(p.bits) +
        "<div class='readout'><span>width <b>" + p.size + "</b></span><span><b>" + (p.signed ? "signed" : "unsigned") + "</b></span>" +
        "<span>hex <b>" + p.size + "'h" + v.hex + "</b></span><span>unsigned <b>" + v.u + "</b></span>" +
        (p.signed ? "<span>signed <b>" + v.s + "</b></span>" : "") + "</div>" +
        p.notes.map(function (n) { return "<p class='simnote'>" + n + "</p>"; }).join("") +
        p.warn.map(function (w) { return "<div class='verdict bad'>" + w + "</div>"; }).join("");

      // assignment into a W-bit target: extension depends on the signedness of the RIGHT-hand side
      var bits = p.bits.slice(), msg, cls = "ok", added = 0;
      if (tw > p.size) {
        added = tw - p.size;
        var fill = p.signed ? bits[0] : "0";
        for (var i = 0; i < added; i++) bits.unshift(fill);
        msg = p.signed
          ? "The literal is signed, so it is <b>sign-extended</b>: the MSB (" + fill + ") is copied into the " + added + " new bit" + (added > 1 ? "s" : "") + ". Verilator: <code>%Warning-WIDTHEXPAND</code>."
          : "The literal is unsigned, so it is <b>zero-extended</b>: " + added + " zero" + (added > 1 ? "s are" : " is") + " added on the left" + (/[xz]/.test(p.bits[0]) ? " (even though its MSB is " + p.bits[0] + ")" : "") + ". Verilator: <code>%Warning-WIDTHEXPAND</code>.";
        cls = "warn";
      } else if (tw < p.size) {
        var cut = bits.slice(0, p.size - tw);
        bits = bits.slice(p.size - tw);
        var lost = cut.some(function (b) { return b !== "0"; });
        msg = "The target is narrower: the top " + (p.size - tw) + " bit" + (p.size - tw > 1 ? "s are" : " is") + " <b>truncated</b>" + (lost ? ", and they were not all zero, so the value changes" : " (they were zero, so the value survives)") + ". Verilator: <code>%Warning-WIDTHTRUNC</code>.";
        cls = lost ? "bad" : "warn";
      } else {
        msg = "Widths match exactly: no extension, no truncation, no lint warning.";
      }
      var r = values(bits, tsigned);
      asn.innerHTML =
        "<pre class='mini'>wire " + (tsigned ? "signed " : "") + "[" + (tw - 1) + ":0] y = " + esc(inp.value.trim()) + ";</pre>" +
        bitRow(bits, added) +
        "<div class='readout'><span>y = <b>" + tw + "'h" + r.hex + "</b></span><span>read as unsigned <b>" + r.u + "</b></span>" +
        (tsigned ? "<span>read as signed <b>" + r.s + "</b></span>" : "") + "</div>" +
        "<div class='verdict " + (cls === "bad" ? "bad" : cls === "ok" ? "ok" : "warnv") + "'>" + msg + "</div>";
    }

    inp.addEventListener("input", run);
    root.appendChild(el("label", { class: "boolin" }, [el("span", { class: "muted", text: "Verilog literal ( size ' [s] base digits ;  x, z and _ allowed )" }), inp]));
    root.appendChild(chips);
    root.appendChild(out);
    root.appendChild(el("h4", { text: "Assign it to a wire of width W", style: "margin:1rem 0 0.3rem" }));
    root.appendChild(el("div", { class: "simbar" }, [sgn, el("div", { class: "controls", style: "margin:0;min-width:240px" }, [wS])]));
    root.appendChild(asn);
    run();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="literals"]').forEach(init);
  });
})();
