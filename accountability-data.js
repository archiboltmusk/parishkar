/* Parishkar Shared Sector Accountability Ledger (West Bengal & Purulia)
   Single source of truth for accountability.html, jago.html, and demands.html.
   Uses MGR taxonomy (entity -> attribute -> category -> subcategory) and explicit
   Promise vs Delivery vs Consequence scoring backed by primary official records. */
(function (root) {
  'use strict';

  const LAST_REVIEWED = '2026-12-23';

  const URLS = {
    prs26: 'https://prsindia.org/budgets/states/west-bengal-budget-analysis-2026-27',
    prs25: 'https://prsindia.org/files/budget/budget_state/west-bengal/2025/West_Bengal_Budget_Analysis_2025-26.pdf',
    cagExec: 'https://www.digitalreports.cag.gov.in/sfar/westbengal/chapter/executive-summary',
    cag2: 'https://www.digitalreports.cag.gov.in/sfar/westbengal/chapter/2',
    cag3: 'https://www.digitalreports.cag.gov.in/sfar/westbengal/chapter/3',
    ncrb22: 'https://www.ncrb.mha.gov.in/uploads/nationalcrimerecordsbureau/custom/1701607577CrimeinIndia2022Book1.pdf',
    ncrb23: 'https://www.ncrb.mha.gov.in/uploads/files/1CrimeinIndia2023PartI1.pdf',
    plfs: 'https://www.mospi.gov.in/sites/default/files/publication_reports/AnnualReport_PLFS2023-24L2.pdf',
    udise: 'https://dashboard.udiseplus.gov.in/report2026/static/media/UDISE+2024_25_Booklet_existing.118ba29d4773e6372f72.pdf'
  };

  const SECTORS = [
    {
      id: 'industry',
      name: 'Industry',
      mgr: { entity: 'State & District Economy', attribute: 'Capital Outlay & MSME', category: 'Industry', subcategory: 'Industrial Infrastructure & Irrigation' },
      incumbent: 'Dept. of Industry, Commerce & Enterprises (GoWB) + District Industries Centre, Purulia',
      promise: 8.0,
      delivery: 4.2,
      need: 8.0,
      grievanceScore: 2.0,
      auditScore: 3.0,
      consequenceScore: 1.0,
      auditStatus: 'adverse',
      auditLabel: 'CAG Adverse Finding',
      statusBadge: 'Overdue · CAG Adverse',
      updated: '2026-12-23',
      dataPeriod: '2026-06',
      promiseText: 'Capital-led industrial push, MSME corridors, and ₹40,930 crore state capital outlay budgeted for 2026–27 (+55% over 2025–26 RE) after ₹39,338 crore budgeted in 2025–26.',
      budgetText: '2025–26 capital outlay Revised Estimate fell 33% below Budget Estimate statewide; Water Supply & Sanitation capital outlay dropped 82% from BE to RE (PRS 2026–27).',
      outcomeText: 'Manufacturing accounts for 23% of WB GSDP vs Services 58% (PRS 2025–26). In Purulia, 83% of farmed land remains single-crop monsoon paddy with only 21.6% irrigated and industrial base concentrated in Raghunathpur.',
      grievanceText: 'District single-window clearance turnaround and industrial grievance disposal rates for Purulia are not published in an open ledger.',
      grievanceRti: true,
      auditText: 'CAG SFAR 2024–25 (Ch. 2) flagged >25% budget-to-actual deviation in 44 Capital Voted grants and ₹70,662.25 crore total state budget savings (18.09%).',
      consequenceText: 'No public officer-level accountability or penalty register published for repeated capital-outlay under-utilisation.',
      consequenceRti: true,
      sources: [
        { label: 'PRS Budget 2026–27', url: URLS.prs26 },
        { label: 'PRS Budget 2025–26', url: URLS.prs25 },
        { label: 'CAG SFAR Ch. 2', url: URLS.cag2 }
      ],
      localLink: { label: 'Purulia Blueprint →', href: 'blueprint.html' }
    },
    {
      id: 'welfare',
      name: 'Welfare',
      mgr: { entity: 'Social Protection & Rural Services', attribute: 'Transfers & Basic Utilities', category: 'Welfare', subcategory: 'Pensions, Water & Cess Utilisation' },
      incumbent: 'Dept. of Women & Child Dev. and Social Welfare + Panchayat & Rural Dev. (GoWB)',
      promise: 8.5,
      delivery: 6.4,
      need: 7.0,
      grievanceScore: 3.0,
      auditScore: 3.0,
      consequenceScore: 1.0,
      auditStatus: 'adverse',
      auditLabel: 'CAG Adverse Finding',
      statusBadge: 'Mixed · CAG Adverse',
      updated: '2026-12-23',
      dataPeriod: '2026-06',
      promiseText: 'Expanded cash-transfer and social protection umbrella: Annapurna Bhandar (₹36,000 cr), Jai Bangla old-age pensions (₹8,151 cr), and rural employment support (VB G RAM G ₹11,000 cr) in 2026–27 BE.',
      budgetText: 'Social Welfare & Nutrition: ₹45,653 cr (2024–25 Actuals) → ₹47,234 cr (2025–26 BE) → ₹53,696 cr (2025–26 RE) → ₹63,894 cr (2026–27 BE). However, SC/ST/Minorities capital outlay RE dropped 64% below BE in 2025–26.',
      outcomeText: 'High budget absorption on direct transfers, but basic rural infrastructure lags sharply in Purulia: only 32.45% of rural households have a Jal Jeevan Mission tap connection (lowest in WB; 749th of 754 districts).',
      grievanceText: 'Block-level pension/ration grievance disposal times in Purulia are not published in a machine-readable public register.',
      grievanceRti: true,
      auditText: 'CAG SFAR 2024–25 flagged ₹2,776.79 cr unspent BOCWW worker welfare cess, ₹1,809.66 cr cess not transferred to designated funds, and ₹7,462.82 cr paddy procurement advance spent without budget provision.',
      consequenceText: 'No public recovery or disciplinary action log linked to unspent welfare cess or delayed household tap rollouts.',
      consequenceRti: true,
      sources: [
        { label: 'PRS Budget 2026–27', url: URLS.prs26 },
        { label: 'CAG SFAR Ch. 2', url: URLS.cag2 },
        { label: 'CAG SFAR Ch. 3', url: URLS.cag3 }
      ],
      localLink: { label: 'Public Money →', href: 'money.html' }
    },
    {
      id: 'education',
      name: 'Education',
      mgr: { entity: 'Public Schooling', attribute: 'Teacher Deployment & Enrolment', category: 'Education', subcategory: 'Primary & Secondary Schools' },
      incumbent: 'School Education Dept. (GoWB) + District Inspector of Schools, Purulia',
      promise: 7.5,
      delivery: 4.3,
      need: 8.5,
      grievanceScore: 2.0,
      auditScore: 3.0,
      consequenceScore: 1.0,
      auditStatus: 'adverse',
      auditLabel: 'CAG Adverse Finding',
      statusBadge: 'Overdue · CAG Adverse',
      updated: '2026-12-23',
      dataPeriod: '2026-06',
      promiseText: 'Universal foundational literacy, teacher deployment, and secondary school expansion backed by ₹54,798 cr Education budget in 2026–27 BE (incl. ₹20,936 cr non-govt secondary, ₹10,699 cr primary, ₹3,000 cr Samagra Shiksha).',
      budgetText: 'Education, Sports, Arts & Culture fell sharply mid-year: ₹40,835 cr (2024–25 Actuals) → ₹50,559 cr (2025–26 BE) → ₹36,262 cr (2025–26 RE, −28.3% cut) → ₹54,798 cr (2026–27 BE).',
      outcomeText: 'UDISE+ 2024–25 records 3,812 zero-enrolment schools in WB (with 17,965 teachers), 6,482 single-teacher schools (2,35,494 enrolments), and only 11.6% secondary schools. Purulia tracks 4,040 schools on record.',
      grievanceText: 'School-wise teacher vacancy and mid-day meal grievance resolution rates for Purulia blocks are not publicly released.',
      grievanceRti: true,
      auditText: 'CAG separately flagged 520 West Bengal schools (8,596 students) operating with zero teachers alongside acute teacher-deployment mismatches.',
      consequenceText: 'No published administrative penalty or public rationalisation schedule resolving zero-teacher vs zero-enrolment schools.',
      consequenceRti: true,
      sources: [
        { label: 'UDISE+ 2024–25', url: URLS.udise },
        { label: 'PRS Budget 2026–27', url: URLS.prs26 }
      ],
      localLink: { label: 'Purulia Schools →', href: 'schools.html' }
    },
    {
      id: 'healthcare',
      name: 'Healthcare',
      mgr: { entity: 'Public Health Delivery', attribute: 'Rural PHCs & Maternal Care', category: 'Healthcare', subcategory: 'Maternal, Child & Primary Care' },
      incumbent: 'Dept. of Health & Family Welfare (GoWB) + CMOH Purulia',
      promise: 7.5,
      delivery: 4.6,
      need: 9.0,
      grievanceScore: 2.0,
      auditScore: 3.5,
      consequenceScore: 1.0,
      auditStatus: 'adverse',
      auditLabel: 'CAG Adverse Finding',
      statusBadge: 'Overdue · CAG Adverse',
      updated: '2026-12-23',
      dataPeriod: '2026-06',
      promiseText: 'Strengthened rural PHCs, maternal/child nutrition, ₹200 cr smartphones for 70,000 ASHA & 1 lakh+ Anganwadi workers (2025–26), and ₹25,530 cr Health budget in 2026–27 BE.',
      budgetText: 'Health & Family Welfare: ₹19,042 cr (2024–25 Actuals) → ₹21,939 cr (2025–26 BE) → ₹20,835 cr (2025–26 RE) → ₹25,530 cr (2026–27 BE: Urban ₹9,025 cr vs Rural ₹3,164 cr; Ayushman Bharat ₹3,100 cr).',
      outcomeText: 'NFHS-5 Purulia: 57.8% four antenatal check-ups (down from 68.6%), 77.9% child anaemia, and reported MMR 176 vs WB 103 & India 97 (SRS 2018–20). Rural health allocation remains nearly 3× smaller than urban health.',
      grievanceText: 'PHC/block hospital doctor-vacancy and patient grievance turnaround times in Purulia are not published on a public dashboard.',
      grievanceRti: true,
      auditText: 'CAG SFAR 2024–25 flagged ₹8,296.51 cr unspent across SNA bank accounts (PFMS) and ₹1,35,686.44 cr pending Utilisation Certificates across 53 state departments.',
      consequenceText: 'No public maternal-death audit follow-up register or officer accountability record published at district level.',
      consequenceRti: true,
      sources: [
        { label: 'PRS Budget 2026–27', url: URLS.prs26 },
        { label: 'PRS Budget 2025–26', url: URLS.prs25 },
        { label: 'CAG SFAR Exec Summary', url: URLS.cagExec }
      ],
      localLink: { label: 'Purulia Data →', href: 'data.html' }
    },
    {
      id: 'law_order',
      name: 'Law & Order',
      mgr: { entity: 'Policing & Public Safety', attribute: 'Investigation & Complaints', category: 'Law & Order', subcategory: 'District Police Execution' },
      incumbent: 'Home & Hill Affairs Dept. (GoWB) + Superintendent of Police, Purulia',
      promise: 7.0,
      delivery: 5.8,
      need: 7.5,
      grievanceScore: 3.0,
      auditScore: 5.0,
      consequenceScore: 2.0,
      auditStatus: 'pending',
      auditLabel: 'Audit Pending / Mixed',
      statusBadge: 'In Progress · Audit Pending',
      updated: '2026-12-23',
      dataPeriod: '2026-06',
      promiseText: 'Modernised district policing, faster investigation, and expanded station staffing backed by ₹14,278 cr Police budget in 2026–27 BE (₹9,386 cr for District Police).',
      budgetText: 'Police expenditure: ₹11,214 cr (2024–25 Actuals) → ₹12,281 cr (2025–26 BE) → ₹11,919 cr (2025–26 RE) → ₹14,278 cr (2026–27 BE) — steady 97% RE-to-BE execution.',
      outcomeText: 'NCRB Crime in India 2022 records West Bengal IPC chargesheeting rate at 90.6% (3rd highest in India behind Kerala 96.0% and Puducherry 91.3%). District conviction-rate & case-pendency tables remain lagged.',
      grievanceText: 'Police station-level complaint disposal times and Purulia Police Complaints Authority outcomes are not publicly listed.',
      grievanceRti: true,
      auditText: 'Strong budget execution on police grants, but independent station-level performance and custody-compliance audits are not published in open format.',
      consequenceText: 'Public register of departmental inquiries or disciplinary penalties against erring officers is not available online.',
      consequenceRti: true,
      sources: [
        { label: 'NCRB 2022 Book 1', url: URLS.ncrb22 },
        { label: 'NCRB 2023 Part I', url: URLS.ncrb23 },
        { label: 'PRS Budget 2026–27', url: URLS.prs26 }
      ],
      localLink: { label: 'Emergency Helplines →', href: 'helplines.html' }
    },
    {
      id: 'anti_corrupt',
      name: 'Anti-Corrupt',
      mgr: { entity: 'Fiscal Integrity & Audit', attribute: 'Utilisation Certificates & Controls', category: 'Anti-Corruption', subcategory: 'CAG Financial Compliance' },
      incumbent: 'Finance Dept. & Directorate of Anti-Corruption Branch (GoWB) + PAC',
      promise: 8.0,
      delivery: 2.8,
      need: 9.0,
      grievanceScore: 2.0,
      auditScore: 1.5,
      consequenceScore: 1.0,
      auditStatus: 'adverse',
      auditLabel: 'CAG Adverse Finding',
      statusBadge: 'Critical · CAG Adverse',
      updated: '2026-12-23',
      dataPeriod: '2026-06',
      promiseText: 'Transparent digital fund flow (PFMS/IFMS), timely Utilisation Certificates, and zero unauthorised public expenditure across all 53 state departments.',
      budgetText: 'FY 2024–25 Total Budget ₹3,90,638.04 cr vs Actual Expenditure ₹3,19,975.79 cr (₹70,662.25 cr savings / 18.09%). ₹26,876.61 cr spent across 385 cases without budget provision (CAG Ch. 2).',
      outcomeText: 'CAG SFAR 2024–25 (Ch. 3) shows 3,76,251 Utilisation Certificates worth ₹1,35,686.44 cr outstanding as on 31 March 2025 (₹52,301.49 cr pre-2019–20; down 47% YoY), 4,454 pending AC bills (₹568.98 cr), and ₹2,649.30 cr in PD accounts.',
      grievanceText: 'Public tracking of vigilance complaints, tender blacklistings, and RTI first-appeal disposal rates is not published.',
      grievanceRti: true,
      auditText: 'CAG flagged ₹13,486.92 cr excess disbursement over legislative authorisation and ₹8,296.51 cr idle in SNA accounts — high risk of misappropriation without UCs.',
      consequenceText: 'No public ledger showing officers surcharged, suspended, or prosecuted following CAG audit paragraphs.',
      consequenceRti: true,
      sources: [
        { label: 'CAG SFAR Ch. 3', url: URLS.cag3 },
        { label: 'CAG SFAR Ch. 2', url: URLS.cag2 },
        { label: 'CAG SFAR Exec Summary', url: URLS.cagExec }
      ],
      localLink: { label: 'Track Public Works →', href: 'works.html' }
    },
    {
      id: 'women_safety',
      name: 'Women Safety',
      mgr: { entity: 'Gender Safety & Protection', attribute: 'Crime Prevention & Child Marriage', category: 'Women Safety', subcategory: 'Fast-Track Justice & Protection' },
      incumbent: 'Home Dept. + Women & Child Development Dept. (GoWB) + Purulia District Administration',
      promise: 8.5,
      delivery: 4.1,
      need: 9.0,
      grievanceScore: 2.0,
      auditScore: 4.5,
      consequenceScore: 1.5,
      auditStatus: 'pending',
      auditLabel: 'Audit Pending / Mixed',
      statusBadge: 'Open · Audit Pending',
      updated: '2026-12-23',
      dataPeriod: '2026-06',
      promiseText: 'Zero tolerance for gender violence, prevention of child marriage, fast-track women safety helplines, and economic empowerment transfers.',
      budgetText: 'Funded jointly through Police (₹14,278 cr BE 2026–27) and Social Welfare & Nutrition (₹63,894 cr BE 2026–27), without a standalone district women-safety capital line.',
      outcomeText: 'NCRB 2022 recorded 34,738 Crimes Against Women cases in WB (4th highest volume nationally; national rate 66.4/lakh in 2022 and 66.2/lakh in 2023). NFHS-5 Purulia shows 37% of girls married before age 18.',
      grievanceText: 'One-Stop Centre (Sakhi) caseloads, women helpline turnaround times, and Purulia fast-track court disposal rates are not publicly reported.',
      grievanceRti: true,
      auditText: 'High state IPC chargesheeting rate (90.6%) contrasts with persistent under-age marriage (37% in Purulia) and unpublished conviction-to-trial timelines.',
      consequenceText: 'No district-level public scorecard of fast-track court convictions or child-marriage prevention enforcement actions.',
      consequenceRti: true,
      sources: [
        { label: 'NCRB 2022 Book 1', url: URLS.ncrb22 },
        { label: 'NCRB 2023 Part I', url: URLS.ncrb23 },
        { label: 'PRS Budget 2026–27', url: URLS.prs26 }
      ],
      localLink: { label: 'Helplines & Safety →', href: 'helplines.html' }
    },
    {
      id: 'employment',
      name: 'Employment',
      mgr: { entity: 'Livelihoods & Rural Wages', attribute: 'Jobs, Skills & Wage Continuity', category: 'Employment', subcategory: 'Rural Work & Construction Cess' },
      incumbent: 'Labour Dept. & Rural Development Dept. (GoWB) + District Magistrate, Purulia',
      promise: 8.0,
      delivery: 4.8,
      need: 8.5,
      grievanceScore: 2.0,
      auditScore: 3.5,
      consequenceScore: 1.0,
      auditStatus: 'adverse',
      auditLabel: 'CAG Adverse Finding',
      statusBadge: 'Overdue · CAG Adverse',
      updated: '2026-12-23',
      dataPeriod: '2026-06',
      promiseText: 'Rural wage guarantee continuity, youth skill pipelines, and expanded rural development spending (₹24,555 cr Rural Dev BE 2026–27, incl. ₹11,000 cr VB G RAM G).',
      budgetText: 'Rural Development: ₹10,738 cr (2024–25 Actuals) → ₹14,227 cr (2025–26 BE) → ₹10,600 cr (2025–26 RE, −25.5% shortfall) → ₹24,555 cr (2026–27 BE).',
      outcomeText: 'PLFS 2023–24 places West Bengal unemployment at 3.5% vs India 3.2% (national youth 15–29 rate 10.2%). In Purulia (Census/Blueprint), marginal workers outnumber main workers, reflecting seasonal distress migration.',
      grievanceText: 'Wage-delay compensation claims and Purulia block-level job-card grievance disposal logs are not publicly published.',
      grievanceRti: true,
      auditText: 'CAG SFAR 2024–25 flagged ₹2,776.79 cr unspent Building & Other Construction Workers Welfare (BOCWW) cess alongside a 25.5% mid-year Rural Development RE cut.',
      consequenceText: 'No public record of delay-compensation penalties paid to rural workers or officers held liable for unspent worker cess.',
      consequenceRti: true,
      sources: [
        { label: 'MoSPI PLFS 2023–24', url: URLS.plfs },
        { label: 'PRS Budget 2026–27', url: URLS.prs26 },
        { label: 'CAG SFAR Ch. 3', url: URLS.cag3 }
      ],
      localLink: { label: 'Purulia Blueprint →', href: 'blueprint.html' }
    }
  ];

  // Derived scores using the published formula
  SECTORS.forEach(function (s) {
    const ratioScore = Math.min(s.delivery / s.promise, 1) * 10;
    s.gap = +(s.promise - s.delivery).toFixed(1);
    s.acctScore = +(
      0.40 * ratioScore +
      0.20 * s.grievanceScore +
      0.20 * s.auditScore +
      0.20 * s.consequenceScore
    ).toFixed(1);
  });

  function getById(id) {
    return SECTORS.find(function (s) { return s.id === id; }) || SECTORS[0];
  }

  function matchTopic(key) {
    const k = String(key || '').toLowerCase();
    if (/health|water|air|waste|sanit|hospital|phc|aqi/.test(k)) return getById('healthcare');
    if (/edu|school|youth|skill|college|library/.test(k)) return getById('education');
    if (/job|employ|livelihood|career|mgnrega|work|labour/.test(k)) return getById('employment');
    if (/industr|power|wifi|road|infra|irrig|agri|farm/.test(k)) return getById('industry');
    if (/money|fund|mplad|mlalad|beup|rti|corrupt|audit|tender|gov|civic|politic/.test(k)) return getById('anti_corrupt');
    if (/women|safety|girl|marriage/.test(k)) return getById('women_safety');
    if (/police|law|crime|order|traffic|helpline/.test(k)) return getById('law_order');
    return getById('welfare');
  }

  function csvEsc(val) {
    const str = String(val == null ? '' : val);
    return /[",\n\r]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
  }

  function toCSV() {
    const headers = [
      'Sector', 'MGR_Entity', 'MGR_Attribute', 'MGR_Category', 'MGR_Subcategory',
      'Incumbent_Authority', 'Promise_10', 'Delivery_10', 'Gap_P_Minus_D',
      'India_Need_Benchmark', 'Grievance_Score', 'Audit_Score', 'Consequence_Score',
      'Accountability_Score', 'Audit_Status', 'Last_Reviewed', 'Primary_Sources'
    ];
    const rows = SECTORS.map(function (s) {
      return [
        s.name, s.mgr.entity, s.mgr.attribute, s.mgr.category, s.mgr.subcategory,
        s.incumbent, s.promise.toFixed(1), s.delivery.toFixed(1), s.gap.toFixed(1),
        s.need.toFixed(1), s.grievanceScore.toFixed(1), s.auditScore.toFixed(1),
        s.consequenceScore.toFixed(1), s.acctScore.toFixed(1), s.auditLabel,
        s.updated, s.sources.map(function (src) { return src.label + ' (' + src.url + ')'; }).join(' | ')
      ].map(csvEsc).join(',');
    });
    return headers.join(',') + '\n' + rows.join('\n') + '\n';
  }

  root.PARISHKAR_ACCOUNTABILITY_LEDGER = {
    version: '2.0',
    lastReviewed: LAST_REVIEWED,
    formula: 'Accountability Score (0-10) = 0.40 * [min(Delivery / Promise, 1) * 10] + 0.20 * Grievance + 0.20 * Audit + 0.20 * Consequence',
    urls: URLS,
    sectors: SECTORS,
    getById: getById,
    matchTopic: matchTopic,
    toCSV: toCSV
  };
})(typeof window !== 'undefined' ? window : globalThis);
