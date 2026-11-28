/* Internship tracker and career-source directory for VLSI / ECE students (India), 2026-27.
   win: application windows as [startMonth, endMonth] pairs (1 = Jan); [1, 12] = rolling.
   Windows and links change every year: always confirm on the official page. */
window.INTERNSHIPS = {
  updated: "November 2026",
  categories: [
    { id: "vlsi", name: "Top VLSI companies", color: "#2f5bd3" },
    { id: "gov", name: "Government organisations", color: "#e5793b" },
    { id: "iit", name: "IITs: research internships", color: "#1f9d6b" },
    { id: "nit", name: "NITs", color: "#7b4fc9" },
    { id: "iiit", name: "IIITs", color: "#0e8a7e" },
    { id: "other", name: "Other programs", color: "#b0347a" }
  ],
  tracker: [
    // org, program, window text, win, duration, eligibility, mode, url, category
    ["Qualcomm", "Qualcomm Intern Program (6 or 11 months)", "Jul – Sep (for next year), Jan – Mar (for summer)", [[7, 9], [1, 3]], "3 – 11 months", "B.Tech / M.Tech", "Online application", "qualcomm.com/careers", "vlsi"],
    ["Intel", "Software & Hardware Internship", "Sep – Nov", [[9, 11]], "8 – 12 weeks", "B.Tech / M.Tech", "Online application", "intel.com/content/www/us/en/careers.html", "vlsi"],
    ["Synopsys", "Internship Program", "Aug – Oct", [[8, 10]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "synopsys.com/careers", "vlsi"],
    ["Cadence", "Internship Program", "Aug – Oct", [[8, 10]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "cadence.com/careers", "vlsi"],
    ["NVIDIA", "Internship Program", "Aug – Oct", [[8, 10]], "3 – 6 months", "B.Tech / M.Tech / PhD", "Online application", "nvidia.com/en-in/careers", "vlsi"],
    ["Samsung Semiconductor", "Internship Program", "Sep – Nov", [[9, 11]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "samsung.com/careers", "vlsi"],
    ["Texas Instruments", "Internship Program", "Aug – Oct", [[8, 10]], "12 weeks", "B.Tech / M.Tech", "Online application", "ti.com/careers", "vlsi"],
    ["Micron", "Internship Program", "Aug – Oct", [[8, 10]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "micron.com/careers", "vlsi"],
    ["AMD", "Internship Program", "Jul – Sep", [[7, 9]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "amd.com/en/corporate/careers", "vlsi"],
    ["Broadcom", "Internship Program", "Aug – Oct", [[8, 10]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "broadcom.com/careers", "vlsi"],
    ["Infineon Technologies", "Student Internship", "Feb – Apr", [[2, 4]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "infineon.com/careers", "vlsi"],
    ["STMicroelectronics", "Internship Program", "Jan – Mar", [[1, 3]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "st.com/careers", "vlsi"],
    ["Analog Devices", "Internship Program", "Jan – Mar", [[1, 3]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "analog.com/en/careers", "vlsi"],
    ["NXP Semiconductors", "Internship Program", "Jan – Mar", [[1, 3]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "nxp.com/careers", "vlsi"],
    ["MediaTek", "Internship Program", "Feb – Apr", [[2, 4]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "mediatek.com/careers", "vlsi"],
    ["Marvell Technology", "Internship Program", "Jan – Mar", [[1, 3]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "marvell.com/careers", "vlsi"],

    ["DRDO (various labs)", "Summer Internship Scheme", "Mar – May", [[3, 5]], "4 – 8 weeks", "B.Tech / M.Tech", "Online / email", "drdo.gov.in", "gov"],
    ["ISRO (various centres)", "Internship / Student Project", "Apr – Jun", [[4, 6]], "2 – 6 months", "B.Tech / M.Tech", "Online", "isro.gov.in/internship", "gov"],
    ["C-DAC", "Project Internship", "Jan – Dec (rolling)", [[1, 12]], "1 – 6 months", "B.Tech / M.Tech", "Online", "cdac.in/internship", "gov"],
    ["Chips to Startup (C2S)", "Internship / Apprenticeship", "Jan – Dec (rolling)", [[1, 12]], "3 – 12 months", "B.Tech / M.Tech / PhD", "Online", "c2s.org.in", "gov"],

    ["IIT Bombay", "Summer Research Internship (SRI)", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Online", "sri.iitb.ac.in", "iit"],
    ["IIT Delhi", "Summer Research Fellowship (SURF)", "Dec – Feb", [[12, 12], [1, 2]], "2 months", "B.Tech / M.Tech", "Online", "internship.iitd.ac.in", "iit"],
    ["IIT Madras", "Summer Fellowship Program", "Jan – Mar", [[1, 3]], "2 months", "B.Tech / M.Tech", "Online", "ssp.iitm.ac.in", "iit"],
    ["IIT Kanpur", "Research Internship Program", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Online", "internship.iitk.ac.in", "iit"],
    ["IIT Kharagpur", "Summer Research Internship", "Jan – Mar", [[1, 3]], "2 months", "B.Tech / M.Tech", "Online", "internship.iitkgp.ac.in", "iit"],
    ["IIT Hyderabad", "Summer Research Internship", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Online", "iith.ac.in/research/internships", "iit"],
    ["IIT Roorkee", "Summer Internship Program", "Jan – Mar", [[1, 3]], "2 months", "B.Tech / M.Tech", "Online", "internship.iitr.ac.in", "iit"],

    ["NIT Trichy", "Summer / Project Internship", "Feb – Apr", [[2, 4]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "nitt.edu/internships", "nit"],
    ["NIT Warangal", "Summer Internship Program", "Feb – Apr", [[2, 4]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "nitw.ac.in/internship", "nit"],
    ["NIT Surathkal", "Research Internship", "Feb – Apr", [[2, 4]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "nitk.ac.in/internship", "nit"],
    ["NIT Calicut", "Student Internship Program", "Feb – Apr", [[2, 4]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "nitc.ac.in/internship", "nit"],

    ["IIIT Hyderabad", "Summer Internship Program", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "iiit.ac.in/internships", "iiit"],
    ["IIIT Bengaluru", "Research Internship", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "iiitb.ac.in/internship", "iiit"],
    ["IIIT Pune", "Summer Internship Program", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "iiitp.ac.in/internships", "iiit"],
    ["IIIT Allahabad", "Research Internship Program", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "iiita.ac.in/internship", "iiit"],

    ["NPTEL", "NPTEL Internship (SWAYAM)", "Oct – Dec", [[10, 12]], "4 weeks", "B.Tech / M.Tech / PhD", "Online", "nptel.ac.in/internship", "other"],
    ["Google", "STEP Internship", "Jul – Sep", [[7, 9]], "12 – 14 weeks", "Pre-final year", "Online application", "careers.google.com", "other"],
    ["Microsoft", "Explore Intern Program", "Jul – Sep", [[7, 9]], "12 – 14 weeks", "Pre-final year", "Online application", "careers.microsoft.com", "other"],
    ["Samsung R&D Institute India", "Internship Program", "Sep – Nov", [[9, 11]], "2 – 6 months", "B.Tech / M.Tech", "Online application", "samsung.com/careers", "other"],
    ["Tessolve Semiconductor", "Internship Program (rolling)", "Jan – Dec (rolling)", [[1, 12]], "3 – 6 months", "B.Tech / M.Tech", "Online / email", "tessolve.com/careers", "other"],
    ["eInfochips (Arrow)", "Internship Program (rolling)", "Jan – Dec (rolling)", [[1, 12]], "3 – 6 months", "B.Tech / M.Tech", "Online / email", "einfochips.com/careers", "other"],
    ["Saankhya Labs", "Internship Program (rolling)", "Jan – Dec (rolling)", [[1, 12]], "3 – 6 months", "B.Tech / M.Tech", "Online / email", "saankhyalabs.com/careers", "other"]
  ],
  sources: [
    { name: "Company careers", blurb: "Apply directly: most VLSI internships are posted only here.", items: [
      ["NVIDIA", "careers.nvidia.com"], ["AMD", "careers.amd.com"], ["Intel", "jobs.intel.com"], ["Qualcomm", "careers.qualcomm.com"],
      ["Broadcom", "careers.broadcom.com"], ["Texas Instruments", "careers.ti.com"], ["Micron", "careers.micron.com"], ["Samsung Semiconductor", "careers.samsung.com"],
      ["NXP", "www.nxp.com/careers"], ["Infineon", "www.infineon.com/career"], ["STMicroelectronics", "www.st.com/en/careers"], ["Analog Devices", "careers.analog.com"],
      ["Marvell", "careers.marvell.com"], ["onsemi", "careers.onsemi.com"], ["Synopsys", "careers.synopsys.com"], ["Cadence", "careers.cadence.com"],
      ["Western Digital", "careers.westerndigital.com"], ["GlobalFoundries", "careers.globalfoundries.com"], ["TSMC", "careers.tsmc.com"], ["Cirrus Logic", "careers.cirrus.com"],
      ["Silicon Labs", "careers.silabs.com"]] },
    { name: "Industry portals", blurb: "Semiconductor job boards, industry bodies and trade media.", items: [
      ["AICTE Internship Portal", "internship.aicte-india.org"], ["Si2", "www.si2.org/internships"], ["NASSCOM FutureSkills", "futureskills.nasscom.in"],
      ["IESA (India Electronics & Semiconductor Association)", "iesaindia.org"], ["Semiconductor Digest", "www.semiconductordigest.com"], ["Electronics For You: Jobs", "www.electronicsforu.com/jobs"],
      ["VLSI Universe", "www.vlsiuniverse.com/jobs"], ["ChipEdge", "www.chipedge.com/careers"], ["VLSI System Design", "www.vlsisystemdesign.com/jobs"],
      ["Semiconductor Engineering", "www.semiengineering.com/careers"], ["Design & Reuse", "www.design-reuse.com/jobs"], ["EFY Career Plus", "careers.electronicsforu.com"],
      ["Tech Design Forums", "www.techdesignforums.com"], ["Jobs in Semiconductors", "www.jobsinsemiconductors.com"], ["Electronic Design: Jobs", "www.electronicdesign.com/jobs"],
      ["All About Circuits: Jobs", "www.allaboutcircuits.com/jobs"], ["Wellfound (AngelList)", "www.wellfound.com"], ["SimplyHired", "www.simplyhired.com"], ["Shine", "www.shine.com"]] },
    { name: "Government sources", blurb: "Defence, space, PSUs and the national semiconductor programme.", items: [
      ["ISRO", "www.isro.gov.in/careers"], ["DRDO", "www.drdo.gov.in/careers"], ["C-DAC", "www.cdac.in/careers"], ["BEL (Bharat Electronics Limited)", "www.bel-india.in/careers"],
      ["HAL (Hindustan Aeronautics Limited)", "www.hal-india.co.in/careers"], ["MeitY Chips to Startup (C2S)", "www.meity.gov.in/content/careers"], ["NIELIT", "www.nielit.gov.in/careers"],
      ["BARC", "www.barc.gov.in/careers"], ["SCL (Semi-Conductor Laboratory)", "www.scl.gov.in/careers"], ["SAMEER", "www.sameer.gov.in/careers"],
      ["ONGC Energy Centre", "www.ongcenergycentre.com/careers"], ["NTPC", "www.ntpc.co.in/careers"], ["Power Grid Corporation of India", "www.powergrid.in/careers"],
      ["BHEL", "careers.bhel.in"], ["IRDE (DRDO)", "www.drdo.gov.in/drdo/labs/irde"], ["RRCAT", "www.rrcat.gov.in/careers"], ["VECC", "www.vecc.gov.in/careers"]] },
    { name: "Research sources", blurb: "IITs, IISc and national labs: research internships, usually summer.", items: [
      ["IIT Bombay", "www.iitb.ac.in/internships"], ["IIT Madras", "www.iitm.ac.in/internships"], ["IIT Delhi", "home.iitd.ac.in/index.php/internships"],
      ["IIT Kanpur", "www.iitk.ac.in/internships"], ["IIT Kharagpur", "www.iitkgp.ac.in/internships"], ["IISc Bangalore", "www.iisc.ac.in/internships"],
      ["SCL Chandigarh", "www.scl.gov.in/careers"], ["CEERI Pilani", "www.ceeri.res.in/careers"], ["SAMEER Research", "www.sameer.gov.in/careers"],
      ["C-MET", "www.cmet.gov.in/careers"], ["CSIR Labs", "www.csir.res.in/careers"], ["IIST Thiruvananthapuram", "www.iist.ac.in/internships"],
      ["NPL New Delhi", "www.nplindia.org/careers"], ["NARL Gadanki", "www.narl.gov.in/careers"], ["SAC ISRO Ahmedabad", "www.sac.gov.in/careers"],
      ["ARIES Nainital", "www.aries.res.in/careers"], ["IMSc Chennai", "www.imsc.res.in/careers"]] },
    { name: "Student platforms", blurb: "General internship and job platforms; filter by VLSI, embedded or ECE.", items: [
      ["LinkedIn Jobs", "www.linkedin.com/jobs"], ["Internshala", "internshala.com"], ["Indeed", "www.indeed.com"], ["Unstop", "www.unstop.com"],
      ["Wellfound (AngelList)", "www.wellfound.com"], ["Glassdoor", "www.glassdoor.co.in"], ["Foundit (Monster)", "www.foundit.in"], ["Freshersworld", "www.freshersworld.com"],
      ["Shiksha Career", "www.shiksha.com/internships"], ["HitBullsEye", "www.hitbullseye.com"], ["PracticeMock Jobs", "www.practicemock.com/jobs"],
      ["Chegg Internships", "www.chegg.com/internships"], ["GradSiren", "www.gradsiren.com"], ["Campus Active", "www.campusactive.com"],
      ["My Careers 360", "www.mycareers360.com"], ["JobHai", "www.jobhai.com"], ["Your college placement cell", ""]] }
  ]
};
