// RTI letter maker (rti-letter.html). Builds the MPLADS / MLALADS-BEUP / DISHA RTI letter from what the person types.
// Nothing is stored or sent: no localStorage, no request. The letter stays English, as it is sent to the office.
// Blank fields print as a line to fill in by hand.
(function () {
  var FIELDS = ['name', 'address', 'pin', 'mobile', 'email', 'district', 'state', 'ls', 'ac', 'from', 'place', 'date'];

  function val(f, k) { return (f && f[k] ? String(f[k]) : '').trim(); }
  function blank(x) { return x || '________________'; }
  function fmtDate(iso) {
    if (!iso) return '___/___/_____';
    var p = iso.split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
  }

  // Blocks: {c: 'p' | 'h' | 'item' | 'sub', t: text}. 'item' = numbered particular, 'sub' = indented line.
  var activeHealthCtx = null;
  var activeIssueCtx = null;
  var activeDeptCtx = null;

  function blocks(input) {
    var f = {};
    FIELDS.forEach(function (k) { f[k] = val(input, k); });
    if (activeHealthCtx) {
      var auth = activeHealthCtx.authority || 'Chief Medical Officer of Health (CMOH) / State Medical Council';
      var law = activeHealthCtx.law || 'applicable Clinical Establishments / Medical Council / Drugs & Cosmetics law';
      return [
        { c: 'p', t: 'To,' },
        { c: 'p', t: 'The State Public Information Officer (SPIO / PIO)' },
        { c: 'p', t: auth },
        { c: 'p', t: 'District: ' + blank(f.district) },
        { c: 'p', t: 'State: ' + blank(f.state) },
        { c: 'p', t: 'PIN: ' + blank(f.pin) },
        { c: 'p', t: '1. Full name of the applicant: ' + blank(f.name) },
        { c: 'p', t: '2. Complete postal address: ' + blank(f.address) },
        { c: 'p', t: '3. Contact details: Mobile: ' + blank(f.mobile) + ' | Email: ' + blank(f.email) },
        { c: 'p', t: '4. Citizenship: Indian' },
        { c: 'p', t: 'Subject: Seeking information under Section 6(1) of the Right to Information Act, 2005 regarding statutory verification of healthcare establishment / practitioner credentials.' },
        { c: 'p', t: 'Reference observation date: ' + fmtDate(f.date) + ' (District: ' + blank(f.district) + ').' },
        { c: 'h', t: 'Particulars of information sought:' },
        { c: 'item', t: '1. Certified copy of the receipt / diary number and name & designation of the officer to whom the healthcare verification request dated ' + fmtDate(f.date) + ' was marked.' },
        { c: 'item', t: '2. Certified copy of any inspection report, show-cause notice, or verification note prepared pursuant to that request.' },
        { c: 'item', t: '3. Official confirmation of whether the subject establishment / practitioner holds a valid registration under ' + law + ' as on date (certified registration status or confirmation that no valid registration exists).' },
        { c: 'item', t: '4. Total number of statutory inspections and enforcement actions recorded under ' + law + ' in ' + blank(f.district) + ' during the last 12 months (aggregate counts only).' },
        { c: 'h', t: 'Application fee:' },
        { c: 'p', t: 'An application fee of ₹10 (central rate under RTI Rules, 2012) is enclosed via IPO / Court Fee Stamp / treasury challan (BPL applicants exempt under Section 7(5)).' },
        { c: 'h', t: 'Format & transfer:' },
        { c: 'p', t: 'Please provide certified hard copies by registered/speed post. If any part pertains to another public authority, kindly transfer under Section 6(3) of the RTI Act, 2005 within 5 days with intimation to me.' },
        { c: 'p', t: 'Place: ' + blank(f.place) + '    Date: ' + fmtDate(f.date) },
        { c: 'p', t: '(Signature of Applicant)' },
        { c: 'p', t: blank(f.name) }
      ];
    }
    var from = blank(f.from), ls = blank(f.ls), ac = blank(f.ac);
    return [
      { c: 'p', t: 'To,' },
      { c: 'p', t: 'The State Public Information Officer / Central Public Information Officer' },
      { c: 'p', t: activeDeptCtx ? ('Department / Office: ' + activeDeptCtx) : 'Office of the District Magistrate & District Collector' },
      { c: 'p', t: 'District: ' + blank(f.district) },
      { c: 'p', t: 'State: ' + blank(f.state) },
      { c: 'p', t: 'PIN: ' + blank(f.pin) },
      { c: 'p', t: '1. Full name of the applicant: ' + blank(f.name) },
      { c: 'p', t: '2. Complete postal address: ' + blank(f.address) },
      { c: 'p', t: '3. Contact details: Mobile: ' + blank(f.mobile) + ' | Email: ' + blank(f.email) },
      { c: 'p', t: '4. Citizenship: Indian' },
      { c: 'p', t: 'Subject: Seeking information under Section 6(1) of the Right to Information Act, 2005 regarding MPLADS, MLALADS or BEUP development funds, project completion records, and DISHA committee minutes.' },
      { c: 'p', t: 'Period to which information relates: from ' + from + ' to date.' },
      activeIssueCtx ? { c: 'p', t: 'Specific issue reference: ' + activeIssueCtx } : null,
      { c: 'h', t: 'Particulars of information sought:' },
      { c: 'h', t: 'Part A: Development fund sanctions and execution' },
      { c: 'item', t: '1. Certified copies of the comprehensive master list of all project recommendations submitted by the MP of ' + ls + ' under MPLADS, and the MLA of ' + ac + ' under MLALADS or BEUP scheme, from ' + from + ' to date.' },
      { c: 'item', t: '2. For each recommended project:' },
      { c: 'sub', t: '* Project title, sanctioned location, block or ward, and estimated cost.' },
      { c: 'sub', t: '* Administrative sanction order number, sanction date, and releasing authority.' },
      { c: 'sub', t: '* Name and designation of the designated executing agency or contractor.' },
      { c: 'sub', t: '* Financial status: total funds disbursed, total expenditure incurred, and unspent balance.' },
      { c: 'sub', t: '* Physical status: whether marked as ongoing, stalled, cancelled, or completed.' },
      { c: 'item', t: '3. For all projects classified as completed, certified copies of the physical completion certificates and asset handover records issued by the competent engineering authority.' },
      { c: 'h', t: 'Part B: DISHA meeting proceedings and accountability' },
      { c: 'item', t: '4. The exact number and dates of all District Development Coordination and Monitoring Committee DISHA meetings held under the chairmanship of the local MP from ' + from + ' to date.' },
      { c: 'item', t: '5. Certified copies of the approved minutes of all DISHA meetings conducted during this period.' },
      { c: 'item', t: '6. Certified copies of all Action Taken Reports submitted by the district administration, District Magistrate, or line departments in response to matters flagged in the aforesaid DISHA meetings.' },
      { c: 'h', t: 'Application fee:' },
      { c: 'p', t: 'An application fee of ₹10 (the central rate under the RTI Rules, 2012) is enclosed herewith via:' },
      { c: 'sub', t: '[  ] Indian Postal Order number: ____________ dated ____________' },
      { c: 'sub', t: '[  ] Court Fee Stamp affixed on the application' },
      { c: 'sub', t: '[  ] Treasury challan or cash receipt number: ____________' },
      { c: 'p', t: '(If below poverty line, strike out the fee line and attach an attested copy of your BPL ration card under Section 7(5) of the RTI Act).' },
      { c: 'h', t: 'Format of records:' },
      { c: 'p', t: 'I request that certified hard copies of the records be provided by registered or speed post to my address stated above. In case any part of the requested information pertains to another public authority, kindly transfer the application under Section 6(3) of the RTI Act, 2005 within 5 days with intimation to me.' },
      { c: 'p', t: 'Place: ' + blank(f.place) + '    Date: ' + fmtDate(f.date) },
      { c: 'p', t: '(Signature of Applicant)' },
      { c: 'p', t: blank(f.name) }
    ].filter(Boolean);
  }

  var api = { blocks: blocks, FIELDS: FIELDS };
  if (typeof globalThis !== 'undefined') globalThis.RTI_LETTER = api;

  if (typeof document === 'undefined') return;
  var form = document.getElementById('rl-form');
  var out = document.getElementById('rl-letter');
  if (!form || !out) return;

  function read() {
    var o = {};
    FIELDS.forEach(function (k) { var el = form.elements[k]; o[k] = el ? el.value : ''; });
    return o;
  }

  var letterMode = 'rti';
  var appealFieldsEl = document.getElementById('rl-appeal-fields');
  var origRefEl = document.getElementById('rl-orig-ref');
  var origDateEl = document.getElementById('rl-orig-date');
  var modeRtiBtn = document.getElementById('rl-mode-rti');
  var modeAppealBtn = document.getElementById('rl-mode-appeal');

  function appealBlocks(input) {
    var d = v(input.district);
    var st = v(input.state);
    var ls = v(input.ls);
    var ac = v(input.ac);
    var pl = v(input.place);
    var dt = input.date || '___________';
    var origRef = origRefEl && origRefEl.value.trim() ? origRefEl.value.trim() : '[diary/reference no.]';
    var origDt = origDateEl && origDateEl.value ? origDateEl.value : '[date filed]';
    var applicant = [v(input.name), v(input.address), input.pin ? 'PIN ' + input.pin : '', input.mobile ? 'Mobile: ' + input.mobile : '', input.email ? 'Email: ' + input.email : ''].filter(Boolean).join(', ');
    var where = [pl, ac ? 'AC: ' + ac : '', ls ? 'PC: ' + ls : '', d, st].filter(Boolean).join(', ');
    return [
      { c: 'h', t: 'FIRST APPEAL UNDER SECTION 19(1) OF THE RIGHT TO INFORMATION ACT, 2005' },
      { c: 'p', t: 'To,\nThe First Appellate Authority (FAA),\nOffice of the District Magistrate / Municipal Commissioner / Competent Authority,\n' + (where || '[District / State]') },
      { c: 'p', t: 'Date: ' + dt + '   |   Place: ' + (pl || d || '___________') },
      { c: 'h', t: 'Subject: First Appeal for non-receipt of reply within 30 days under s.7(1)' },
      { c: 'p', t: 'Appellant: ' + (applicant || '[Your name, address, mobile]') },
      { c: 'p', t: 'Original RTI Application Ref.: ' + origRef + ' dated ' + origDt + '.' },
      activeIssueCtx ? { c: 'p', t: 'Related Civic Issue / Context: ' + activeIssueCtx } : null,
      { c: 'p', t: 'Sir / Madam,\n1. I submitted the above RTI application under Section 6(1) of the RTI Act, 2005 on ' + origDt + ' seeking public information concerning ' + (where || 'my area') + '.' },
      { c: 'p', t: '2. More than 30 days have elapsed since submission and no complete reply has been provided by the Public Information Officer (PIO) within the statutory period under Section 7(1).' },
      { c: 'p', t: '3. Prayer: I request that the PIO be directed to furnish the complete requested information free of charge under Section 7(6), and that the delay be noted on record.' },
      { c: 'p', t: '4. No fee is payable for a First Appeal under the Central RTI Rules, 2012 (verify your state rules if filing with a state authority). Copies of the original RTI application and postal/acknowledgement receipt are attached.' },
      { c: 'p', t: 'Signature of Appellant: ______________________\nName: ' + (v(input.name) || '______________________') }
    ].filter(Boolean);
  }

  function render() {
    out.textContent = '';
    var list = letterMode === 'appeal' ? appealBlocks(read()) : blocks(read());
    list.forEach(function (b) {
      if (!b) return;
      var el = document.createElement(b.c === 'h' ? 'h3' : 'p');
      el.className = 'rl-' + b.c;
      el.textContent = b.t;
      out.appendChild(el);
    });
  }

  function setMode(next) {
    letterMode = next === 'appeal' ? 'appeal' : 'rti';
    if (appealFieldsEl) appealFieldsEl.hidden = letterMode !== 'appeal';
    if (modeRtiBtn && modeAppealBtn) {
      var isAppeal = letterMode === 'appeal';
      modeRtiBtn.setAttribute('aria-pressed', String(!isAppeal));
      modeAppealBtn.setAttribute('aria-pressed', String(isAppeal));
      modeRtiBtn.style.background = isAppeal ? 'transparent' : '';
      modeRtiBtn.style.color = isAppeal ? 'var(--pk-text,#111827)' : '';
      modeRtiBtn.style.borderColor = isAppeal ? 'var(--pk-border,#d1d5db)' : '';
      modeAppealBtn.style.background = isAppeal ? '' : 'transparent';
      modeAppealBtn.style.color = isAppeal ? '' : 'var(--pk-text,#111827)';
      modeAppealBtn.style.borderColor = isAppeal ? '' : 'var(--pk-border,#d1d5db)';
    }
    render();
  }
  if (modeRtiBtn) modeRtiBtn.addEventListener('click', function () { setMode('rti'); });
  if (modeAppealBtn) modeAppealBtn.addEventListener('click', function () { setMode('appeal'); });
  if (origRefEl) origRefEl.addEventListener('input', render);
  if (origDateEl) origDateEl.addEventListener('input', render);

  if (typeof location !== 'undefined' && location.search) {
    var qs = new URLSearchParams(location.search);
    FIELDS.forEach(function (k) {
      var v = qs.get(k);
      var el = form.elements[k];
      if (v && el && !el.value) el.value = v;
    });
    // Map Parishkar cross-page query params (kasa.html, city.html, demands.html)
    var qPc = qs.get('pc');
    if (qPc && form.elements.ls && !form.elements.ls.value) form.elements.ls.value = qPc.slice(0, 80);

    var qCity = (qs.get('city') || '').trim();
    var qWard = (qs.get('ward') || '').trim();
    var qArea = (qs.get('area') || '').trim();
    var qBlock = (qs.get('block') || '').trim();
    var qVillage = (qs.get('village') || '').trim();
    var qTopic = (qs.get('topic') || '').trim();
    var qDept = (qs.get('dept') || '').trim();
    var qOpenCount = (qs.get('open_count') || '').trim();
    var qOverdue = (qs.get('days_overdue') || '').trim();
    var qCase = (qs.get('case') || '').trim();
    var qLat = (qs.get('lat') || '').trim();
    var qLng = (qs.get('lng') || '').trim();

    if (qDept) activeDeptCtx = qDept.slice(0, 120);

    var locParts = [];
    if (qVillage) locParts.push(qVillage);
    if (qWard) locParts.push('Ward ' + qWard);
    if (qArea && qArea !== qVillage) locParts.push(qArea);
    if (qBlock) locParts.push(qBlock + ' Block');
    if (qCity) locParts.push(qCity);
    if (locParts.length && form.elements.place && !form.elements.place.value) {
      form.elements.place.value = locParts.join(', ').slice(0, 80);
    }

    var issueParts = [];
    if (qOpenCount) issueParts.push(qOpenCount + ' open report' + (qOpenCount === '1' ? '' : 's'));
    if (qTopic) issueParts.push('Category: ' + qTopic);
    if (activeDeptCtx) issueParts.push('Department: ' + activeDeptCtx);
    if (locParts.length) issueParts.push('Location: ' + locParts.join(', '));
    if (qOverdue) issueParts.push(qOverdue + ' days oldest wait');
    if (qCase) issueParts.push('Case ID: ' + qCase);
    if (qLat && qLng) issueParts.push('GPS: ' + qLat + ', ' + qLng);
    if (issueParts.length) {
      activeIssueCtx = issueParts.join(' | ');
      var ib = document.getElementById('rl-handoff-banner');
      var il = document.getElementById('rl-handoff-label');
      var it = document.getElementById('rl-handoff-text');
      if (ib && it) {
        if (il) il.textContent = 'Pre-filled Civic Context:';
        it.textContent = 'Pre-filled from your selected place/issue — ' + issueParts.join(' · ') + '. Review all fields before printing.';
        ib.hidden = false;
      }
    }
  }

  /* One-shot sessionStorage handoff from health-check.html (keeps context out of URL history) */
  try {
    var rawHandoff = sessionStorage.getItem('parishkar_rti_handoff_v1');
    if (rawHandoff) {
      sessionStorage.removeItem('parishkar_rti_handoff_v1');
      var h = JSON.parse(rawHandoff);
      if (h && typeof h === 'object') {
        if (h.source === 'health-check') activeHealthCtx = h;
        if (h.state && form.elements.state && !form.elements.state.value) form.elements.state.value = String(h.state).slice(0, 80);
        if (h.district && form.elements.district && !form.elements.district.value) form.elements.district.value = String(h.district).slice(0, 80);
        if (h.district && form.elements.place && !form.elements.place.value) form.elements.place.value = String(h.district).slice(0, 80);
        if (h.date && form.elements.date && !form.elements.date.value) form.elements.date.value = String(h.date).slice(0, 10);
        var hb = document.getElementById('rl-handoff-banner');
        var hl = document.getElementById('rl-handoff-label');
        var ht = document.getElementById('rl-handoff-text');
        if (hb && ht && h.authority) {
          if (hl) hl.textContent = 'Healthcare Verification Context:';
          ht.textContent = 'Healthcare verification RTI mode active for ' + h.authority + (h.law ? ' (' + h.law + ')' : '') + '. Review all fields before printing.';
          hb.hidden = false;
        }
      }
    }
  } catch (_) {}

  /* ── All-India State / UT RTI portal & leadership quick links ── */
  var stateSelect = document.getElementById('rl-state-select');
  var stateLinks = document.getElementById('rl-state-links');
  var statesList = document.getElementById('rl-states-list');
  var allPlaces = [];

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function findPlace(valOrSlug) {
    var needle = String(valOrSlug || '').trim().toLowerCase();
    if (!needle) return null;
    for (var i = 0; i < allPlaces.length; i++) {
      var p = allPlaces[i];
      if ((p.slug || '').toLowerCase() === needle || (p.name || '').toLowerCase() === needle) return p;
    }
    return null;
  }

  function renderStateLinks(place) {
    if (!stateLinks) return;
    var base =
      '<a class="rl-portal-chip is-primary" href="https://rtionline.gov.in/" target="_blank" rel="noopener noreferrer">RTI Online ↗</a>' +
      '<a class="rl-portal-chip" href="https://pgportal.gov.in/" target="_blank" rel="noopener noreferrer">CPGRAMS ↗</a>';
    if (place && place.slug) {
      var sQ = encodeURIComponent(place.slug);
      var nQ = encodeURIComponent(place.name);
      stateLinks.innerHTML = base +
        '<a class="rl-portal-chip" href="offices.html?state=' + sQ + '">' + escHtml(place.name) + ' Offices →</a>' +
        '<a class="rl-portal-chip" href="mp.html?state=' + sQ + '">MPs →</a>' +
        '<a class="rl-portal-chip" href="mlalad.html?state=' + sQ + '">MPLADS →</a>' +
        '<a class="rl-portal-chip" href="promises.html?state=' + nQ + '">Promises →</a>';
    } else {
      stateLinks.innerHTML = base +
        '<a class="rl-portal-chip" href="offices.html">Offices &amp; Executives →</a>' +
        '<a class="rl-portal-chip" href="mlalad.html">MPLADS Explorer →</a>';
    }
  }

  function syncUrlState(slug) {
    try {
      var u = new URL(window.location.href);
      if (slug) u.searchParams.set('state', slug);
      else u.searchParams.delete('state');
      window.history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (_) {}
  }

  if (stateSelect) {
    stateSelect.addEventListener('change', function () {
      var place = findPlace(stateSelect.value);
      if (form.elements.state) form.elements.state.value = place ? place.name : '';
      renderStateLinks(place);
      syncUrlState(place ? place.slug : '');
      render();
    });
  }

  form.addEventListener('input', function (e) {
    if (e && e.target === form.elements.state && stateSelect) {
      var match = findPlace(form.elements.state.value);
      stateSelect.value = match ? match.slug : '';
      renderStateLinks(match);
    }
    render();
  });

  if (typeof fetch === 'function') {
    fetch('places/in_executives.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        allPlaces = (data.states || []).concat(data.union_territories || []);
        if (stateSelect && allPlaces.length) {
          stateSelect.innerHTML = '<option value="">All States &amp; UTs (' + allPlaces.length + ')</option>' +
            allPlaces.map(function (p) {
              return '<option value="' + escHtml(p.slug || '') + '">' + escHtml(p.name) + '</option>';
            }).join('');
        }
        if (statesList && allPlaces.length) {
          statesList.innerHTML = allPlaces.map(function (p) {
            return '<option value="' + escHtml(p.name) + '"></option>';
          }).join('');
        }
        var currentStateVal = form.elements.state ? form.elements.state.value : '';
        var match = findPlace(currentStateVal);
        if (match) {
          if (stateSelect) stateSelect.value = match.slug;
          if (form.elements.state) form.elements.state.value = match.name;
          renderStateLinks(match);
          render();
        }
      })
      .catch(function () {});
  }

  var printBtn = document.getElementById('rl-print');
  if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

  var cpgramsBtn = document.getElementById('rl-cpgrams');
  if (cpgramsBtn) {
    cpgramsBtn.addEventListener('click', function () {
      var f = read();
      var where = [f.place, f.ac ? 'AC: ' + f.ac : '', f.ls ? 'PC: ' + f.ls : '', f.district, f.state].filter(Boolean).join(', ');
      var lines = [
        (letterMode === 'appeal' ? 'RTI First Appeal / Escalation' : 'Public Grievance'),
        'Location: ' + (where || 'Not specified'),
        activeIssueCtx ? 'Issue Details: ' + activeIssueCtx : '',
        letterMode === 'appeal' && origRefEl && origRefEl.value.trim() ? 'Original RTI Ref: ' + origRefEl.value.trim() : '',
        'Complainant: ' + ([f.name, f.mobile, f.email].filter(Boolean).join(' | ') || 'Not specified'),
        'Request: Please inspect the spot, publish the responsible department and action timeline, and confirm completion with dated photo proof.'
      ].filter(Boolean).join('\n');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lines).then(function () {
          var prev = cpgramsBtn.textContent;
          cpgramsBtn.textContent = 'Copied!';
          setTimeout(function () { cpgramsBtn.textContent = prev; }, 1600);
        }).catch(function () {});
      }
    });
  }

  function icsDate(dt) {
    return dt.getUTCFullYear() +
      String(dt.getUTCMonth() + 1).padStart(2, '0') +
      String(dt.getUTCDate()).padStart(2, '0');
  }
  function icsEsc(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  var icsBtn = document.getElementById('rl-ics');
  if (icsBtn) {
    icsBtn.addEventListener('click', function () {
      var f = read();
      var base = f.date ? new Date(f.date + 'T00:00:00Z') : new Date();
      if (isNaN(base.getTime())) base = new Date();
      var d30 = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + 30));
      var d31 = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + 31));
      var d60 = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + 60));
      var d61 = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + 61));
      var label = (f.district || f.ls || f.authority || 'RTI application').trim();
      var stamp = icsDate(new Date()) + 'T000000Z';
      var ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Parishkar//RTI Deadline Reminder//EN',
        'CALSCALE:GREGORIAN',
        'BEGIN:VEVENT',
        'UID:parishkar-rti-30-' + icsDate(base) + '@parishkar',
        'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + icsDate(d30),
        'DTEND;VALUE=DATE:' + icsDate(d31),
        'SUMMARY:' + icsEsc('RTI Reply Due (Day 30): ' + label),
        'DESCRIPTION:' + icsEsc('Section 7(1) RTI Act 2005 deadline for PIO reply on ' + label + '. If no reply arrives, prepare First Appeal under Section 19(1).'),
        'END:VEVENT',
        'BEGIN:VEVENT',
        'UID:parishkar-rti-60-' + icsDate(base) + '@parishkar',
        'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + icsDate(d60),
        'DTEND;VALUE=DATE:' + icsDate(d61),
        'SUMMARY:' + icsEsc('RTI First Appeal Window (Day 60): ' + label),
        'DESCRIPTION:' + icsEsc('Section 19(1) First Appeal deadline (30 days after the PIO reply deadline) for ' + label + '.'),
        'END:VEVENT',
        'END:VCALENDAR'
      ].join('\r\n') + '\r\n';
      var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'parishkar-rti-deadlines-' + icsDate(base) + '.ics';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
    });
  }
  render();
})();
