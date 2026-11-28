/* D07 · RV32I encoder / decoder. Type an instruction (assembly) or a 32-bit hex word.
   The six instruction formats are drawn as coloured bit fields; for B and J types the
   scrambled immediate bits are shown in place. Supports all 37 RV32I instructions. */
(function () {
  "use strict";
  var el = UI.el;
  var ABI = ["zero", "ra", "sp", "gp", "tp", "t0", "t1", "t2", "s0", "s1", "a0", "a1", "a2", "a3", "a4", "a5",
             "a6", "a7", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9", "s10", "s11", "t3", "t4", "t5", "t6"];
  // mnemonic: [format, opcode, funct3, funct7]
  var OPS = {
    lui: ["U", 0x37], auipc: ["U", 0x17], jal: ["J", 0x6f], jalr: ["I", 0x67, 0],
    beq: ["B", 0x63, 0], bne: ["B", 0x63, 1], blt: ["B", 0x63, 4], bge: ["B", 0x63, 5], bltu: ["B", 0x63, 6], bgeu: ["B", 0x63, 7],
    lb: ["L", 0x03, 0], lh: ["L", 0x03, 1], lw: ["L", 0x03, 2], lbu: ["L", 0x03, 4], lhu: ["L", 0x03, 5],
    sb: ["S", 0x23, 0], sh: ["S", 0x23, 1], sw: ["S", 0x23, 2],
    addi: ["I", 0x13, 0], slti: ["I", 0x13, 2], sltiu: ["I", 0x13, 3], xori: ["I", 0x13, 4], ori: ["I", 0x13, 6], andi: ["I", 0x13, 7],
    slli: ["SH", 0x13, 1, 0], srli: ["SH", 0x13, 5, 0], srai: ["SH", 0x13, 5, 0x20],
    add: ["R", 0x33, 0, 0], sub: ["R", 0x33, 0, 0x20], sll: ["R", 0x33, 1, 0], slt: ["R", 0x33, 2, 0], sltu: ["R", 0x33, 3, 0],
    xor: ["R", 0x33, 4, 0], srl: ["R", 0x33, 5, 0], sra: ["R", 0x33, 5, 0x20], or: ["R", 0x33, 6, 0], and: ["R", 0x33, 7, 0],
    fence: ["F", 0x0f, 0], ecall: ["E", 0x73, 0], ebreak: ["E", 0x73, 0]
  };
  var FIELDS = {   // [name, msb, lsb, class]
    R: [["funct7", 31, 25, "f7"], ["rs2", 24, 20, "rs2"], ["rs1", 19, 15, "rs1"], ["funct3", 14, 12, "f3"], ["rd", 11, 7, "rd"], ["opcode", 6, 0, "op"]],
    I: [["imm[11:0]", 31, 20, "imm"], ["rs1", 19, 15, "rs1"], ["funct3", 14, 12, "f3"], ["rd", 11, 7, "rd"], ["opcode", 6, 0, "op"]],
    S: [["imm[11:5]", 31, 25, "imm"], ["rs2", 24, 20, "rs2"], ["rs1", 19, 15, "rs1"], ["funct3", 14, 12, "f3"], ["imm[4:0]", 11, 7, "imm"], ["opcode", 6, 0, "op"]],
    B: [["imm[12]", 31, 31, "imm"], ["imm[10:5]", 30, 25, "imm"], ["rs2", 24, 20, "rs2"], ["rs1", 19, 15, "rs1"], ["funct3", 14, 12, "f3"], ["imm[4:1]", 11, 8, "imm"], ["imm[11]", 7, 7, "imm"], ["opcode", 6, 0, "op"]],
    U: [["imm[31:12]", 31, 12, "imm"], ["rd", 11, 7, "rd"], ["opcode", 6, 0, "op"]],
    J: [["imm[20]", 31, 31, "imm"], ["imm[10:1]", 30, 21, "imm"], ["imm[11]", 20, 20, "imm"], ["imm[19:12]", 19, 12, "imm"], ["rd", 11, 7, "rd"], ["opcode", 6, 0, "op"]]
  };

  function reg(s) {
    s = s.trim().toLowerCase();
    var m = /^x(\d+)$/.exec(s); if (m && +m[1] < 32) return +m[1];
    if (s === "fp") return 8;
    var i = ABI.indexOf(s); if (i >= 0) return i;
    throw "unknown register '" + s + "'";
  }
  function num(s) { s = s.trim(); var v = /^-?0x/i.test(s) ? parseInt(s, 16) : parseInt(s, 10); if (isNaN(v)) throw "bad number '" + s + "'"; return v; }
  function range(v, lo, hi, what) { if (v < lo || v > hi) throw what + " " + v + " out of range [" + lo + ", " + hi + "]"; }

  function assemble(txt) {
    var t = txt.trim().replace(/\s+/g, " "), sp = t.indexOf(" ");
    var mn = (sp < 0 ? t : t.slice(0, sp)).toLowerCase(), args = sp < 0 ? [] : t.slice(sp + 1).split(",").map(function (x) { return x.trim(); });
    var o = OPS[mn]; if (!o) throw "unknown instruction '" + mn + "'";
    var f = o[0], op = o[1], w;
    function memArg(a) { var m = /^(-?\w+)\s*\(\s*(\w+)\s*\)$/.exec(a); if (!m) throw "expected imm(rs1), got '" + a + "'"; return [num(m[1]), reg(m[2])]; }
    if (f === "R") w = (o[3] << 25) | (reg(args[2]) << 20) | (reg(args[1]) << 15) | (o[2] << 12) | (reg(args[0]) << 7) | op;
    else if (f === "I") {
      var rd = reg(args[0]), rs1, imm;
      if (mn === "jalr" && args.length === 2) { var ma = memArg(args[1]); imm = ma[0]; rs1 = ma[1]; } else { rs1 = reg(args[1]); imm = num(args[2]); }
      range(imm, -2048, 2047, "immediate"); w = ((imm & 0xfff) << 20) | (rs1 << 15) | (o[2] << 12) | (rd << 7) | op;
    } else if (f === "L") { var m2 = memArg(args[1]); range(m2[0], -2048, 2047, "offset"); w = ((m2[0] & 0xfff) << 20) | (m2[1] << 15) | (o[2] << 12) | (reg(args[0]) << 7) | op; f = "I"; }
    else if (f === "SH") { var sh = num(args[2]); range(sh, 0, 31, "shift amount"); w = (o[3] << 25) | (sh << 20) | (reg(args[1]) << 15) | (o[2] << 12) | (reg(args[0]) << 7) | op; f = "I"; }
    else if (f === "S") { var m3 = memArg(args[1]); range(m3[0], -2048, 2047, "offset"); var i3 = m3[0] & 0xfff; w = ((i3 >> 5) << 25) | (reg(args[0]) << 20) | (m3[1] << 15) | (o[2] << 12) | ((i3 & 31) << 7) | op; }
    else if (f === "B") { var b = num(args[2]); range(b, -4096, 4094, "offset"); if (b & 1) throw "branch offset must be even"; var u = b & 0x1fff;
      w = (((u >> 12) & 1) << 31) | (((u >> 5) & 63) << 25) | (reg(args[1]) << 20) | (reg(args[0]) << 15) | (o[2] << 12) | (((u >> 1) & 15) << 8) | (((u >> 11) & 1) << 7) | op; }
    else if (f === "U") { var uimm = num(args[1]); range(uimm, -524288, 1048575, "immediate"); w = ((uimm & 0xfffff) << 12) | (reg(args[0]) << 7) | op; }
    else if (f === "J") { var j = num(args[1]); range(j, -1048576, 1048574, "offset"); if (j & 1) throw "jump offset must be even"; var ju = j & 0x1fffff;
      w = (((ju >> 20) & 1) << 31) | (((ju >> 1) & 1023) << 21) | (((ju >> 11) & 1) << 20) | (((ju >> 12) & 255) << 12) | (reg(args[0]) << 7) | op; }
    else if (f === "F") { w = 0x0ff0000f; f = "I"; }
    else { w = mn === "ebreak" ? 0x00100073 : 0x00000073; f = "I"; }
    return { word: w >>> 0, fmt: f };
  }

  function bits(w, hi, lo) { return (w >>> lo) & ((1 << (hi - lo + 1)) - 1); }
  function sx(v, n) { return (v << (32 - n)) >> (32 - n); }
  function decode(w) {
    var op = bits(w, 6, 0), f3 = bits(w, 14, 12), f7 = bits(w, 31, 25), rd = bits(w, 11, 7), rs1 = bits(w, 19, 15), rs2 = bits(w, 24, 20);
    var r = function (n) { return "x" + n; };
    for (var mn in OPS) {
      var o = OPS[mn];
      if (o[1] !== op) continue;
      if (o[2] !== undefined && o[0] !== "U" && o[0] !== "J" && o[2] !== f3) continue;
      if ((o[0] === "R" || o[0] === "SH") && o[3] !== f7) continue;
      if (o[0] === "E" && mn === "ebreak" && rs2 !== 1) continue;
      if (o[0] === "E" && mn === "ecall" && rs2 !== 0) continue;
      var ii = sx(bits(w, 31, 20), 12);
      switch (o[0]) {
        case "R": return { fmt: "R", asm: mn + " " + r(rd) + ", " + r(rs1) + ", " + r(rs2) };
        case "I": return { fmt: "I", asm: mn === "jalr" ? "jalr " + r(rd) + ", " + ii + "(" + r(rs1) + ")" : mn + " " + r(rd) + ", " + r(rs1) + ", " + ii };
        case "SH": return { fmt: "I", asm: mn + " " + r(rd) + ", " + r(rs1) + ", " + rs2 };
        case "L": return { fmt: "I", asm: mn + " " + r(rd) + ", " + ii + "(" + r(rs1) + ")" };
        case "S": return { fmt: "S", asm: mn + " " + r(rs2) + ", " + sx((f7 << 5) | rd, 12) + "(" + r(rs1) + ")" };
        case "B": return { fmt: "B", asm: mn + " " + r(rs1) + ", " + r(rs2) + ", " + sx((bits(w, 31, 31) << 12) | (bits(w, 7, 7) << 11) | (bits(w, 30, 25) << 5) | (bits(w, 11, 8) << 1), 13) };
        case "U": return { fmt: "U", asm: mn + " " + r(rd) + ", 0x" + bits(w, 31, 12).toString(16) };
        case "J": return { fmt: "J", asm: "jal " + r(rd) + ", " + sx((bits(w, 31, 31) << 20) | (bits(w, 19, 12) << 12) | (bits(w, 20, 20) << 11) | (bits(w, 30, 21) << 1), 21) };
        case "F": return { fmt: "I", asm: "fence" };
        case "E": return { fmt: "I", asm: mn };
      }
    }
    return null;
  }

  function init(root) {
    var inp = el("input", { type: "text", class: "search", value: "addi a0, a0, -1", spellcheck: "false", "aria-label": "instruction or hex word" });
    var out = el("div");
    var chips = el("div", { class: "chips" });
    ["add t0, t1, t2", "addi a0, a0, -1", "lw a1, 8(sp)", "sw ra, 12(sp)", "beq a0, zero, -16", "jal ra, 2048", "lui a0, 0x12345", "srai t0, t0, 3", "0x00b50533", "ecall"].forEach(function (x) {
      chips.appendChild(el("button", { type: "button", class: "chip", text: x, onclick: function () { inp.value = x; render(); } }));
    });
    function render() {
      var t = inp.value.trim(), w, fmt, asm;
      try {
        if (/^(0x)?[0-9a-f]{8}$/i.test(t)) {
          w = parseInt(t.replace(/^0x/i, ""), 16) >>> 0; var d = decode(w);
          if (!d) throw "not an RV32I instruction"; fmt = d.fmt; asm = d.asm;
        } else { var a = assemble(t); w = a.word; fmt = a.fmt; asm = decode(w).asm; }
      } catch (e) { out.innerHTML = "<div class='verdict bad'>" + e + "</div>"; return; }
      var bin = ("0".repeat(32) + w.toString(2)).slice(-32), h = "<div class='rvfields'>";
      FIELDS[fmt].forEach(function (f) {
        var n = f[1] - f[2] + 1, v = bits(w, f[1], f[2]);
        h += "<div class='rvf " + f[3] + "' style='flex:" + n + "'><span class='rvbits'>" + bin.slice(31 - f[1], 32 - f[2]) + "</span><span class='rvname'>" + f[0] + "</span><span class='rvval'>" +
          (f[3] === "rd" || f[3] === "rs1" || f[3] === "rs2" ? "x" + v + " (" + ABI[v] + ")" : f[3] === "op" ? "0x" + v.toString(16) : f[3] === "imm" ? "" : v) + "</span><span class='rvpos'>" + (n > 1 ? f[1] + "–" + f[2] : f[1]) + "</span></div>";
      });
      h += "</div>";
      var note = { R: "R-type: register-register ALU. funct7 selects SUB and SRA.", I: "I-type: 12-bit signed immediate. Loads, JALR, ALU immediates, ECALL. For shifts, imm[4:0] is the shift amount and imm[10] selects SRAI.",
        S: "S-type: the immediate is split so that rs1, rs2 and funct3 stay in the same bit positions as in every other format: decoding can read the registers before it knows the format.",
        B: "B-type: an S-type with the immediate bits rotated. Offsets are multiples of 2, so imm[0] is not stored; imm[12] is the sign and always sits in bit 31.",
        U: "U-type: a 20-bit upper immediate (bits 31:12). LUI loads it, AUIPC adds it to the pc. With an ADDI it builds any 32-bit constant.",
        J: "J-type: a U-type with the immediate bits rotated, ±1 MiB range. The sign bit is again bit 31, so sign extension is the same wire for every format." }[fmt];
      out.innerHTML = "<div class='readout'><span>assembly <b>" + asm + "</b></span><span>hex <b>0x" + ("0000000" + w.toString(16)).slice(-8) + "</b></span><span>format <b>" + fmt + "</b></span></div>" + h + "<p class='simnote'>" + note + "</p>";
    }
    inp.addEventListener("input", render);
    root.appendChild(chips);
    root.appendChild(inp);
    root.appendChild(out);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="rvenc"]').forEach(init);
  });
})();
