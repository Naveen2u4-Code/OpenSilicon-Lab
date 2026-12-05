/* A designer's etiquette: "which would you send?" One workplace situation at a time, three
   possible messages or actions; choose one and read why the best one is best. */
(function () {
  "use strict";
  var el = UI.el;
  var S = [
    { title: "Asking for help with a tool failure",
      sit: "OpenLane stops during detailed routing on your block. You have tried for an hour. You message the senior engineer who maintains the flow.",
      opts: [
        "OpenLane not working!! Please help urgently.",
        "Hi, my block fails in detailed routing (step 37) with \"[ERROR DRT-0073] No access point for pin u_fifo/_412_/D\". OpenLane 2 on sky130A, config in branch fifo-pd, log attached. I tried lowering PL_TARGET_DENSITY to 0.5 and got the same error on a different pin. Could you point me in a direction when you have a few minutes?",
        "(a phone photo of the terminal, no text)"],
      best: 1,
      why: "The good message lets the reader help in two minutes without asking anything back: the exact error text (searchable), the step, versions, where the files are, what you already tried and what happened. It also respects their time. \"Urgently\" and a photo of a screen make them do your work of collecting information first." },
    { title: "A bug in a colleague's RTL",
      sit: "The day before RTL freeze, your test of the integrated SoC fails inside a colleague's UART block. You can see the bug: a missing default in a case statement.",
      opts: [
        "Fix it yourself, commit it to the main branch, and say nothing: it is a one-line fix and they are busy.",
        "Message the block owner (copying the lead, since freeze is tomorrow): \"uart_rx: test soc_uart_loopback fails at 1.21 ms, waveform attached. I think the case in rx_fsm has no default and holds state in an illegal encoding. Proposed fix on branch fix-uart-default; can you review it today?\"",
        "Wait: it may not matter in real use, and raising it now could delay the freeze."],
      best: 1,
      why: "The owner knows their block best and must review any change to it; an unreviewed commit before a freeze is how two bugs become three. Bringing evidence (the failing test, a waveform) and a proposed fix makes it fast to act on. Keeping quiet about a known failure is never acceptable: a bug found after tape-out costs a mask set." },
    { title: "The schedule is slipping",
      sit: "On Tuesday you realise you will not finish the APB register block's verification by Friday's milestone. The coverage closure is taking longer than planned.",
      opts: [
        "Work late every night, and if it is still not done, explain on Friday afternoon.",
        "Tell the lead now: \"I'll miss Friday for apb_regs verification: coverage is at 78 %, and closing the error-response items needs a new sequence, about three more days. Options: (a) Friday with error responses left as a known gap, (b) next Wednesday complete, (c) Friday complete if someone can write the error sequence. Which do you prefer?\"",
        "Mark the milestone as done and finish the remaining items next week."],
      best: 1,
      why: "Bad news is cheap early and expensive late. Telling on Tuesday gives the lead time to re-plan; the numbers make the problem concrete; the options turn a complaint into a decision. Reporting work as done when it is not is the one thing that destroys trust permanently." },
    { title: "Receiving a review comment",
      sit: "In code review, a colleague writes on your pull request: \"line 58: this always_comb doesn't assign state_d in the IDLE branch; it will infer a latch.\"",
      opts: [
        "\"It works in my simulation.\"",
        "\"Good catch, thanks. Fixed in 3f2a1c: defaults at the top of the block. I also added verilator --lint-only -Wall to the CI so it fails on LATCH warnings.\"",
        "Resolve the comment without replying, and fix it later."],
      best: 1,
      why: "A review comment is help, not an attack. Thank the reviewer, fix it, and say where. Even better, prevent the whole class of mistake (here, a lint gate in CI). \"It works in my simulation\" is exactly the problem: RTL simulation hides what synthesis will build." },
    { title: "Giving a review comment",
      sit: "You review a teammate's FSM. The case statement has no default, so a latch will be inferred.",
      opts: [
        "\"This is wrong.\"",
        "\"line 42: case (state_q) has no default and IDLE does not assign state_d, so synthesis infers a latch for state_d (Verilator reports LATCH on this line). Suggest state_d = state_q; at the top of the block. Otherwise looks good to me.\"",
        "Approve it: they are senior to you, and it probably works."],
      best: 1,
      why: "Point to the line, say what goes wrong and why, give the evidence and a suggested fix, and keep the tone about the code, not the person. Mention what is good too. Seniority does not exempt anyone from review: an approval means you read it." },
    { title: "Reporting a bug in an open-source tool",
      sit: "Yosys produces a netlist that does not match your RTL in gate-level simulation. You want to report it on the project's GitHub.",
      opts: [
        "Open an issue: \"Yosys is broken, synthesis gives wrong results\", attaching your whole project as a 40 MB zip.",
        "Search the existing issues first; then open one with a 12-line Verilog file that reproduces it, the exact command, the Yosys version (yosys -V), the expected and the actual output, and what you already ruled out.",
        "Add \"+1, same problem\" to five open issues that look related."],
      best: 1,
      why: "Maintainers are often volunteers. A minimal reproducible example (the smallest input that still shows the bug) is the most valuable thing you can give them, and cutting your design down often reveals that the bug was yours. Search first so you do not file a duplicate. \"+1\" comments notify everyone and add nothing." },
    { title: "A friend asks for the PDK",
      sit: "During your internship you use a commercial foundry PDK under the company's NDA. A friend at another college asks you to send the transistor models for a project.",
      opts: [
        "Send them: they are only SPICE models, not the layout rules.",
        "Decline, explain that the PDK is under NDA, and point them to the open PDKs they can use freely: SkyWater Sky130, GlobalFoundries GF180MCU and IHP SG13G2.",
        "Send them, but ask your friend not to share them further."],
      best: 1,
      why: "Foundry PDKs, models included, are confidential under agreements that bind you and your employer; leaking them can end an internship and harm the company's foundry relationship. The open PDKs exist precisely so that students can learn and even tape out without an NDA." },
    { title: "One violation left at sign-off",
      sit: "Two hours before the shuttle deadline, one DRC violation remains in a filler region of your block. You think it is a false error of the rule deck.",
      opts: [
        "Add a waiver yourself and submit; there is no time to discuss.",
        "Tell the lead now with the rule name, the location, a screenshot and your reasoning for why it is not real, and ask for a decision; if it is waived, record the waiver with the reason and who approved it.",
        "Comment out the rule in the DRC deck so the check passes."],
      best: 1,
      why: "Waivers are normal, but they are decided by the person responsible for the tape-out and documented, so that anyone looking later knows what was accepted and why. Silently waiving, or editing the checker so it passes, turns a possible false error into an invisible real one." },
    { title: "Writing a commit message",
      sit: "You fixed the FIFO so that a push while full is ignored even when a pop happens in the same cycle, and added a directed test for it.",
      opts: [
        "fix",
        "fifo: ignore push when full even with a simultaneous pop (BUG_4); add directed test push_pop_full",
        "changed some files, should work now"],
      best: 1,
      why: "A commit message is read months later by someone (often you) trying to understand why a line changed. Say what changed and why, in one line, with the block's name first. One change per commit makes it possible to revert just that change." },
    { title: "Something broke on the lab bench",
      sit: "While measuring with the lab's shared VNA, you over-tighten and damage the connector on one of the calibrated SMA cables.",
      opts: [
        "Put the cable back with the others; it still seems to work.",
        "Label the cable as damaged, set it aside, write it in the lab logbook and tell the lab in-charge the same day.",
        "Hide it at the back of the drawer."],
      best: 1,
      why: "A damaged connector makes every later measurement with it wrong, and can damage the instrument's port, which is far more expensive. Everyone breaks something eventually; what people remember is whether you told them. Use a torque wrench on SMA connectors to avoid this in the first place." }
  ];

  var ROT = [0, 2, 1, 1, 0, 2, 1, 2, 0, 2];

  function init(root) {
    var i = 0, ans = {}, score = 0;
    var head = el("div", { class: "readout" }), title = el("h4"), sit = el("p"), opts = el("div"), why = el("div");
    var nav = el("div", { class: "simbar" });
    var prev = el("button", { type: "button", class: "btn small", text: "← previous" }), next = el("button", { type: "button", class: "btn small", text: "next →" });
    prev.addEventListener("click", function () { i = (i + S.length - 1) % S.length; render(); });
    next.addEventListener("click", function () { i = (i + 1) % S.length; render(); });
    nav.appendChild(prev); nav.appendChild(next);
    [head, title, sit, opts, why, nav].forEach(function (e) { root.appendChild(e); });

    function render() {
      var s = S[i], a = ans[i];
      head.innerHTML = "<span>situation <b>" + (i + 1) + "</b> of " + S.length + "</span><span>best choice picked <b>" + score + "</b> of " + Object.keys(ans).length + " answered</span>";
      title.textContent = s.title;
      sit.textContent = s.sit;
      opts.innerHTML = "";
      // show the options in a different order in each situation, so the position gives nothing away
      [0, 1, 2].map(function (j) { return (j + ROT[i % ROT.length]) % 3; }).forEach(function (k) {
        var o = s.opts[k];
        var b = el("button", { type: "button", class: "btn small et-opt" + (a === undefined ? "" : k === s.best ? " right" : k === a ? " wrong" : ""), text: o });
        b.addEventListener("click", function () {
          if (ans[i] === undefined) { ans[i] = k; if (k === s.best) score++; }
          render();
        });
        opts.appendChild(b);
      });
      why.innerHTML = a === undefined ? "<p class='muted'>Which would you send or do? Choose one.</p>" :
        "<p><b style='color:var(" + (a === s.best ? "--ok" : "--warn") + ")'>" + (a === s.best ? "That's the one." : "The option outlined in green is the better one.") + "</b> " + s.why + "</p>";
    }
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="etiquette"]').forEach(init);
  });
})();
