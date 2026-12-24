(() => {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const $ = id => document.getElementById(id);

  const PATHS = [
    {
      id: 'garbage', ico: '🗑️', label: 'Garbage or Drain',
      title: 'Garbage, drains & streetlights',
      scope: 'Local Town / Village', scopeCls: 'is-local',
      steps: [
        {
          when: 'Go here first',
          title: 'Municipality (town) or Panchayat (village)',
          why: 'They have the trucks, cleaners, and ward budget for your street. File a photo report so it is on the public map.',
          cta: 'Report on map →', href: 'kasa.html'
        },
        {
          when: 'If nothing happens',
          title: 'DM / Collector (your district boss)',
          why: 'The DM oversees all town and village offices in your district. Send a written complaint or RTI asking who is responsible.',
          cta: 'Find your DM →', href: 'cadre.html'
        },
        {
          when: 'To force an answer',
          title: 'File a written RTI',
          why: 'By law, the office has 30 days to reply in writing with who got the work order and how much money was spent.',
          cta: 'Draft RTI in 1 minute →', href: 'rti-letter.html'
        }
      ]
    },
    {
      id: 'road', ico: '🛣️', label: 'Broken Road',
      title: 'Potholes & broken roads',
      scope: 'Local → District', scopeCls: 'is-local',
      steps: [
        {
          when: 'Go here first',
          title: 'Municipality (town) or BDO (village)',
          why: 'Most small street and village roads belong here. Take a GPS photo so the exact spot is recorded.',
          cta: 'Report on map →', href: 'kasa.html'
        },
        {
          when: 'If it is a main road or ignored',
          title: 'DM / Collector & State PWD',
          why: 'Bigger connecting roads are built by the state PWD department, not your ward councillor. The DM coordinates stalled tenders.',
          cta: 'Find your DM →', href: 'cadre.html'
        },
        {
          when: 'If a new road broke early',
          title: 'Ask for the contractor’s warranty via RTI',
          why: 'New roads usually come with a repair guarantee. An RTI asks who built it and who must fix it for free.',
          cta: 'Draft RTI →', href: 'rti-letter.html'
        }
      ]
    },
    {
      id: 'fir', ico: '🚨', label: 'Police / No FIR',
      title: 'Crime, threat, or police refusing FIR',
      scope: 'State Police → Court', scopeCls: 'is-state',
      steps: [
        {
          when: 'Go here first',
          title: 'Local Police Station (OC / SHO)',
          why: 'They must register an FIR for serious crimes. Always keep a dated copy or receipt of your written complaint.',
          cta: 'View offices →', href: 'offices.html'
        },
        {
          when: 'If they refuse or ignore you',
          title: 'Superintendent of Police (SP — district police boss)',
          why: 'Send your written complaint straight to the SP by speed post or email. The SP is the boss of every local station.',
          cta: 'Find SP / IPS →', href: 'cadre.html'
        },
        {
          when: 'If police still refuse',
          title: 'Judicial Magistrate (local court)',
          why: 'Courts do NOT report to politicians or police. A judge can legally order the police station to file your FIR.',
          court: true
        }
      ]
    },
    {
      id: 'hospital', ico: '🏥', label: 'Hospital',
      title: 'Govt hospital, missing doctor or medicine',
      scope: 'State Government', scopeCls: 'is-state',
      steps: [
        {
          when: 'Go here first',
          title: 'Hospital Superintendent / CMOH',
          why: 'The Chief Medical Officer of Health (CMOH) runs all government hospitals and clinics in your district.',
          cta: 'View offices →', href: 'offices.html'
        },
        {
          when: 'If ignored',
          title: 'DM / Collector (your district boss)',
          why: 'The DM can inspect district hospitals and escalate missing doctors or empty medicine stock to the state capital.',
          cta: 'Find your DM →', href: 'cadre.html'
        },
        {
          when: 'For proof & budget',
          title: 'State Health Department (RTI)',
          why: 'Health is a state subject. File an RTI asking how many doctors are posted vs. actually present.',
          cta: 'Draft RTI →', href: 'rti-letter.html'
        }
      ]
    },
    {
      id: 'train', ico: '🚆', label: 'Train / Highway',
      title: 'Railways, national highways & passports',
      scope: 'Central Government', scopeCls: 'is-centre',
      steps: [
        {
          when: 'Who actually runs it',
          title: 'Central Ministry (New Delhi)',
          why: 'Your town office, MLA, and state police do NOT control trains, national highways, airports, or passports.',
          cta: 'All-India directory →', href: 'offices.html#all-india-directory'
        },
        {
          when: 'Who can raise it in Parliament',
          title: 'Your Lok Sabha MP',
          why: 'Your MP cannot command officers directly, but they can question the Union Minister in Parliament and push for upgrades.',
          cta: 'Find your MP →', href: 'mp.html'
        },
        {
          when: 'For official records',
          title: 'File an RTI with the Central Ministry',
          why: 'Ask directly for project status, completion dates, and spending for your station or highway stretch.',
          cta: 'Draft RTI →', href: 'rti-letter.html'
        }
      ]
    },
    {
      id: 'bribe', ico: '💰', label: 'Bribe / Stuck File',
      title: 'Asked for a bribe or file stuck for weeks',
      scope: 'Written Paper Trail', scopeCls: 'is-state',
      steps: [
        {
          when: 'Rule #1 — stop verbal chasing',
          title: 'Ask for the official fee & receipt in writing',
          why: 'Never rely on promises at the counter. Keep your application slip, date, and office name.',
          cta: 'Track RTI deadlines →', href: 'rti-ledger.html'
        },
        {
          when: 'Escalate one desk up',
          title: 'DM / Collector (or senior department officer)',
          why: 'Send a short dated complaint attaching your application slip. Clerks rarely sit on files once the DM desk sees it.',
          cta: 'Find your DM →', href: 'cadre.html'
        },
        {
          when: 'Force a written answer',
          title: 'File a Section 6(1) RTI',
          why: 'Simply ask: “Give me the daily progress of my file and the name of the officer holding it.” Files often move fast after this.',
          cta: 'Draft RTI →', href: 'rti-letter.html'
        }
      ]
    },
    {
      id: 'law', ico: '⚖️', label: 'Change a Law',
      title: 'Changing a law or questioning big spending',
      scope: 'Lawmakers & Courts', scopeCls: 'is-centre',
      steps: [
        {
          when: 'State issues (police, health, schools)',
          title: 'Your State MLA',
          why: 'This is the real job of an MLA: voting on state laws, approving the state budget, and raising issues in the Assembly.',
          cta: 'Browse all MLAs →', href: 'mla.html?state=all'
        },
        {
          when: 'National issues (tax, trains, defence)',
          title: 'Your Lok Sabha MP',
          why: 'MPs vote on national laws and budgets in Parliament. You can also check their declared assets and criminal cases.',
          cta: 'Asset & case audit →', href: 'audit.html'
        },
        {
          when: 'If a law or order breaks the Constitution',
          title: 'High Court / Supreme Court',
          why: 'Only independent courts can cancel an unfair government order or strike down an unconstitutional law.',
          court: true
        }
      ]
    }
  ];

  const GLOSSARY = [
    { role: 'Ward Councillor / Pradhan', does: 'Your elected neighbourhood representative for garbage, drains, and small local repairs.', boss: 'Works inside: Municipality / Panchayat' },
    { role: 'MLA (Member of Legislative Assembly)', does: 'Makes state laws and votes on the state budget. Recommends MLALAD funds.', boss: 'Does NOT boss around DM, BDO, or Police' },
    { role: 'MP (Member of Parliament)', does: 'Makes national laws and votes on India’s budget. Recommends MPLADS funds.', boss: 'Does NOT boss around DM, BDO, or Police' },
    { role: 'Minister (CM / PM & Cabinet)', does: 'Elected leader who heads a government department (Health, Police, Railways).', boss: 'Top political boss of that department' },
    { role: 'DM / Collector (IAS)', does: 'The district manager who actually spends money, hires contractors, and runs offices.', boss: 'Reports to: State Government (IAS Secretaries)' },
    { role: 'BDO (Block Development Officer)', does: 'Runs village roads, housing, and welfare schemes inside one rural block.', boss: 'Reports to: SDO → DM' },
    { role: 'SP & Police (IPS)', does: 'Files FIRs, investigates crimes, and keeps law and order across the district.', boss: 'Reports to: State DGP → Home Dept (NOT the MLA)' },
    { role: 'Judge / Magistrate (Courts)', does: 'Decides who broke the law and can order police or officials to act.', boss: 'Independent — NO politician is their boss' }
  ];

  let activeId = 'garbage';

  function renderPicks(){
    $('pt-picks').innerHTML = PATHS.map(p =>
      `<button type="button" class="pt-pick${p.id === activeId ? ' is-on' : ''}" data-pick="${esc(p.id)}" role="tab" aria-selected="${p.id === activeId}">
        <span class="pt-pick-ico" aria-hidden="true">${p.ico}</span>
        <span class="pt-pick-lbl">${esc(p.label)}</span>
      </button>`
    ).join('');
  }

  function renderLadder(){
    const p = PATHS.find(x => x.id === activeId) || PATHS[0];
    const cards = p.steps.map((s, i) => {
      const card = `<div class="pt-step-card${i === 0 ? ' is-first' : ''}${s.court ? ' is-court' : ''}">
        <div class="pt-step-top">
          <span class="pt-step-num">${i + 1}</span>
          <span class="pt-step-when">${esc(s.when)}</span>
        </div>
        <div class="pt-step-title">${esc(s.title)}</div>
        <p class="pt-step-why">${esc(s.why)}</p>
        ${s.href ? `<a class="pt-step-cta" href="${esc(s.href)}">${esc(s.cta)}</a>` : ''}
      </div>`;
      const arrow = i < p.steps.length - 1
        ? `<div class="pt-arrow" aria-hidden="true">↓<span>if still not fixed</span></div>`
        : '';
      return card + arrow;
    }).join('');

    $('pt-ladder').innerHTML = `
      <div class="pt-ladder-head">
        <h2>${esc(p.title)}</h2>
        <span class="pt-scope ${esc(p.scopeCls)}">${esc(p.scope)}</span>
      </div>
      <div class="pt-steps">${cards}</div>`;
  }

  function renderGlossary(){
    $('pt-gloss').innerHTML = GLOSSARY.map(g =>
      `<div class="pt-g-row">
        <b>${esc(g.role)}</b>
        <span>${esc(g.does)}</span>
        <span class="pt-g-boss">${esc(g.boss)}</span>
      </div>`
    ).join('');
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    activeId = b.dataset.pick;
    renderPicks();
    renderLadder();
  });

  renderPicks();
  renderLadder();
  renderGlossary();
})();
