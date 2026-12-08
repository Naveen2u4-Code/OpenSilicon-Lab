/* F02 · The UART receiver FSM of the lab (rtl/uart_rx.vhd), clock by clock: the same states and counters, 16 clocks per
   bit and a two-flip-flop synchroniser. Choose the byte, the sender's baud-rate error and the planted bug. */
(function () {
  "use strict";
  var el = UI.el, CPB = 16, COL = { IDLE: "#9aa3b5", START: "#e8890c", BITS: "#3776ab", STOP: "#1f9d6b", RECOVER: "#c2410c" };
  function simulate(o) {
    var bits = o.kind === "glitch" ? null : [0], i;
    if (bits) { for (i = 0; i < 8; i++) bits.push((o.byte >> i) & 1); bits.push(o.kind === "nostop" ? 0 : 1); }
    var tb = CPB * (1 + o.err / 100), t0 = 8, N = 8 + CPB * 13;
    function line(t) {
      t -= t0;
      if (t < 0) return 1;
      if (!bits) return t < CPB / 8 ? 0 : 1;
      var k = Math.floor(t / tb);
      return k < bits.length ? bits[k] : 1;
    }
    var st = "IDLE", s1 = 1, s2 = 1, count = 0, nbit = 0, sh = 0, log = [], samples = [], result = null;
    for (var t = 0; t < N; t++) {
      var pin = line(t), l = s2, was = st;                        // values just before this clock edge
      if (st === "IDLE") { count = 0; nbit = 0; if (l === 0) st = "START"; }
      else if (st === "START") {
        if (count === CPB / 2 - 1 || o.bug === 1) { count = 0; samples.push([t, l, "start"]); st = (l === 0 || o.bug === 4) ? "BITS" : "IDLE"; } else count++;
      } else if (st === "BITS") {
        if (count === CPB - 1) {
          count = 0; samples.push([t, l, nbit]);
          sh = o.bug === 3 ? ((sh << 1) & 255) | l : (sh >> 1) | (l << 7);
          if (nbit === 7) st = "STOP"; else nbit++;
        } else count++;
      } else if (st === "STOP") {
        if (count === CPB - 1) {
          samples.push([t, l, "stop"]);
          if (l === 1 || o.bug === 2) { st = "IDLE"; if (!result) result = { ok: true, data: sh, t: t }; } else { st = "RECOVER"; if (!result) result = { ok: false, t: t }; }
        } else count++;
      } else if (l === 1) st = "IDLE";
      s2 = s1; s1 = pin;
      log.push({ pin: pin, sync: l, st: was });
    }
    return { log: log, samples: samples, result: result, N: N, tb: tb, t0: t0 };
  }
  function hex(v) { return 'x"' + ("0" + v.toString(16).toUpperCase()).slice(-2) + '"'; }
  function init(root) {
    var o = { byte: 0xA5, err: 0, kind: "byte", bug: 0 }, out = el("div");
    function render() {
      var r = simulate(o), W = 900, X0 = 62, sx = (W - X0 - 8) / r.N, h = "";
      function wave(key, y) {
        var d = "", prev = null;
        r.log.forEach(function (p, i) { var yy = p[key] ? y : y + 26; d += (prev === null ? "M" : "L") + (X0 + i * sx) + " " + yy + " L" + (X0 + (i + 1) * sx) + " " + yy + " "; prev = yy; });
        return '<path d="' + d + '" fill="none" stroke="#3776ab" stroke-width="2"/><text x="4" y="' + (y + 18) + '">' + key + "</text>";
      }
      h += wave("pin", 12) + wave("sync", 58).replace(/#3776ab/, "#6b7397");
      var a = 0;
      for (var i = 1; i <= r.N; i++) if (i === r.N || r.log[i].st !== r.log[a].st) {
        var st = r.log[a].st, w = (i - a) * sx;
        h += '<rect x="' + (X0 + a * sx) + '" y="106" width="' + w + '" height="24" fill="' + COL[st] + '"/>' + (w > 34 ? '<text x="' + (X0 + a * sx + w / 2) + '" y="122" class="st">' + st + "</text>" : "");
        a = i;
      }
      h += '<text x="4" y="122">state</text>';
      r.samples.forEach(function (s) {
        var x = X0 + s[0] * sx;
        h += '<line x1="' + x + '" x2="' + x + '" y1="52" y2="104" class="smp"/><text x="' + x + '" y="100" class="sv">' + s[1] + "</text>";
      });
      var v, good;
      if (o.kind === "glitch") { good = !r.result; v = good ? "The line went low for an eighth of a bit. Half a bit later the FSM looked again, saw a 1, and went back to IDLE: <b>glitch rejected</b>." : "The glitch was taken for a start bit, and the receiver reported a byte that nobody sent" + (r.result.ok ? ": " + hex(r.result.data) : "") + "."; }
      else if (o.kind === "nostop") { good = r.result && !r.result.ok; v = good ? "The stop bit was 0, so the receiver raised <b>frame_err</b> and waits in RECOVER for the line to go high." : "The stop bit was 0, but the receiver " + (r.result ? "reported " + hex(r.result.data) + " as a good byte." : "saw nothing."); }
      else {
        good = r.result && r.result.ok && r.result.data === o.byte;
        v = good ? "Received <b>" + hex(r.result.data) + "</b>, as sent." : !r.result ? "Nothing was received." : r.result.ok ? "Received <b>" + hex(r.result.data) + "</b>, but " + hex(o.byte) + " was sent." : "Framing error: the sample that should have been the stop bit was 0.";
      }
      out.innerHTML = '<svg class="urx" viewBox="0 0 ' + W + ' 136" width="100%" role="img" aria-label="The serial line, the synchronised line and the state of the receiver">' + h + '</svg><div class="verdict ' + (good ? "ok" : "bad") + '">' + v + "</div>";
    }
    var kind = UI.seg([["byte", "a byte"], ["nostop", "no stop bit"], ["glitch", "a glitch"]], "byte", function (v) { o.kind = v; render(); });
    var bug = UI.seg([[0, "correct"], [1, "BUG 1: no half-bit wait"], [2, "BUG 2: stop bit not checked"], [3, "BUG 3: wrong bit order"], [4, "BUG 4: start bit not rechecked"]], 0, function (v) { o.bug = v; render(); });
    root.appendChild(el("div", { class: "simbar" }, [el("span", { text: "send:" }), kind]));
    root.appendChild(el("div", { class: "simbar" }, [bug]));
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("byte sent", 0, 255, 1, o.byte, function (v) { return hex(v) + " = " + ("0000000" + v.toString(2)).slice(-8); }, function (v) { o.byte = v; render(); }),
      UI.slider("sender's bits are longer by", -10, 10, 0.5, 0, function (v) { return v + " %"; }, function (v) { o.err = v; render(); })]));
    root.appendChild(out); render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="uartrx"]').forEach(init); });
  window.F02_RX = simulate;
})();
