(() => {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const $ = id => document.getElementById(id);

  const LANES = [
    { id: 'centre', title: 'Centre (New Delhi)', sub: 'Whole-country rules & budgets', court: false },
    { id: 'state',  title: 'State (Capital)',    sub: 'Daily life, police, hospitals, land', court: false },
    { id: 'local',  title: 'Local (District & Town)', sub: 'Where work actually happens', court: false },
    { id: 'court',  title: 'Courts (Independent)', sub: 'Does NOT report to politicians or IAS/IPS', court: true }
  ];

  const NODES = [
    {
      id: 'union-min', lane: 'centre', tag: 'Executive', title: 'PM & Union Ministers',
      mini: 'Bosses of national ministries (Railways, Highways, Defence, Finance).',
      whoUnder: 'Cabinet Secretary, Union Secretaries (IAS), Joint/Deputy Secretaries, PSUs, and national agencies.',
      notUnder: 'State Police, state hospitals, local town drains, or High Courts / Supreme Court.',
      myth: 'Ministers set policy and approve national funds — they do not run day-to-day municipal repairs.',
      links: [{ t: 'Offices directory →', h: 'offices.html#all-india-directory', pri: true }, { t: 'Draft RTI →', h: 'rti-letter.html' }]
    },
    {
      id: 'mp', lane: 'centre', tag: 'Lawmaker', title: 'MP (Lok Sabha / Rajya Sabha)',
      mini: 'Votes on national laws, asks questions, recommends MPLADS funds.',
      whoUnder: 'Only personal / constituency office staff (PA, research assistant).',
      notUnder: 'District Collectors (DM), SPs, BDOs, or any government officer — they do NOT report to MPs.',
      myth: 'An MP recommends MPLADS works, but the District Collector (IAS) actually tenders and builds them.',
      links: [{ t: 'Browse all 543 MPs →', h: 'mp.html', pri: true }, { t: 'MPLADS Funds →', h: 'mlalad.html' }, { t: 'Asset Audit →', h: 'audit.html' }]
    },
    {
      id: 'central-ias', lane: 'centre', tag: 'IAS / Bureaucracy', title: 'Central Secretaries (IAS)',
      mini: 'Run national ministries behind the Minister.',
      whoUnder: 'Additional, Joint, Director, Deputy & Under Secretaries, Section Officers.',
      notUnder: 'Cannot override courts or elected legislatures; answerable to RTI & audit.',
      myth: 'They stay across elections while Ministers change.',
      links: [{ t: 'Search 5,565 officers →', h: 'cadre.html', pri: true }]
    },
    {
      id: 'state-min', lane: 'state', tag: 'Executive', title: 'CM & State Ministers',
      mini: 'Bosses of state departments (Police, Health, Roads, Education, Land).',
      whoUnder: 'Chief Secretary, Principal Secretaries (IAS), Department Directorates, and state PSUs.',
      notUnder: 'Railways, Income Tax, Armed Forces, or the High Court.',
      myth: 'State Police report to the State Home Department — not to your local MLA.',
      links: [{ t: 'Offices directory →', h: 'offices.html', pri: true }, { t: 'Promises →', h: 'promises.html' }]
    },
    {
      id: 'mla', lane: 'state', tag: 'Lawmaker', title: 'State MLA',
      mini: 'Votes on state laws & budgets, recommends MLALAD funds.',
      whoUnder: 'Only personal / constituency staff (PA, office coordinator).',
      notUnder: 'DM, SDO, BDO, police OC, or teachers — none report to an MLA.',
      myth: 'MLAs have informal political pull via Ministers/transfers, not legal command over officers.',
      links: [{ t: 'Browse All-India MLAs →', h: 'mla.html?state=all', pri: true }, { t: 'MLA/MP Funds →', h: 'mlalad.html' }, { t: 'Asset Audit →', h: 'audit.html' }]
    },
    {
      id: 'state-ias', lane: 'state', tag: 'IAS / Bureaucracy', title: 'Principal Secretaries (IAS)',
      mini: 'Run state departments (Health, PWD, Home, Finance, Food).',
      whoUnder: 'Special/Joint Secretaries, Directors, and district Collectors (DM) for their department.',
      notUnder: 'Cannot convict anyone or block a valid High Court order.',
      myth: 'Department tenders and policy orders originate here — prime target for Section 6(1) RTIs.',
      links: [{ t: 'Search 5,565 officers →', h: 'cadre.html', pri: true }, { t: 'Draft RTI →', h: 'rti-letter.html' }]
    },
    {
      id: 'dgp', lane: 'state', tag: 'IPS / Police', title: 'DGP & Range IG / DIG (IPS)',
      mini: 'Head of the entire state police force.',
      whoUnder: 'District SPs / SSPs, Police Commissioners, CID, Traffic, Armed Police battalions.',
      notUnder: 'Does not decide guilt or hand out sentences — only courts can.',
      myth: 'Police are under the State Home Dept, separate from the DM in most commissionerates.',
      links: [{ t: 'IAS & IPS Directory →', h: 'cadre.html', pri: true }, { t: 'Draft RTI →', h: 'rti-letter.html' }]
    },
    {
      id: 'dm', lane: 'local', tag: 'IAS / Manager', title: 'DM / Collector / DC (IAS)',
      mini: 'The “city & district manager” who actually executes civic work.',
      whoUnder: 'ADMs, SDMs/SDOs, BDOs, Tehsildars/BL&LROs, Revenue Inspectors, district scheme desks.',
      notUnder: 'Does not run criminal trials or command Parliament/Assembly.',
      myth: 'For stalled roads, drains, funds, or corrupt clerks, the DM is the key desk on the ground.',
      links: [{ t: 'Find your DM →', h: 'cadre.html', pri: true }, { t: 'Report map →', h: 'kasa.html' }, { t: 'RTI Ledger →', h: 'rti-ledger.html' }]
    },
    {
      id: 'sp', lane: 'local', tag: 'IPS / Security', title: 'SP & Local Police (OC / SHO)',
      mini: 'Files FIRs, investigates crime, arrests suspects, keeps order.',
      whoUnder: 'Addl SP → DSP/SDPO → Inspector (OC/SHO) → SI → ASI → Constable.',
      notUnder: 'Must produce any arrested person before a Judicial Magistrate within 24 hours.',
      myth: 'If an OC refuses to file an FIR, escalate in writing to the SP — or straight to the Magistrate.',
      links: [{ t: 'Find officer →', h: 'cadre.html', pri: true }, { t: 'Draft RTI →', h: 'rti-letter.html' }]
    },
    {
      id: 'bdo', lane: 'local', tag: 'Block Office', title: 'BDO / SDO (Rural Execution)',
      mini: 'Executes rural roads, water, housing, and welfare inside a block.',
      whoUnder: 'Block engineers, welfare officers, panchayat secretaries, gram rozgar staff.',
      notUnder: 'Does not control urban municipal wards (that is the Municipality).',
      myth: 'Most village-level complaints die at the counter until escalated in writing to SDO/DM.',
      links: [{ t: 'Report on map →', h: 'kasa.html', pri: true }, { t: 'Offices →', h: 'offices.html' }]
    },
    {
      id: 'ulb', lane: 'local', tag: 'Urban Body', title: 'Municipality / Panchayat',
      mini: 'Handles garbage pickup, street lights, drains, town water, local roads.',
      whoUnder: 'Municipal Commissioner / Executive Officer, engineers, sanitary inspectors, ward staff.',
      notUnder: 'Does not run highways, railways, or police stations.',
      myth: 'Your Ward Councillor / Pradhan sits here — first stop for garbage and drain fixes.',
      links: [{ t: 'Ward Leaderboard →', h: 'ward.html', pri: true }, { t: 'Report map →', h: 'kasa.html' }]
    },
    {
      id: 'sc', lane: 'court', tag: 'Judiciary', title: 'Supreme Court of India',
      mini: 'Top constitutional referee in the country.',
      whoUnder: 'Sets binding law for every court, government, Minister, IAS, and IPS officer.',
      notUnder: 'Does NOT report to the PM, President, Parliament, or any party.',
      myth: 'Courts can strike down illegal government orders even if signed by a Minister.',
      links: [{ t: 'Asset-Jump Audit →', h: 'audit.html' }]
    },
    {
      id: 'hc', lane: 'court', tag: 'Judiciary', title: 'High Court (State)',
      mini: 'Can order the DM, Police, or State Govt to act (writs / PILs).',
      whoUnder: 'Supervises all District & Magistrate courts in the state.',
      notUnder: 'Does NOT report to the Chief Minister or State Assembly.',
      myth: 'A writ petition is the strongest legal check when officials ignore court-worthy duties.',
      links: [{ t: 'RTI Ledger →', h: 'rti-ledger.html' }]
    },
    {
      id: 'dcourt', lane: 'court', tag: 'Judiciary', title: 'District & Sessions Judge',
      mini: 'Head of district civil and serious criminal trials.',
      whoUnder: 'Additional District Judges and subordinate civil/criminal courts.',
      notUnder: 'Completely separate from the District Collector (DM).',
      myth: 'DM is executive (IAS); District Judge is judiciary — two different bosses.',
      links: [{ t: 'Draft RTI →', h: 'rti-letter.html' }]
    },
    {
      id: 'jm', lane: 'court', tag: 'Judiciary', title: 'Judicial Magistrate (CJM / JMFC)',
      mini: 'First court check on police: bail, remand, and ordering FIRs.',
      whoUnder: 'Magistrate court staff, trial records.',
      notUnder: 'Does NOT take orders from the SP or OC.',
      myth: 'If both OC and SP refuse your FIR, you can apply to the Magistrate under criminal procedure.',
      links: [{ t: 'Offices →', h: 'offices.html' }]
    }
  ];

  const PROBLEMS = [
    {
      id: 'all', label: 'All (Full Map)',
      title: 'Full map — 4 separate layers',
      desc: 'MPs and MLAs are lawmakers (they do not command officers). Ministers and IAS/IPS run departments. Courts are independent referees.',
      cta: { t: 'Draft RTI →', h: 'rti-letter.html' },
      path: []
    },
    {
      id: 'garbage', label: 'Garbage & Drains',
      title: 'Garbage, drains, street lights & town water',
      desc: 'Start at your Municipality / Panchayat. If ignored after filing a report, escalate to the DM (IAS) and file an RTI.',
      cta: { t: 'Report on map →', h: 'kasa.html' },
      path: ['ulb', 'dm', 'state-ias']
    },
    {
      id: 'road', label: 'Broken Road',
      title: 'Potholes & broken local or rural roads',
      desc: 'Town roads go to Municipality; village roads to BDO/SDO. Escalate stalled tenders to the DM (IAS) and State PWD Secretary.',
      cta: { t: 'Report on map →', h: 'kasa.html' },
      path: ['bdo', 'ulb', 'dm', 'state-ias']
    },
    {
      id: 'fir', label: 'Police won’t file FIR',
      title: 'Crime, threat, or police refusing to register FIR',
      desc: 'Step 1: Local OC/SHO. Step 2: Written complaint to SP (IPS). Step 3: DGP. Step 4: Judicial Magistrate can order police to file an FIR.',
      cta: { t: 'Find SP / IPS →', h: 'cadre.html' },
      path: ['sp', 'dgp', 'jm', 'hc']
    },
    {
      id: 'health', label: 'Hospital & Health',
      title: 'State hospital, doctor absence, medicine shortage',
      desc: 'Health is run by the State Health Dept (Principal Secretary + Minister) on the ground with DM oversight.',
      cta: { t: 'Draft RTI →', h: 'rti-letter.html' },
      path: ['dm', 'state-ias', 'state-min']
    },
    {
      id: 'train', label: 'Train & Highway',
      title: 'Railways, National Highways, Passport, Income Tax',
      desc: 'These belong strictly to the Centre (New Delhi) — not your Municipality or State MLA.',
      cta: { t: 'Find your MP →', h: 'mp.html' },
      path: ['central-ias', 'union-min', 'mp']
    },
    {
      id: 'bribe', label: 'Bribe / File Stuck',
      title: 'Clerk demanding a bribe or sitting on a file',
      desc: 'Do not rely on verbal promises. File a dated RTI + escalate up to DM/Secretary; courts step in if statutory duties are ignored.',
      cta: { t: 'Track RTI SLA →', h: 'rti-ledger.html' },
      path: ['bdo', 'dm', 'state-ias', 'hc']
    },
    {
      id: 'law', label: 'Bad Law / Budget',
      title: 'Changing a law or questioning public spending',
      desc: 'This is the actual job of your elected MLA (state laws), MP (national laws), and the Courts (constitutional checks).',
      cta: { t: 'Asset Audit →', h: 'audit.html' },
      path: ['mla', 'mp', 'hc', 'sc']
    }
  ];

  let activeProb = 'all';
  let activeNode = 'dm';

  function renderPills(){
    $('pt-pills').innerHTML = PROBLEMS.map(p =>
      `<button type="button" class="pt-pill${p.id === activeProb ? ' is-on' : ''}" data-prob="${esc(p.id)}">${esc(p.label)}</button>`
    ).join('');
  }

  function renderBanner(){
    const p = PROBLEMS.find(x => x.id === activeProb) || PROBLEMS[0];
    $('pt-b-title').textContent = p.title;
    $('pt-b-desc').textContent = p.desc;
    const cta = $('pt-b-cta');
    cta.textContent = p.cta.t;
    cta.href = p.cta.h;
  }

  function renderGrid(){
    const p = PROBLEMS.find(x => x.id === activeProb) || PROBLEMS[0];
    const hasFilter = p.path.length > 0;
    $('pt-grid').innerHTML = LANES.map(lane => {
      const nodes = NODES.filter(n => n.lane === lane.id);
      return `<div class="pt-lane${lane.court ? ' is-court' : ''}">
        <div class="pt-lane-h">${esc(lane.title)}</div>
        <div class="pt-lane-sub">${esc(lane.sub)}</div>
        <div class="pt-nodes">
          ${nodes.map(n => {
            const idx = p.path.indexOf(n.id);
            const lit = hasFilter && idx !== -1;
            const dim = hasFilter && idx === -1;
            const sel = n.id === activeNode;
            return `<button type="button" class="pt-node${lit ? ' is-lit' : ''}${dim ? ' is-dim' : ''}${sel ? ' is-sel' : ''}" data-node="${esc(n.id)}">
              ${lit ? `<span class="pt-step">Step ${idx + 1}</span>` : ''}
              <div class="pt-n-tag">${esc(n.tag)}</div>
              <div class="pt-n-title">${esc(n.title)}</div>
              <div class="pt-n-mini">${esc(n.mini)}</div>
            </button>`;
          }).join('')}
        </div>
      </div>`;
    }).join('');
  }

  function renderDetail(){
    const n = NODES.find(x => x.id === activeNode) || NODES[0];
    $('pt-detail').innerHTML = `
      <div class="pt-n-tag">${esc(n.tag)}</div>
      <h2>${esc(n.title)}</h2>
      <p style="margin:0;color:var(--text-md);font-size:.94rem;line-height:1.5;">${esc(n.mini)}</p>
      <div class="pt-detail-grid">
        <div class="pt-box"><b>Who actually works under them</b><p>${esc(n.whoUnder)}</p></div>
        <div class="pt-box"><b>Who does NOT report to them</b><p>${esc(n.notUnder)}</p></div>
        <div class="pt-box"><b>Biggest myth</b><p>${esc(n.myth)}</p></div>
      </div>
      <div class="pt-links">${(n.links || []).map(l => `<a href="${esc(l.h)}" class="${l.pri ? 'is-pri' : ''}">${esc(l.t)}</a>`).join('')}</div>`;
  }

  document.addEventListener('click', e => {
    const pb = e.target.closest('[data-prob]');
    if (pb){
      activeProb = pb.dataset.prob;
      const p = PROBLEMS.find(x => x.id === activeProb);
      if (p?.path?.length) activeNode = p.path[0];
      renderPills(); renderBanner(); renderGrid(); renderDetail();
      return;
    }
    const nb = e.target.closest('[data-node]');
    if (nb){
      activeNode = nb.dataset.node;
      renderGrid(); renderDetail();
    }
  });

  renderPills();
  renderBanner();
  renderGrid();
  renderDetail();
})();
