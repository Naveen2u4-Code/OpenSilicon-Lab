/* Internship tracker, VLSI company directory and career-source directory for VLSI / ECE students (India), 2026-27.
   win: application windows as [startMonth, endMonth] pairs (1 = Jan); [1, 12] = rolling.
   Every link was checked on 28 Nov 2026. Links marked by a site that blocks automated checks were confirmed as
   the company's own careers page but could not be loaded by script. Windows change every year: confirm on the official page. */
window.INTERNSHIPS = {
  updated: "28 November 2026",
  categories: [
    { id: "vlsi", name: "Semiconductor companies", color: "#2f5bd3" },
    { id: "gov", name: "Government programmes", color: "#e5793b" },
    { id: "iit", name: "IITs, IISc and academies", color: "#1f9d6b" },
    { id: "nit", name: "NITs", color: "#7b4fc9" },
    { id: "iiit", name: "IIITs", color: "#0e8a7e" },
    { id: "other", name: "Startups and other programmes", color: "#b0347a" }
  ],
  tracker: [
    // org, program, window text, win, duration, eligibility, mode, url, category
    ["Qualcomm", "Qualcomm Intern Program (6 or 11 months)", "Jul – Sep (for next year), Jan – Mar (for summer)", [[7, 9], [1, 3]], "3 – 11 months", "B.Tech / M.Tech", "Online application", "careers.qualcomm.com/careers", "vlsi"],
    ["Intel", "Hardware & Software Internship", "Sep – Nov", [[9, 11]], "6 – 12 months", "B.Tech / M.Tech", "Online application", "www.intel.com/content/www/us/en/jobs/jobs-at-intel.html", "vlsi"],
    ["Synopsys", "University hiring: interns", "Aug – Oct", [[8, 10]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "careers.synopsys.com", "vlsi"],
    ["Cadence", "Internship Program", "Aug – Oct", [[8, 10]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "www.cadence.com/en_US/home/company/careers.html", "vlsi"],
    ["NVIDIA", "University Recruiting: internships", "Aug – Oct", [[8, 10]], "3 – 6 months", "B.Tech / M.Tech / PhD", "Online application", "www.nvidia.com/en-us/about-nvidia/careers/university-recruiting/", "vlsi"],
    ["Samsung Semiconductor India R&D", "Internship Program", "Sep – Nov", [[9, 11]], "2 – 6 months", "B.Tech / M.Tech", "Campus / online", "semiconductor.samsung.com/about-us/careers/", "vlsi"],
    ["Texas Instruments", "Internship Program", "Jul – Sep (campus drives)", [[7, 9]], "2 – 6 months", "Pre-final year B.Tech / M.Tech", "Campus / online", "careers.ti.com/en/sites/CX", "vlsi"],
    ["Micron", "Internship Program", "Aug – Oct", [[8, 10]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "careers.micron.com/careers", "vlsi"],
    ["AMD", "Internship Program", "Jul – Sep", [[7, 9]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "careers.amd.com/careers-home/jobs", "vlsi"],
    ["Broadcom", "Internship Program", "Aug – Oct", [[8, 10]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "www.broadcom.com/company/careers", "vlsi"],
    ["Infineon Technologies", "Student Internship", "Feb – Apr", [[2, 4]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "www.infineon.com/careers", "vlsi"],
    ["STMicroelectronics", "Internship Program", "Jan – Mar", [[1, 3]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "www.st.com/content/st_com/en/about/careers.html", "vlsi"],
    ["Analog Devices", "Internship Program", "Jan – Mar", [[1, 3]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "www.analog.com/en/about-adi/careers.html", "vlsi"],
    ["MediaTek", "Internship Program", "Feb – Apr", [[2, 4]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "careers.mediatek.com", "vlsi"],
    ["Marvell Technology", "Internship Program", "Jan – Mar", [[1, 3]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "marvell.wd1.myworkdayjobs.com/MarvellCareers", "vlsi"],
    ["Renesas", "Internship Program", "Jan – Mar", [[1, 3]], "3 – 6 months", "B.Tech / M.Tech", "Online application", "www.renesas.com/en/about/careers", "vlsi"],

    ["ISRO (all centres)", "Internship & Student Project Trainee Scheme", "Rolling, through each centre's portal", [[1, 12]], "45 days – 6 months", "B.Tech / M.Tech (min. 60%)", "Online", "www.isro.gov.in/InternshipAndProjects.html", "gov"],
    ["C-DAC", "Project Internship", "Jan – Dec (rolling)", [[1, 12]], "1 – 6 months", "B.Tech / M.Tech", "Online", "cdac.in/internship", "gov"],
    ["Chips to Startup (C2S), MeitY", "Semiconductor internship / apprenticeship", "Check notices (2026 call closed in June)", [[4, 6]], "Up to 12 months", "B.Tech / M.Tech", "Online", "c2s.gov.in/internship.jsp", "gov"],
    ["DRDO (individual labs)", "Student internship / apprenticeship", "Mar – May (apply to each lab)", [[3, 5]], "4 – 8 weeks", "B.Tech / M.Tech", "Letter via college to the lab", "drdo.gov.in", "gov"],
    ["AICTE", "National Internship Portal (VLSI listings)", "Jan – Dec (rolling)", [[1, 12]], "1 – 6 months", "Diploma / B.Tech / M.Tech", "Online", "internship.aicte-india.org", "gov"],

    ["IAS · INSA · NASI", "Summer Research Fellowship Programme (SRFP)", "Nov – Dec", [[11, 12]], "8 weeks", "B.Tech 2nd/3rd year, M.Tech", "Online", "www.ias.ac.in/Fellowships/Summer_Research_Fellowship_Programme/", "iit"],
    ["IIT Delhi", "Summer Research Fellowship Programme (SRFP)", "Mar – Apr (2026 deadline 3 Apr)", [[3, 4]], "8 weeks", "Toppers from other institutes", "Online", "home.iitd.ac.in/index.php/internships", "iit"],
    ["IIT Madras", "Summer Fellowship Programme", "Jan – Mar", [[1, 3]], "2 months", "B.Tech / M.Tech", "Online", "ssp.iitm.ac.in", "iit"],
    ["IIT Kanpur", "SURGE (Students-Undergraduate Research Graduate Excellence)", "Jan – Feb", [[1, 2]], "8 – 10 weeks", "B.Tech / M.Tech", "Online", "surge.iitk.ac.in", "iit"],
    ["IIT Hyderabad", "SURE (Summer Undergraduate Research Exposure)", "Feb – Mar", [[2, 3]], "8 weeks", "B.Tech / M.Tech", "Online", "www.iith.ac.in/news/2026/02/27/Summer-Undergraduate-Research-Exposure/", "iit"],
    ["IIT Bombay", "Research internship (check institute notices)", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Online / faculty", "www.iitb.ac.in", "iit"],
    ["IIT Kharagpur", "Summer internship (check institute notices)", "Jan – Mar", [[1, 3]], "2 months", "B.Tech / M.Tech", "Online / faculty", "www.iitkgp.ac.in", "iit"],
    ["IIT Roorkee", "SPARK summer internship (check notices)", "Jan – Mar", [[1, 3]], "2 months", "B.Tech / M.Tech", "Online", "iitr.ac.in", "iit"],
    ["IISc Bangalore", "Through IAS SRFP or a faculty mentor", "Nov – Dec", [[11, 12]], "8 weeks", "B.Tech / M.Tech", "SRFP / email faculty", "iisc.ac.in", "iit"],

    ["NIT Trichy", "Summer / Project Internship", "Feb – Apr", [[2, 4]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "nitt.edu/home/internships/", "nit"],
    ["NIT Warangal", "Summer Internship Program", "Feb – Apr", [[2, 4]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "nitw.ac.in/internship", "nit"],
    ["NIT Surathkal", "Research internship (department notices)", "Feb – Apr", [[2, 4]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "www.nitk.ac.in", "nit"],
    ["NIT Calicut", "Student internship (department notices)", "Feb – Apr", [[2, 4]], "2 – 3 months", "B.Tech / M.Tech", "Institute / department", "nitc.ac.in", "nit"],

    ["IIIT Hyderabad", "Summer internship (faculty labs)", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Institute / faculty", "www.iiit.ac.in", "iiit"],
    ["IIIT Bangalore", "Research internship (faculty labs)", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Institute / faculty", "www.iiitb.ac.in", "iiit"],
    ["IIIT Pune", "Summer internship", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Institute / faculty", "www.iiitp.ac.in", "iiit"],
    ["IIIT Allahabad", "Research internship", "Jan – Mar", [[1, 3]], "2 – 3 months", "B.Tech / M.Tech", "Institute / faculty", "iiita.ac.in", "iiit"],

    ["NPTEL", "NPTEL Internship", "Oct – Dec", [[10, 12]], "4 weeks", "B.Tech / M.Tech / PhD", "Online", "nptel.ac.in/internship", "other"],
    ["Google", "STEP Internship", "Jul – Sep", [[7, 9]], "10 – 12 weeks", "1st / 2nd year", "Online application", "buildyourfuture.withgoogle.com/programs/step", "other"],
    ["Samsung R&D Institute Bangalore", "Internship Program", "Sep – Nov", [[9, 11]], "2 – 6 months", "B.Tech / M.Tech", "Campus / online", "research.samsung.com/sri-b", "other"],
    ["Tessolve Semiconductor", "Internship (rolling)", "Jan – Dec (rolling)", [[1, 12]], "3 – 6 months", "B.Tech / M.Tech", "Online / email", "www.tessolve.com/careers/", "other"],
    ["eInfochips (Arrow)", "Internship (rolling)", "Jan – Dec (rolling)", [[1, 12]], "3 – 6 months", "B.Tech / M.Tech", "Online / email", "www.einfochips.com/careers/", "other"],
    ["Mindgrove Technologies", "Intern roles (RISC-V SoC startup, Chennai)", "Jan – Dec (rolling)", [[1, 12]], "3 – 6 months", "B.Tech / M.Tech", "Online", "mindgrovetech.in/careers", "other"],
    ["InCore Semiconductors", "Intern roles (RISC-V cores, Chennai)", "Jan – Dec (rolling)", [[1, 12]], "3 – 6 months", "B.Tech / M.Tech", "Online / email", "incoresemi.com", "other"],
    ["MosChip Technologies", "Intern / trainee roles (Hyderabad)", "Jan – Dec (rolling)", [[1, 12]], "3 – 6 months", "B.Tech / M.Tech", "Online", "moschip.com/careers/", "other"]
  ],

  /* VLSI companies with design, fab or test operations in India. Locations are the main India sites. */
  companyGroups: [
    { id: "chip", name: "Chip companies (India design centres)", color: "#2f5bd3" },
    { id: "eda", name: "EDA and IP", color: "#1f9d6b" },
    { id: "equip", name: "Fabs and equipment", color: "#7b4fc9" },
    { id: "svc", name: "Design services", color: "#e5793b" },
    { id: "indian", name: "Indian chip companies and startups", color: "#b0347a" },
    { id: "govt", name: "Government and PSU", color: "#0e8a7e" }
  ],
  companies: [
    // name, group, India locations, focus, careers url
    ["Intel", "chip", "Bengaluru, Hyderabad", "CPUs, SoCs, GPUs", "www.intel.com/content/www/us/en/jobs/jobs-at-intel.html"],
    ["AMD", "chip", "Bengaluru, Hyderabad", "CPUs, GPUs, FPGAs (Xilinx)", "careers.amd.com/careers-home/jobs"],
    ["NVIDIA", "chip", "Bengaluru, Hyderabad, Pune", "GPUs, networking, AI systems", "www.nvidia.com/en-us/about-nvidia/careers/"],
    ["Qualcomm", "chip", "Hyderabad, Bengaluru, Chennai", "Mobile SoCs, modems", "careers.qualcomm.com/careers"],
    ["Texas Instruments", "chip", "Bengaluru", "Analog, embedded processors", "careers.ti.com/en/sites/CX"],
    ["Analog Devices", "chip", "Bengaluru, Hyderabad", "Analog, mixed-signal", "www.analog.com/en/about-adi/careers.html"],
    ["Infineon Technologies", "chip", "Bengaluru", "Power, automotive, security ICs", "www.infineon.com/careers"],
    ["STMicroelectronics", "chip", "Greater Noida", "MCUs, analog, power", "www.st.com/content/st_com/en/about/careers.html"],
    ["Micron", "chip", "Hyderabad, Bengaluru, Sanand (ATMP)", "Memory", "careers.micron.com/careers"],
    ["Samsung Semiconductor India R&D", "chip", "Bengaluru", "Memory, SoC, foundry design", "semiconductor.samsung.com/about-us/careers/"],
    ["MediaTek", "chip", "Bengaluru, Noida", "Mobile and connectivity SoCs", "careers.mediatek.com"],
    ["Marvell", "chip", "Bengaluru, Hyderabad, Pune", "Data-infrastructure silicon", "marvell.wd1.myworkdayjobs.com/MarvellCareers"],
    ["Broadcom", "chip", "Bengaluru, Hyderabad", "Networking, storage, broadband", "www.broadcom.com/company/careers"],
    ["Renesas", "chip", "Bengaluru, Hyderabad, Noida", "MCUs, analog, power", "www.renesas.com/en/about/careers"],
    ["Microchip Technology", "chip", "Bengaluru, Chennai", "MCUs, FPGAs, analog", "www.microchip.com/en-us/about/careers"],
    ["onsemi", "chip", "Bengaluru", "Power, image sensors", "www.onsemi.com/careers"],
    ["Western Digital / SanDisk", "chip", "Bengaluru", "Flash memory, storage controllers", "jobs.westerndigital.com"],
    ["Silicon Labs", "chip", "Hyderabad", "Wireless IoT SoCs", "silabs.wd1.myworkdayjobs.com/SiliconlabsCareers"],
    ["MaxLinear", "chip", "Bengaluru", "Broadband, connectivity", "www.maxlinear.com/company/careers"],
    ["Synaptics", "chip", "Bengaluru", "Edge-AI and connectivity SoCs", "www.synaptics.com/careers"],
    ["Apple", "chip", "Bengaluru, Hyderabad", "Silicon engineering", "jobs.apple.com/en-in/search"],
    ["Cisco", "chip", "Bengaluru", "Networking ASICs", "jobs.cisco.com"],
    ["Tenstorrent", "chip", "Bengaluru", "AI processors, RISC-V", "tenstorrent.com/careers"],

    ["Synopsys", "eda", "Bengaluru, Hyderabad, Noida", "EDA tools, IP", "careers.synopsys.com"],
    ["Cadence", "eda", "Noida, Bengaluru", "EDA tools, IP", "www.cadence.com/en_US/home/company/careers.html"],
    ["Siemens EDA", "eda", "Noida, Bengaluru", "EDA tools (Calibre, Questa)", "jobs.siemens.com/careers"],
    ["Arm", "eda", "Bengaluru, Noida", "CPU and system IP", "careers.arm.com"],
    ["SiFive", "eda", "Bengaluru", "RISC-V processor IP", "www.sifive.com/careers"],
    ["Rambus", "eda", "Bengaluru", "Memory and interface IP", "www.rambus.com/careers/"],
    ["Keysight", "eda", "Gurugram", "Test, measurement, EDA", "jobs.keysight.com"],

    ["Tata Electronics", "equip", "Dholera (fab), Jagiroad (OSAT), Bengaluru", "Foundry, assembly and test", "www.tataelectronics.com/careers"],
    ["GlobalFoundries", "equip", "Bengaluru", "Foundry design enablement", "gf.com/careers/"],
    ["Applied Materials", "equip", "Bengaluru, Chennai", "Fab equipment", "amat.wd1.myworkdayjobs.com/External"],
    ["Lam Research", "equip", "Bengaluru", "Fab equipment", "careers.lamresearch.com"],
    ["KLA", "equip", "Chennai", "Process control, inspection", "www.kla.com/careers"],

    ["Tessolve", "svc", "Bengaluru, Hyderabad, Chennai", "Test, validation, design services", "www.tessolve.com/careers/"],
    ["eInfochips (Arrow)", "svc", "Ahmedabad, Bengaluru, Pune", "ASIC, FPGA, embedded", "www.einfochips.com/careers/"],
    ["L&T Technology Services", "svc", "Bengaluru, Vadodara, Mysuru", "VLSI and embedded services", "www.ltts.com/careers"],
    ["HCLTech", "svc", "Noida, Bengaluru, Hyderabad", "Semiconductor engineering services", "www.hcltech.com/careers"],
    ["Wipro", "svc", "Bengaluru, Hyderabad", "VLSI and embedded services", "careers.wipro.com"],
    ["Tata Elxsi", "svc", "Bengaluru", "Embedded and design services", "www.tataelxsi.com/careers"],
    ["Cyient", "svc", "Hyderabad, Bengaluru", "ASIC, analog/RF design", "www.cyient.com/careers"],
    ["Mirafra Technologies", "svc", "Bengaluru, Hyderabad", "RTL, verification, physical design", "mirafra.com/careers/"],
    ["SmartSoC Solutions", "svc", "Bengaluru, Hyderabad, Hubli", "SoC design and verification", "smartsocs.com/career/"],
    ["MosChip Technologies", "svc", "Hyderabad, Bengaluru", "ASIC, FPGA, embedded", "moschip.com/careers/"],
    ["SignOff Semiconductors", "svc", "Bengaluru, Hyderabad", "Physical design, signoff", "signoffsemiconductors.com/careers/"],
    ["LeadSoC Technologies", "svc", "Bengaluru, Hyderabad", "ASIC design, verification", "www.leadsoc.com/careers/"],
    ["Truechip Solutions", "svc", "Noida, Bengaluru", "Verification IP", "www.truechip.net/careers"],
    ["Quest Global", "svc", "Bengaluru", "Semiconductor engineering services", "www.quest-global.com/careers/"],
    ["ACL Digital", "svc", "Bengaluru, Pune", "VLSI and embedded services", "www.acldigital.com/careers"],

    ["Mindgrove Technologies", "indian", "Chennai", "RISC-V SoCs", "mindgrovetech.in/careers"],
    ["InCore Semiconductors", "indian", "Chennai", "RISC-V processor cores", "incoresemi.com"],
    ["Saankhya Labs (Tejas Networks)", "indian", "Bengaluru", "Wireless and broadcast SoCs", "www.saankhyalabs.com"],
    ["Signalchip", "indian", "Bengaluru", "4G/5G RF and baseband chips", "signalchip.com"],
    ["Netrasemi", "indian", "Thiruvananthapuram", "Edge-AI SoCs", "netrasemi.com"],
    ["Vervesemi", "indian", "India", "Precision analog ICs", "vervesemi.com"],
    ["Agnit Semiconductors", "indian", "Bengaluru", "GaN devices", "agnit.in"],
    ["BigEndian Semiconductors", "indian", "Bengaluru", "Vision and edge SoCs", "bigendiansemi.com"],
    ["CG Semi", "indian", "Sanand", "Assembly and test (OSAT)", "cgsemi.com/careers"],
    ["Kaynes Semicon", "indian", "Sanand", "Assembly and test (OSAT)", "kaynessemicon.com/careers"],

    ["SCL (Semi-Conductor Laboratory)", "govt", "Mohali", "180 nm fab, MPW shuttles", "www.scl.gov.in"],
    ["BEL", "govt", "Bengaluru, Ghaziabad, Hyderabad", "Defence electronics, ASICs", "bel-india.in/job-notifications/"],
    ["ISRO", "govt", "Bengaluru, Ahmedabad, Thiruvananthapuram", "Space electronics", "www.isro.gov.in/Careers.html"],
    ["DRDO (RAC recruitment)", "govt", "Labs across India", "Defence electronics", "rac.gov.in"],
    ["C-DAC", "govt", "Pune, Bengaluru, Hyderabad, Noida", "Processors (VEGA), HPC", "www.cdac.in/careers"],
    ["SAMEER", "govt", "Mumbai, Chennai, Kolkata", "RF and microwave", "sameer.gov.in/careers"],
    ["CSIR-CEERI", "govt", "Pilani", "Semiconductor devices, MEMS", "www.ceeri.res.in"]
  ],

  sources: [
    { name: "Industry and government portals", blurb: "Semiconductor job boards and the national programmes.", items: [
      ["AICTE Internship Portal", "internship.aicte-india.org"], ["Chips to Startup (C2S) internships", "c2s.gov.in/internship.jsp"], ["India Semiconductor Mission", "ism.gov.in"],
      ["NASSCOM FutureSkills Prime", "futureskills.nasscom.in"], ["Jobs in Semiconductors", "www.jobsinsemiconductors.com"], ["Semiconductor Engineering: Jobs", "semiengineering.com/jobs/"],
      ["Electronics For You: Careers", "www.electronicsforu.com/category/career"], ["VLSI Universe", "vlsiuniverse.com"], ["MeitY careers", "www.meity.gov.in/content/careers"]] },
    { name: "Government recruitment", blurb: "Defence, space and PSU recruitment pages.", items: [
      ["ISRO careers", "www.isro.gov.in/Careers.html"], ["DRDO Recruitment & Assessment Centre", "rac.gov.in"], ["C-DAC careers", "www.cdac.in/careers"],
      ["BEL job notifications", "bel-india.in/job-notifications/"], ["HAL careers", "www.hal-india.co.in/careers"], ["NIELIT careers", "www.nielit.gov.in/careers"],
      ["BARC careers", "www.barc.gov.in/careers/"], ["SAMEER careers", "sameer.gov.in/careers"], ["BHEL careers", "careers.bhel.in"], ["SAC ISRO Ahmedabad", "www.sac.gov.in/careers"]] },
    { name: "Research internships", blurb: "Summer research at IITs, IISc and national labs.", items: [
      ["IAS-INSA-NASI SRFP", "www.ias.ac.in/Fellowships/Summer_Research_Fellowship_Programme/"], ["IIT Delhi internships", "home.iitd.ac.in/index.php/internships"],
      ["IIT Madras Summer Fellowship", "ssp.iitm.ac.in"], ["IIT Kanpur SURGE", "surge.iitk.ac.in"], ["NIT Trichy internships", "nitt.edu/home/internships/"],
      ["NIT Warangal internships", "nitw.ac.in/internship"], ["NPTEL internship", "nptel.ac.in/internship"], ["IISc Bangalore", "iisc.ac.in"], ["CSIR-CEERI Pilani", "www.ceeri.res.in"]] },
    { name: "Student platforms", blurb: "General job and internship platforms; filter by VLSI, embedded or ECE.", items: [
      ["LinkedIn Jobs", "www.linkedin.com/jobs"], ["Internshala", "internshala.com"], ["Unstop", "unstop.com"], ["Wellfound (AngelList)", "wellfound.com"],
      ["Glassdoor India", "www.glassdoor.co.in"], ["Indeed India", "in.indeed.com"], ["Foundit (Monster)", "www.foundit.in"], ["Freshersworld", "www.freshersworld.com"],
      ["Shine", "www.shine.com"], ["Your college placement cell", ""]] }
  ]
};
