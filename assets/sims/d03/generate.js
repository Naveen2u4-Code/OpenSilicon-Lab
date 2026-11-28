/* D03 · Parameters and generate: change a parameter and watch elaboration stamp out
   hardware. Shows the code with the parameter value, the generated instances with their
   hierarchical names, and a $clog2 helper. */
(function () {
  "use strict";
  var el = UI.el;
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

  var VIEWS = {
    rca: {
      name: "generate for: ripple-carry adder",
      code: function (N) {
        return "module rca #(parameter N = " + N + ") (\n" +
          "  input  wire [N-1:0] a, b,\n  input  wire         cin,\n  output wire [N-1:0] s,\n  output wire         cout\n);\n" +
          "  wire [N:0] c;                    <span class='c'>// c[" + N + ":0]: " + (N + 1) + " carry nets</span>\n" +
          "  assign c[0] = cin;\n" +
          "  genvar i;\n" +
          "  generate\n" +
          "    for (i = 0; i &lt; N; i = i + 1) begin : gen_fa   <span class='c'>// runs " + N + " time" + (N > 1 ? "s" : "") + " at elaboration</span>\n" +
          "      full_adder u_fa (.a(a[i]), .b(b[i]), .cin(c[i]),\n" +
          "                       .s(s[i]), .cout(c[i+1]));\n" +
          "    end\n" +
          "  endgenerate\n" +
          "  assign cout = c[N];\n" +
          "endmodule";
      },
      tree: function (N) {
        var t = ["rca #(.N(" + N + "))"];
        for (var i = 0; i < N; i++) t.push((i === N - 1 ? "└─ " : "├─ ") + "gen_fa[" + i + "].u_fa   (full_adder)");
        return t;
      },
      draw: function (N) {
        var bw = 86, gap = 34, W = N * (bw + gap) + 70, H = 150, s = "";
        for (var k = 0; k < N; k++) {
          var i = N - 1 - k, x = 40 + k * (bw + gap);
          s += "<text x='" + (x + bw / 2) + "' y='18' text-anchor='middle' class='hwlab'>a[" + i + "] b[" + i + "]</text>";
          s += "<line x1='" + (x + bw / 2) + "' y1='24' x2='" + (x + bw / 2) + "' y2='44' class='hwline' marker-end='url(#ga)'/>";
          s += "<rect x='" + x + "' y='46' width='" + bw + "' height='54' rx='6' class='hwb'/>";
          s += "<text x='" + (x + bw / 2) + "' y='68' text-anchor='middle'>FA</text><text x='" + (x + bw / 2) + "' y='86' text-anchor='middle' class='hwlab'>gen_fa[" + i + "]</text>";
          s += "<line x1='" + (x + bw / 2) + "' y1='100' x2='" + (x + bw / 2) + "' y2='122' class='hwline' marker-end='url(#ga)'/>";
          s += "<text x='" + (x + bw / 2) + "' y='138' text-anchor='middle' class='hwout'>s[" + i + "]</text>";
          // carry from the right neighbour (or cin)
          s += "<line x1='" + (x + bw + gap - 2) + "' y1='73' x2='" + (x + bw + 2) + "' y2='73' class='hwline' marker-end='url(#ga)'/>";
          s += "<text x='" + (x + bw + gap / 2) + "' y='66' text-anchor='middle' class='hwlab'>c" + i + "</text>";
        }
        s += "<line x1='40' y1='73' x2='6' y2='73' class='hwline' marker-end='url(#ga)'/><text x='4' y='92' class='hwout'>cout</text>";
        return { W: W, H: H, svg: s };
      },
      count: function (N) { return N + " full_adder instances, " + (N + 1) + " carry nets, worst path through " + N + " carry stages"; }
    },
    shift: {
      name: "generate for: shift register (lab)",
      code: function (N) {
        return "module shift_reg #(parameter WIDTH = " + N + ") ( ... );\n" +
          "  genvar i;\n  generate\n" +
          "    for (i = 0; i &lt; WIDTH; i = i + 1) begin : gen_bit\n" +
          "      wire from_left  = (i == WIDTH-1) ? sin_r : q[i+1];   <span class='c'>// ends get</span>\n" +
          "      wire from_right = (i == 0)       ? sin_l : q[i-1];   <span class='c'>// serial inputs</span>\n" +
          "      reg  q_r;\n" +
          "      always @(posedge clk or negedge rst_n)\n" +
          "        if (!rst_n) q_r &lt;= 1'b0;\n" +
          "        else case (mode)\n" +
          "          HOLD: q_r &lt;= q_r;   SHR: q_r &lt;= from_left;\n" +
          "          SHL:  q_r &lt;= from_right;  LOAD: q_r &lt;= d[i];\n" +
          "        endcase\n" +
          "      assign q[i] = q_r;\n" +
          "    end\n  endgenerate\nendmodule";
      },
      tree: function (N) {
        var t = ["shift_reg #(.WIDTH(" + N + "))"];
        for (var i = N - 1; i >= 0; i--) t.push((i === 0 ? "└─ " : "├─ ") + "gen_bit[" + i + "]   wires from_left, from_right · reg q_r");
        return t;
      },
      draw: function (N) {
        var bw = 78, gap = 30, W = N * (bw + gap) + 90, H = 150, s = "";
        s += "<text x='4' y='60' class='hwlab'>sin_r</text><line x1='8' y1='68' x2='44' y2='68' class='hwline' marker-end='url(#ga)'/>";
        for (var k = 0; k < N; k++) {
          var i = N - 1 - k, x = 46 + k * (bw + gap);
          s += "<rect x='" + x + "' y='40' width='" + bw + "' height='58' rx='6' class='hwb'/>";
          s += "<text x='" + (x + bw / 2) + "' y='62' text-anchor='middle'>mux+FF</text><text x='" + (x + bw / 2) + "' y='82' text-anchor='middle' class='hwlab'>gen_bit[" + i + "]</text>";
          s += "<polygon points='" + (x + bw / 2 - 6) + ",98 " + (x + bw / 2) + ",90 " + (x + bw / 2 + 6) + ",98' class='hwclk'/>";
          s += "<line x1='" + (x + bw / 2) + "' y1='98' x2='" + (x + bw / 2) + "' y2='120' class='hwline' marker-end='url(#ga)'/>";
          s += "<text x='" + (x + bw / 2) + "' y='136' text-anchor='middle' class='hwout'>q[" + i + "]</text>";
          if (k < N - 1) {
            s += "<line x1='" + (x + bw + 2) + "' y1='62' x2='" + (x + bw + gap - 2) + "' y2='62' class='hwline' marker-end='url(#ga)'/>";
            s += "<line x1='" + (x + bw + gap - 2) + "' y1='76' x2='" + (x + bw + 2) + "' y2='76' class='hwline' marker-end='url(#ga)'/>";
          }
        }
        var xe = 46 + N * (bw + gap) - gap;
        s += "<line x1='" + (xe + 40) + "' y1='76' x2='" + (xe + 2) + "' y2='76' class='hwline' marker-end='url(#ga)'/><text x='" + (xe + 6) + "' y='96' class='hwlab'>sin_l</text>";
        s += "<text x='" + (W / 2) + "' y='26' text-anchor='middle' class='hwlab'>shift right →        ← shift left</text>";
        return { W: W, H: H, svg: s };
      },
      count: function (N) { return N + " flip-flops, " + N + " 4:1 muxes, " + (2 * N) + " generated wires (from_left, from_right)"; }
    },
    cond: {
      name: "generate if: optional output register",
      code: function (N, P) {
        var on = function (b) { return b ? "" : " class='dim'"; };
        return "module add_opt #(parameter N = " + N + ", parameter REG_OUT = " + P + ") (\n" +
          "  input  wire clk,\n  input  wire [N-1:0] a, b,\n  output wire [N:0]   y\n);\n" +
          "  wire [N:0] sum = a + b;\n" +
          "  generate\n" +
          "    if (REG_OUT) begin : g_reg\n" +
          "<span" + on(P) + ">      reg [N:0] y_q;                    <span class='c'>// " + (N + 1) + " flip-flops</span>\n" +
          "      always @(posedge clk) y_q &lt;= sum;\n" +
          "      assign y = y_q;</span>\n" +
          "    end else begin : g_comb\n" +
          "<span" + on(!P) + ">      assign y = sum;                   <span class='c'>// just wires</span></span>\n" +
          "    end\n" +
          "  endgenerate\n" +
          "endmodule";
      },
      tree: function (N, P) {
        return ["add_opt #(.N(" + N + "), .REG_OUT(" + P + "))", P ? "└─ g_reg   reg [" + N + ":0] y_q  (always @(posedge clk))" : "└─ g_comb  (continuous assign only)", "   " + (P ? "g_comb was never created" : "g_reg was never created: no flip-flops, no clock load")];
      },
      draw: function (N, P) {
        var W = 520, H = 130, s = "";
        s += "<text x='6' y='60' class='hwlab'>a, b [" + (N - 1) + ":0]</text><line x1='80' y1='66' x2='128' y2='66' class='hwline' marker-end='url(#ga)'/>";
        s += "<rect x='130' y='36' width='100' height='60' rx='6' class='hwb'/><text x='180' y='62' text-anchor='middle'>+</text><text x='180' y='80' text-anchor='middle' class='hwlab'>" + N + "-bit adder</text>";
        if (P) {
          s += "<line x1='230' y1='66' x2='288' y2='66' class='hwline' marker-end='url(#ga)'/>";
          s += "<rect x='290' y='36' width='96' height='60' rx='6' class='hwb'/><text x='338' y='62' text-anchor='middle'>" + (N + 1) + " DFF</text><text x='338' y='80' text-anchor='middle' class='hwlab'>g_reg.y_q</text>";
          s += "<polygon points='332,96 338,88 344,96' class='hwclk'/><text x='338' y='118' text-anchor='middle' class='hwlab'>clk</text>";
          s += "<line x1='386' y1='66' x2='448' y2='66' class='hwline' marker-end='url(#ga)'/>";
        } else {
          s += "<line x1='230' y1='66' x2='448' y2='66' class='hwline' marker-end='url(#ga)'/><text x='338' y='58' text-anchor='middle' class='hwok'>g_comb: wire</text>";
        }
        s += "<text x='454' y='71' class='hwout'>y [" + N + ":0]</text>";
        return { W: W, H: H, svg: s };
      },
      count: function (N, P) { return P ? (N + 1) + " flip-flops, one clock cycle of latency" : "0 flip-flops, result available in the same cycle (combinational)"; }
    }
  };

  function init(root) {
    var view = "rca", N = 4, P = 1, depth = 24;
    var pre = el("pre", { class: "mini vcodepre" });
    var pic = el("div", { class: "gatepic genpic" });
    var tree = el("pre", { class: "mini" });
    var count = el("p", { class: "simnote" });
    var pS = el("span");
    var nS = UI.slider("N (WIDTH)", 1, 16, 1, N, function (v) { return String(v); }, function (v) { N = v; render(); });
    var pSeg = UI.seg([[1, "REG_OUT = 1"], [0, "REG_OUT = 0"]], 1, function (v) { P = v; render(); });
    pS.appendChild(pSeg);
    var dOut = el("div", { class: "readout" });
    var dS = UI.slider("FIFO DEPTH", 2, 1024, 1, depth, function (v) { return String(v); }, function (v) { depth = v; clog(); });

    function clog() {
      var aw = Math.ceil(Math.log2(depth));
      dOut.innerHTML = "<span><code>localparam AW = $clog2(DEPTH);</code></span><span>DEPTH = <b>" + depth + "</b></span><span>AW = <b>" + aw + "</b></span>" +
        "<span>addresses 0 … " + ((1 << aw) - 1) + (Math.pow(2, aw) !== depth ? " (" + ((1 << aw) - depth) + " unused)" : " (exact)") + "</span>";
    }
    function render() {
      var V = VIEWS[view];
      pS.style.display = view === "cond" ? "" : "none";
      pre.innerHTML = V.code(N, P);
      tree.textContent = "Elaborated hierarchy\n" + V.tree(N, P).join("\n");
      var d = V.draw(N, P);
      pic.innerHTML = "<svg viewBox='0 0 " + d.W + " " + d.H + "' width='" + d.W + "' style='max-width:none' role='img' aria-label='Generated hardware'>" +
        "<defs><marker id='ga' viewBox='0 0 10 10' refX='9' refY='5' markerWidth='7' markerHeight='7' orient='auto-start-reverse'><path d='M0,0L10,5L0,10z' class='hwarrow'/></marker></defs>" + d.svg + "</svg>";
      count.innerHTML = "<b>After elaboration:</b> " + esc(V.count(N, P)) + ". The source did not change; only the parameter did.";
    }

    root.appendChild(el("div", { class: "simbar" }, [
      UI.seg(Object.keys(VIEWS).map(function (k) { return [k, VIEWS[k].name]; }), view, function (v) { view = v; render(); })
    ]));
    root.appendChild(el("div", { class: "simbar" }, [el("div", { class: "controls", style: "margin:0;min-width:220px" }, [nS]), pS]));
    root.appendChild(pic);
    root.appendChild(count);
    root.appendChild(el("div", { class: "twocol" }, [pre, tree]));
    root.appendChild(el("h4", { text: "Sizing with $clog2", style: "margin:0.8rem 0 0.2rem" }));
    root.appendChild(el("div", { class: "controls", style: "max-width:360px" }, [dS]));
    root.appendChild(dOut);
    render(); clog();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="generate"]').forEach(init);
  });
})();
