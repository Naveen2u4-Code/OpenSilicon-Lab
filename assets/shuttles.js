/* Worldwide MPW / tape-out shuttles and their submission deadlines, 2026-27.
   date: "YYYY-MM-DD" for a fixed deadline, "YYYY-MM" when only the month is announced.
   Dates come from each operator's own page in November 2026. Shuttles slip:
   always confirm on the official page before planning around a date. */
window.SHUTTLES = {
  updated: "27 November 2026",
  pdks: [
    { id: "sky130", name: "SkyWater SKY130", color: "#2f5bd3" },
    { id: "gf180", name: "GF180MCU", color: "#1f9d6b" },
    { id: "ihp", name: "IHP SG13G2", color: "#7b4fc9" },
    { id: "scl", name: "SCL 180 nm (India)", color: "#e5793b" },
    { id: "comm", name: "Commercial PDKs", color: "#6b7085" }
  ],

  // deadlines: [date, program, run, pdk, what is due, chips back, url]
  deadlines: [
    ["2026-11-30", "Tiny Tapeout", "TTSKY26d / TTSKY26e", "sky130", "Tile design submission", "May 2027", "app.tinytapeout.com"],
    ["2026-12-07", "ChipFoundry chipIgnite", "CI2612", "sky130", "Tape-out (final GDS). Commitment closed 4 Nov 2026", "25 May 2027", "chipfoundry.io"],
    ["2026-12-07", "Tiny Tapeout", "TTGF26c / TTGF26d (on wafer.space Run 3)", "gf180", "Tile design submission", "May – Jun 2027", "app.tinytapeout.com"],
    ["2026-12-09", "wafer.space", "GF180MCU Run 3", "gf180", "Last day to buy a slot", "Q2 2027", "wafer.space"],
    ["2026-12-16", "wafer.space", "GF180MCU Run 3", "gf180", "Clean GDS submission (11:59 pm AoE)", "Q2 2027", "wafer.space"],
    ["2027-03", "Tiny Tapeout", "TTIHP27a (planned)", "ihp", "Tile design submission", "about 8 months later", "tinytapeout.com/chips"],
    ["2027-03-14", "IHP open-source run", "SG13G2 OS run", "ihp", "Tape-in", "about Jul 2027", "www.ihp-microelectronics.com/services/research-and-prototyping-service/mpw-prototyping-service/schedule-price-list"],
    ["2027-03-20", "ChipFoundry chipIgnite", "CI2705", "sky130", "Commitment (reserve a slot)", "3 Nov 2027", "chipfoundry.io"],
    ["2027-04", "Tiny Tapeout", "TTGF27a (planned)", "gf180", "Tile design submission", "to be announced", "tinytapeout.com/chips"],
    ["2027-04-18", "IHP open-source run", "SG13G2 OS run", "ihp", "Tape-in", "about Nov 2027", "www.ihp-microelectronics.com/services/research-and-prototyping-service/mpw-prototyping-service/schedule-price-list"],
    ["2027-05", "Tiny Tapeout", "TTSKY27a (planned)", "sky130", "Tile design submission", "to be announced", "tinytapeout.com/chips"],
    ["2027-05-19", "ChipFoundry chipIgnite", "CI2705", "sky130", "Tape-out (final GDS)", "3 Nov 2027", "chipfoundry.io"],
    ["2027-07", "Tiny Tapeout", "TTGF27b (planned)", "gf180", "Tile design submission", "to be announced", "tinytapeout.com/chips"],
    ["2027-07-24", "ChipFoundry chipIgnite", "CI2709", "sky130", "Commitment (reserve a slot)", "8 Mar 2028", "chipfoundry.io"],
    ["2027-09", "Tiny Tapeout", "TTSKY27b (planned)", "sky130", "Tile design submission", "to be announced", "tinytapeout.com/chips"],
    ["2027-09-22", "ChipFoundry chipIgnite", "CI2709", "sky130", "Tape-out (final GDS)", "8 Mar 2028", "chipfoundry.io"],
    ["2027-10", "Tiny Tapeout", "TTGF27c (planned)", "gf180", "Tile design submission", "to be announced", "tinytapeout.com/chips"],
    ["2027-11-14", "IHP open-source run", "SG13G2 OS run", "ihp", "Tape-in", "about Apr 2028", "www.ihp-microelectronics.com/services/research-and-prototyping-service/mpw-prototyping-service/schedule-price-list"],
    ["2027-12", "Tiny Tapeout", "TTSKY27c (planned)", "sky130", "Tile design submission", "to be announced", "tinytapeout.com/chips"],

    ["2027-01-10", "IHP standard MPW", "SG13 / SG25 runs (via IHP or Europractice)", "comm", "Tape-in", "May – Sep 2027", "www.ihp-microelectronics.com/services/research-and-prototyping-service/mpw-prototyping-service/schedule-price-list"],
    ["2027-05-09", "IHP standard MPW", "SG13 / SG25 runs", "comm", "Tape-in", "Nov – Dec 2027", "www.ihp-microelectronics.com/services/research-and-prototyping-service/mpw-prototyping-service/schedule-price-list"],
    ["2027-07-25", "IHP standard MPW", "SG13 / SG25 runs", "comm", "Tape-in", "Nov 2027 – Apr 2028", "www.ihp-microelectronics.com/services/research-and-prototyping-service/mpw-prototyping-service/schedule-price-list"],
    ["2027-10-03", "IHP standard MPW", "SG13 / SG25 runs", "comm", "Tape-in", "May – Jul 2028", "www.ihp-microelectronics.com/services/research-and-prototyping-service/mpw-prototyping-service/schedule-price-list"]
  ],

  // programs: [program, operator, process, pdk, open PDK?, cost to a student team, what you get, turnaround, how schedule is published, url, region]
  programs: [
    ["Tiny Tapeout", "Tiny Tapeout (UK / USA)", "SKY130, GF180MCU, IHP SG13G2", "sky130", "yes",
     "Low cost per tile; price is listed for each shuttle", "Your design as a tile on a shared chip, with a demo board", "6 – 9 months",
     "Fixed deadlines for each shuttle on the chips page", "tinytapeout.com/chips", "Worldwide"],
    ["chipIgnite", "ChipFoundry (USA)", "SkyWater SKY130", "sky130", "yes",
     "US$ 14,950 per project", "Full Caravel user area (about 10 mm²), 100 packaged parts, evaluation board", "about 6 months",
     "Shuttle table on the home page (commitment, tape-out, delivery)", "chipfoundry.io", "Worldwide"],
    ["wafer.space", "wafer.space (crowd-funded)", "GlobalFoundries GF180MCU", "gf180", "yes",
     "Per-slot price, early-bird discount", "A full die slot, bare dies and packaged parts", "about 5 – 6 months",
     "One run at a time, announced on wafer.space and Crowd Supply", "wafer.space", "Worldwide"],
    ["IHP open-source MPW", "IHP Microelectronics (Germany)", "IHP SG13G2 130 nm SiGe BiCMOS", "ihp", "yes",
     "Free or low cost for approved research and teaching projects", "40 diced dies (default)", "about 8 months",
     "OS runs marked in the IHP MPW schedule; register through the open-source request form", "www.ihp-microelectronics.com/services/research-and-prototyping-service/mpw-prototyping-service/low-cost-open-source-mpw-access-1", "Worldwide"],
    ["SCL 180 nm MPW (C2S / ChipIN)", "SCL Mohali via C-DAC ChipIN Centre", "SCL 180 nm CMOS", "scl", "no (NDA PDK)",
     "Free for institutions in the Chips to Startup (C2S) programme", "Fabricated and packaged chips", "about 6 – 9 months",
     "About every 3 months; dates are sent to C2S institutions and posted on the C2S and ChipIN portals", "c2s.gov.in", "India"],
    ["Europractice IC service", "imec / Fraunhofer / STFC (Europe)", "TSMC, X-FAB, onsemi, IHP, GF, UMC and others", "comm", "no (NDA PDK)",
     "Academic price per mm²; membership needed", "Dies, optional packaging", "3 – 6 months",
     "Yearly table of final-GDS deadlines; the 2027 table usually appears in December", "europractice-ic.com/schedules-prices-2026/", "Europe and partners"],
    ["MOSIS 2.0", "MOSIS (USA)", "TSMC, GlobalFoundries and others", "comm", "no (NDA PDK)",
     "Quote per project", "Dies, optional packaging", "3 – 6 months",
     "Dates given on request or after registration", "www.mosis.com", "Worldwide"],
    ["X-FAB MPW", "X-FAB (Germany / Malaysia)", "XH018, XT018, XH035, XT011 and others", "comm", "no (NDA PDK)",
     "Quote; academic rates via Europractice", "Dies", "3 – 5 months",
     "2026 / 2027 tape-in table on the prototyping page; register 2 weeks before tape-in", "www.xfab.com/manufacturing/prototyping", "Worldwide"],
    ["GlobalShuttle", "GlobalFoundries (USA)", "GF 22FDX, 12LP, 55 nm, 130 nm and others", "comm", "no (NDA PDK)",
     "Quote per project", "Dies", "3 – 6 months",
     "2026–27 MPW schedule on the GlobalShuttle page", "gf.com/manufacturing/services/multi-project-wafer-program/", "Worldwide"],
    ["CMC Microsystems", "CMC (Canada)", "TSMC, GF, IHP and others", "comm", "no (NDA PDK)",
     "Subsidised for Canadian universities", "Dies, packaging", "3 – 6 months",
     "Public fabrication schedule", "competitions.cmc.ca", "Canada"]
  ]
};
