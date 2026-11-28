/* SVG schematic primitives for the analog sims. Every function returns an SVG string.
   Two-terminal parts are drawn between two points on a horizontal or vertical line;
   the part body sits in the middle and wires fill the rest. Styling lives in style.css (.ckt). */
(function (global) {
  "use strict";
  function f(n) { return Math.round(n * 10) / 10; }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

  function wire(pts, cls) {
    return '<polyline class="w ' + (cls || "") + '" points="' + pts.map(function (p) { return f(p[0]) + "," + f(p[1]); }).join(" ") + '"/>';
  }
  // "V_L" -> V with subscript L (in SVG text)
  function subs(s) { return String(s).replace(/_([A-Za-z0-9]+)/g, '<tspan baseline-shift="sub" font-size="80%">$1</tspan>'); }
  function text(x, y, s, cls, anchor) {
    s = subs(s);
    return '<text class="' + (cls || "t") + '" x="' + f(x) + '" y="' + f(y) + '" text-anchor="' + (anchor || "middle") + '">' + s + "</text>";
  }
  function node(x, y) { return '<circle class="nd" cx="' + f(x) + '" cy="' + f(y) + '" r="3.2"/>'; }

  // local frame: part runs along +u from (x1,y1) to (x2,y2); body drawn by fn(u0, len) in a rotated group
  function part(x1, y1, x2, y2, body, blen, cls, lab, lpos) {
    var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy), ang = Math.atan2(dy, dx) * 180 / Math.PI;
    var a = (L - blen) / 2;
    var s = '<g class="' + (cls || "") + '" transform="translate(' + f(x1) + "," + f(y1) + ") rotate(" + f(ang) + ')">' +
      '<line class="w" x1="0" y1="0" x2="' + f(a) + '" y2="0"/><line class="w" x1="' + f(a + blen) + '" y1="0" x2="' + f(L) + '" y2="0"/>' +
      '<g transform="translate(' + f(a) + ',0)">' + body + "</g></g>";
    if (lab) {
      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2, vert = Math.abs(dx) < Math.abs(dy);
      var side = lpos || 1;
      s += vert ? text(mx + 16 * side, my + 4, lab, "t", side > 0 ? "start" : "end") : text(mx, my - 14 * side + (side < 0 ? 10 : 0), lab, "t");
    }
    return s;
  }
  function res(x1, y1, x2, y2, lab, cls, lpos) {
    var pts = [[0, 0]], n = 6, w = 36;
    for (var i = 0; i < n; i++) pts.push([w * (i + 0.5) / n, i % 2 ? 7 : -7]);
    pts.push([w, 0]);
    return part(x1, y1, x2, y2, '<polyline class="el" points="' + pts.map(function (p) { return f(p[0]) + "," + f(p[1]); }).join(" ") + '"/>', w, cls, lab, lpos);
  }
  function cap(x1, y1, x2, y2, lab, cls, lpos) {
    return part(x1, y1, x2, y2, '<line class="w" x1="0" y1="0" x2="5" y2="0"/><line class="w" x1="9" y1="0" x2="14" y2="0"/>' +
      '<line class="el" x1="5" y1="-12" x2="5" y2="12"/><line class="el" x1="9" y1="-12" x2="9" y2="12"/>', 14, cls, lab, lpos);
  }
  function ind(x1, y1, x2, y2, lab, cls, lpos) {
    var d = "M0,0";
    for (var i = 0; i < 4; i++) d += " a5,6 0 0 1 10,0";
    return part(x1, y1, x2, y2, '<path class="el" d="' + d + '"/>', 40, cls, lab, lpos);
  }
  // vertical sources from y1 (top, +) to y2 (bottom)
  function vsrc(x, y1, y2, lab, cls) {
    var m = (y1 + y2) / 2;
    return '<g class="' + (cls || "") + '">' + wire([[x, y1], [x, m - 15]]) + wire([[x, m + 15], [x, y2]]) +
      '<circle class="el" cx="' + f(x) + '" cy="' + f(m) + '" r="15"/>' +
      text(x, m - 3, "+", "pm") + text(x, m + 11, "−", "pm") + "</g>" + (lab ? text(x - 22, m + 4, lab, "t", "end") : "");
  }
  function isrc(x, y1, y2, lab, cls, down) {
    var m = (y1 + y2) / 2, a = down ? 1 : -1;
    return '<g class="' + (cls || "") + '">' + wire([[x, y1], [x, m - 15]]) + wire([[x, m + 15], [x, y2]]) +
      '<circle class="el" cx="' + f(x) + '" cy="' + f(m) + '" r="15"/>' +
      '<line class="el" x1="' + f(x) + '" y1="' + f(m - 8 * a) + '" x2="' + f(x) + '" y2="' + f(m + 7 * a) + '"/>' +
      '<polyline class="el" points="' + f(x - 5) + "," + f(m + 2 * a) + " " + f(x) + "," + f(m + 8 * a) + " " + f(x + 5) + "," + f(m + 2 * a) + '"/>' +
      "</g>" + (lab ? text(x - 22, m + 4, lab, "t", "end") : "");
  }
  function gnd(x, y) {
    return '<g class="gnd"><line class="el" x1="' + f(x - 11) + '" y1="' + f(y) + '" x2="' + f(x + 11) + '" y2="' + f(y) + '"/>' +
      '<line class="el" x1="' + f(x - 7) + '" y1="' + f(y + 4) + '" x2="' + f(x + 7) + '" y2="' + f(y + 4) + '"/>' +
      '<line class="el" x1="' + f(x - 3) + '" y1="' + f(y + 8) + '" x2="' + f(x + 3) + '" y2="' + f(y + 8) + '"/></g>';
  }
  /* current arrow centred at (x,y) pointing along dir ('r','l','u','d'); label beside it */
  function arrow(x, y, dir, lab, cls, lside) {
    var v = { r: [1, 0], l: [-1, 0], u: [0, -1], d: [0, 1] }[dir], s = 7;
    var tip = [x + v[0] * s, y + v[1] * s], b1 = [x - v[0] * s + v[1] * 5, y - v[1] * s + v[0] * 5], b2 = [x - v[0] * s - v[1] * 5, y - v[1] * s - v[0] * 5];
    var out = '<polygon class="arr ' + (cls || "") + '" points="' + [tip, b1, b2].map(function (p) { return f(p[0]) + "," + f(p[1]); }).join(" ") + '"/>';
    if (lab) {
      var horiz = v[1] === 0, sd = lside || 1;
      out += horiz ? text(x, y + 20 * sd - (sd < 0 ? 6 : 0), lab, "ti " + (cls || "")) : text(x + 12 * sd, y + 4, lab, "ti " + (cls || ""), sd > 0 ? "start" : "end");
    }
    return out;
  }
  function svg(w, h, body, cls) {
    return '<svg class="ckt ' + (cls || "") + '" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '" role="img">' + body + "</svg>";
  }

  global.Ckt = { wire: wire, text: text, node: node, res: res, cap: cap, ind: ind, vsrc: vsrc, isrc: isrc, gnd: gnd, arrow: arrow, svg: svg, esc: esc };
})(window);
