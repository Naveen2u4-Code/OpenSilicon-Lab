/* D03 · Latch-inference explorer. A combinational case statement with switchable coding
   mistakes and fixes: the code, the inferred hardware, the lint/synthesis messages and a
   live waveform in which a latched output holds its old value. */
(function () {
  "use strict";
  var el = UI.el;
  var A = 0x11, B = 0x22, C = 0x33;
  function h2(v) { return v.toString(16).toUpperCase().padStart(2, "0"); }

  function init(root) {
    var o = { defaults: false, valid1: false, item3: false, dflt: false };
    var sel = 0, y = 0, valid = 0, hist = [];
    var codeBox = el("pre", { class: "mini vcodepre" });
    var hw = el("div", { class: "latchhw" });
    var msgs = el("div");
    var stat = el("div", { class: "readout" });
    var canvas = el("canvas", { class: "wavecanvas" });

    /* which outputs each sel value assigns, given the options */
    function branch(s) {
      if (s === 0) return { y: A, valid: 1, line: 0 };
      if (s === 1) return o.valid1 ? { y: B, valid: 1, line: 1 } : { y: B, line: 1 };
      if (s === 2) return { y: C, valid: 1, line: 2 };
      if (o.item3) return { y: 0xFF, valid: 1, line: 3 };
      if (o.dflt) return { y: 0x00, valid: 0, line: 4 };
      return { line: -1 };
    }
    function holds(sig) { // sel values for which sig keeps its old value
      if (o.defaults) return [];
      return [0, 1, 2, 3].filter(function (s) { return branch(s)[sig] === undefined; });
    }

    function code(cur) {
      var L = [];
      function ln(t, k) { L.push((k !== undefined && k === cur ? "<span class='hlline'>" : "<span>") + t + "</span>"); }
      ln("always @* begin");
      if (o.defaults) ln("  y     = 8'h00;     <span class='c'>// defaults first: every path assigns both outputs</span>");
      if (o.defaults) ln("  valid = 1'b0;");
      ln("  case (sel)");
      ln("    2'd0: begin y = a; valid = 1'b1; end", 0);
      ln("    2'd1: begin y = b; " + (o.valid1 ? "valid = 1'b1; " : "<span class='c'>/* valid? */</span>  ") + "end", 1);
      ln("    2'd2: begin y = c; valid = 1'b1; end", 2);
      if (o.item3) ln("    2'd3: begin y = 8'hFF; valid = 1'b1; end", 3);
      if (o.dflt) ln("    default: begin y = 8'h00; valid = 1'b0; end", 4);
      ln("  endcase");
      ln("end");
      codeBox.innerHTML = L.join("\n");
    }

    function box(x, yy, w, hgt, label, cls) {
      return "<rect x='" + x + "' y='" + yy + "' width='" + w + "' height='" + hgt + "' rx='6' class='" + (cls || "hwb") + "'/>" +
        label.split("|").map(function (t, i, arr) { return "<text x='" + (x + w / 2) + "' y='" + (yy + hgt / 2 + 4 + (i - (arr.length - 1) / 2) * 14) + "' text-anchor='middle'>" + t + "</text>"; }).join("");
    }
    function drawHW() {
      var hy = holds("y"), hv = holds("valid"), W = 550, H = 230;
      var s = "<svg viewBox='0 0 " + W + " " + H + "' width='" + W + "' role='img' aria-label='Inferred hardware'>" +
        "<defs><marker id='la' viewBox='0 0 10 10' refX='9' refY='5' markerWidth='7' markerHeight='7' orient='auto-start-reverse'><path d='M0,0L10,5L0,10z' class='hwarrow'/></marker></defs>";
      [["y", hy, 20, "a b c …"], ["valid", hv, 125, "1'b1 1'b0"]].forEach(function (r) {
        var name = r[0], hold = r[1], y0 = r[2];
        s += "<text x='8' y='" + (y0 + 44) + "' class='hwlab'>" + r[3] + "</text>";
        s += box(110, y0, 110, 80, "mux|on sel", "hwb");
        s += "<line x1='90' y1='" + (y0 + 40) + "' x2='108' y2='" + (y0 + 40) + "' class='hwline' marker-end='url(#la)'/>";
        if (hold.length) {
          s += box(290, y0 + 5, 110, 70, "D-LATCH|EN = sel ∉ {" + hold.join(",") + "}", "hwb bad");
          s += "<line x1='220' y1='" + (y0 + 40) + "' x2='288' y2='" + (y0 + 40) + "' class='hwline' marker-end='url(#la)'/>";
          s += "<line x1='400' y1='" + (y0 + 40) + "' x2='478' y2='" + (y0 + 40) + "' class='hwline' marker-end='url(#la)'/>";
        } else {
          s += "<line x1='220' y1='" + (y0 + 40) + "' x2='478' y2='" + (y0 + 40) + "' class='hwline' marker-end='url(#la)'/>";
          s += "<text x='350' y='" + (y0 + 32) + "' text-anchor='middle' class='hwok'>pure logic</text>";
        }
        s += "<text x='482' y='" + (y0 + 45) + "' class='hwout'>" + name + "</text>";
      });
      hw.innerHTML = s + "</svg>";

      var m = [];
      if (!hy.length && !hv.length) m.push("<div class='verdict ok'><b>No latches.</b> Every path through the block assigns both outputs, so the block is pure combinational logic: a multiplexer and nothing else.</div>");
      else {
        var v = [], ys = [];
        if (!o.item3 && !o.dflt) v.push("%Warning-CASEINCOMPLETE: latch.v:4:3: Case values incompletely covered (example pattern 0x3)");
        [["y", hy], ["valid", hv]].forEach(function (r) {
          if (!r[1].length) return;
          v.push("%Warning-LATCH: latch.v:1:1: Latch inferred for signal '" + r[0] + "' (not all control paths of combinational always assign a value)");
          ys.push("Latch inferred for signal `\\top.\\" + r[0] + "' from process `\\top.$proc$latch.v:1$1': $auto$proc_dlatch.cc:427:proc_dlatch$" + (r[0] === "y" ? 33 : 50));
        });
        m.push("<div class='verdict bad'><b>" + [hy.length ? "y" : null, hv.length ? "valid" : null].filter(Boolean).join(" and ") + (hy.length && hv.length ? " are" : " is") + " latched.</b> " +
          (hy.length ? "y keeps its old value when sel = " + hy.join(", ") + ". " : "") + (hv.length ? "valid keeps its old value when sel = " + hv.join(", ") + ". " : "") +
          "To remember a value, the hardware needs storage, so synthesis adds a level-sensitive latch. Latches complicate timing analysis, DFT and glitch behaviour.</div>");
        m.push("<div class='eyebrow' style='margin-top:.6rem'>verilator --lint-only -Wall</div><pre class='mini'>" + v.join("\n") + "</pre>");
        m.push("<div class='eyebrow'>yosys: proc</div><pre class='mini'>" + ys.join("\n") + "</pre>");
      }
      msgs.innerHTML = m.join("");
    }

    function apply(s) {
      sel = s;
      var b = branch(s);
      var hy = b.y === undefined && !o.defaults, hv = b.valid === undefined && !o.defaults;
      if (o.defaults) { y = b.y !== undefined ? b.y : 0; valid = b.valid !== undefined ? b.valid : 0; }
      else { if (!hy) y = b.y; if (!hv) valid = b.valid; }
      hist.push({ sel: s, y: y, valid: valid, hy: hy, hv: hv });
      if (hist.length > 12) hist.shift();
      code(b.line);
      stat.innerHTML = "<span>sel = <b>" + s + "</b></span><span>y = <b>8'h" + h2(y) + "</b>" + (hy ? " <span class='warnline'>held by latch</span>" : "") + "</span>" +
        "<span>valid = <b>" + valid + "</b>" + (hv ? " <span class='warnline'>held by latch</span>" : "") + "</span>";
      selBtns.forEach(function (bt, i) { bt.setAttribute("aria-pressed", String(i === s)); });
      Wave.draw(canvas, [
        { name: "sel", bus: true, values: hist.map(function (x) { return x.sel; }), color: Wave.css("--ink-2") },
        { name: "y", bus: true, values: hist.map(function (x) { return h2(x.y); }) },
        { name: "valid", values: hist.map(function (x) { return x.valid; }) },
        { name: "latched", values: hist.map(function (x) { return x.hy || x.hv ? "m" : 0; }), color: Wave.css("--warn") }
      ], { capacity: 12, rowH: 30, labelW: 64 });
    }

    var selBtns = [0, 1, 2, 3].map(function (s) { return el("button", { type: "button", text: "sel = " + s, onclick: function () { apply(s); } }); });
    var selSeg = el("div", { class: "seg", role: "group" }, selBtns);
    function opt(key, label) {
      var cb = el("input", { type: "checkbox" });
      cb.checked = o[key];
      cb.addEventListener("change", function () { o[key] = cb.checked; drawHW(); hist = []; apply(sel); });
      return el("label", { class: "optcheck" }, [cb, " " + label]);
    }
    var demo = el("button", { type: "button", class: "btn small", text: "Play 0 1 2 3 1 0", onclick: function () {
      var seq = [0, 1, 2, 3, 1, 0], i = 0;
      var t = setInterval(function () { apply(seq[i++]); if (i >= seq.length) clearInterval(t); }, 450);
    } });

    root.appendChild(el("div", { class: "optgrid" }, [
      opt("valid1", "Assign valid in the 2'd1 branch"),
      opt("item3", "Add a 2'd3 item"),
      opt("dflt", "Add a default: branch"),
      opt("defaults", "Default assignments at the top")
    ]));
    root.appendChild(el("div", { class: "twocol" }, [el("div", {}, [codeBox]), el("div", { class: "gatepic" }, [hw])]));
    root.appendChild(el("div", { class: "simbar" }, [selSeg, demo]));
    root.appendChild(stat);
    root.appendChild(canvas);
    root.appendChild(el("p", { class: "simnote", html: "Inputs are fixed at a = 8'h11, b = 8'h22, c = 8'h33. Watch y and valid while you step sel: a latched output repeats its <i>previous</i> value instead of changing." }));
    root.appendChild(msgs);
    drawHW();
    [0, 1, 2, 3, 1, 0].forEach(apply);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="latch"]').forEach(init);
  });
})();
