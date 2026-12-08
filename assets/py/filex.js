/* File explorer for P11. Mount: <div class="py-filex"></div>. Plain JavaScript, no Python needed.
   One small file drawn character by character, with the file position as a cursor. The buttons call open(),
   read(), readline(), write(), seek(), tell() and close(); the results and errors are the ones CPython gives
   (for ASCII text; buffering is left out: a write reaches the file at once). */
(function () {
  "use strict";
  var START = "PASS a\nFAIL b\n", NEW = "PASS c\n";
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function py(t) { return "'" + t.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/'/g, "\\'") + "'"; }

  function mount(root) {
    var data = START, mode = null, pos = 0, closed = true, log = [];
    function btn(a, t, cls) { return '<button type="button" class="btn small ' + (cls || "") + '" data-a="' + a + '">' + esc(t) + "</button>"; }
    root.innerHTML =
      '<div class="hp-ctl"><label>f = open("log.txt", <select class="fex-mode">' +
      ["r", "w", "a", "x", "r+"].map(function (m) { return '<option value="' + m + '">"' + m + '"</option>'; }).join("") + "</select>)</label>" + btn("open", "open", "primary") + btn("close", "f.close()") + "</div>" +
      '<div class="hp-ctl fex-ops">' + btn("read", "f.read()") + btn("read4", "f.read(4)") + btn("readline", "f.readline()") + btn("write", 'f.write("PASS c\\n")') + btn("seek0", "f.seek(0)") + btn("tell", "f.tell()") + "</div>" +
      '<div class="fex-tape" role="img" aria-label="The characters of the file and the file position"></div>' +
      '<pre class="fex-log" aria-live="polite"></pre>' +
      '<div class="hp-ctl">' + btn("delete", "delete the file") + btn("reset", "start again") + "</div>";
    var $ = function (s) { return root.querySelector(s); };

    function draw() {
      var h = "", open = !closed, cur = open ? '<i class="fex-cur" title="position ' + pos + '"></i>' : "";
      if (data === null) h = '<span class="fex-none">log.txt does not exist</span>';
      else {
        for (var i = 0; i < data.length; i++) {
          if (i === pos) h += cur;
          h += '<span class="' + (data[i] === "\n" ? "nl" : "") + '">' + (data[i] === "\n" ? "\\n" : data[i] === " " ? "&nbsp;" : esc(data[i])) + "</span>" + (data[i] === "\n" ? "<br>" : "");
        }
        if (pos >= data.length) h += cur;
        h += '<span class="fex-eof">' + (data.length ? "end of file" : "empty file") + "</span>";
      }
      $(".fex-tape").innerHTML = '<div class="fex-cap">log.txt on the disk' + (open ? " · open in mode \"" + mode + "\", position " + pos : " · closed") + "</div>" + h;
      $(".fex-log").innerHTML = log.slice(-7).map(function (l) {
        return '<span class="fex-in">&gt;&gt;&gt; ' + esc(l[0]) + "</span>" + (l[1] == null ? "" : '\n<span class="' + (l[2] ? "fex-err" : "fex-out") + '">' + esc(l[1]) + "</span>");
      }).join("\n") || '<span class="fex-in">&gt;&gt;&gt; </span>';
    }
    function say(call, out, err) { log.push([call, out == null ? null : out, !!err]); }

    function act(a) {
      if (a === "reset") { data = START; mode = null; pos = 0; closed = true; log = []; return; }
      if (a === "delete") {
        if (!closed) { closed = true; say("f.close()"); }
        var had = data !== null; data = null;
        return say('os.remove("log.txt")', had ? null : "FileNotFoundError: [Errno 2] No such file or directory: 'log.txt'", !had);
      }
      if (a === "open") {
        var m = $(".fex-mode").value, call = 'f = open("log.txt", "' + m + '")';
        if ((m === "r" || m === "r+") && data === null) return say(call, "FileNotFoundError: [Errno 2] No such file or directory: 'log.txt'", true);
        if (m === "x" && data !== null) return say(call, "FileExistsError: [Errno 17] File exists: 'log.txt'", true);
        if (m === "w" || m === "x" || data === null) data = "";
        mode = m; closed = false; pos = m === "a" ? data.length : 0;
        return say(call);
      }
      var CALL = { read: "f.read()", read4: "f.read(4)", readline: "f.readline()", write: 'f.write("PASS c\\n")', seek0: "f.seek(0)", tell: "f.tell()", close: "f.close()" }[a];
      if (mode === null) return say(CALL, "NameError: name 'f' is not defined", true);
      if (a === "close") { closed = true; return say(CALL); }
      if (closed) return say(CALL, "ValueError: I/O operation on closed file", true);
      if (a === "tell") return say(CALL, String(pos));
      if (a === "seek0") { pos = 0; return say(CALL, "0"); }
      if (a === "write") {
        if (mode === "r") return say(CALL, "io.UnsupportedOperation: not writable", true);
        if (mode === "a") pos = data.length;
        data = data.slice(0, pos) + NEW + data.slice(pos + NEW.length); pos += NEW.length;
        return say(CALL, String(NEW.length));
      }
      if (mode !== "r" && mode !== "r+") return say(CALL, "io.UnsupportedOperation: not readable", true);
      var end = a === "read" ? data.length : a === "read4" ? Math.min(data.length, pos + 4) : data.indexOf("\n", pos) < 0 ? data.length : data.indexOf("\n", pos) + 1;
      var got = data.slice(pos, end); pos = Math.max(pos, end);
      say(CALL, py(got));
    }
    root.addEventListener("click", function (e) { var b = e.target.closest("[data-a]"); if (b) { act(b.dataset.a); draw(); } });
    draw();
  }
  function init() { [].forEach.call(document.querySelectorAll(".py-filex"), mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
