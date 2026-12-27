(function () {
  'use strict';

  const MAX_RENDER = 200;
  let allSchools = [];
  let selectedBlock = '';
  let lastFiltered = [];

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderFlags(flags) {
    if (!flags || !flags.length) return '—';
    return flags.map((f) => {
      if (f === 'bad_udise') return '<span class="sa-pill red">Non-11-digit UDISE</span>';
      if (f === 'dup_name') return '<span class="sa-pill">Same name + village</span>';
      return `<span class="sa-pill">${esc(f)}</span>`;
    }).join('');
  }

  function renderSchools() {
    const q = (document.getElementById('saSearch').value || '').trim().toLowerCase();
    const fl = document.getElementById('saFlagFilter').value;

    lastFiltered = allSchools.filter((s) => {
      if (selectedBlock && s.b !== selectedBlock) return false;
      const flags = s.f || [];
      if (fl === 'any' && !flags.length) return false;
      if ((fl === 'bad_udise' || fl === 'dup_name') && !flags.includes(fl)) return false;
      if (q) {
        const hay = `${s.n} ${s.u} ${s.b} ${s.gp} ${s.v}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const shown = lastFiltered.slice(0, MAX_RENDER);
    const meta = document.getElementById('saMeta');
    meta.textContent = lastFiltered.length > MAX_RENDER
      ? `Showing first ${MAX_RENDER} of ${lastFiltered.length.toLocaleString('en-IN')} matching schools. Use search or block chips to narrow.`
      : `Showing ${lastFiltered.length.toLocaleString('en-IN')} matching school(s).`;

    document.getElementById('saTbody').innerHTML = shown.map((s) => `<tr>
      <td><strong>${esc(s.n)}</strong></td>
      <td><code>${esc(s.u)}</code></td>
      <td>${esc(s.b)}</td>
      <td>${esc(s.gp)}</td>
      <td>${esc(s.v)}</td>
      <td>${renderFlags(s.f)}</td>
    </tr>`).join('');
  }

  function exportCsv() {
    const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const head = ['School Name', 'UDISE Code', 'Block', 'Panchayat', 'Village', 'Flags'];
    const lines = lastFiltered.map((s) => [s.n, s.u, s.b, s.gp, s.v, (s.f || []).join('; ')].map(csvEsc).join(','));
    const blob = new Blob([[head.map(csvEsc).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `purulia-schools-audit-${selectedBlock ? selectedBlock.toLowerCase() : 'all'}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function init() {
    const chk = document.getElementById('saChecklist');
    const chkStatus = document.getElementById('saChkStatus');
    chk.addEventListener('change', () => {
      const boxes = chk.querySelectorAll('input[type="checkbox"]');
      const done = Array.from(boxes).filter((b) => b.checked).length;
      chkStatus.textContent = `${done} of ${boxes.length} field checks ticked.`;
    });

    const copyBtn = document.getElementById('saCopyReportBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const labels = Array.from(chk.querySelectorAll('label'));
        const lines = labels.map((l) => {
          const box = l.querySelector('input');
          return `[${box && box.checked ? 'x' : ' '}] ${l.textContent.trim()}`;
        });
        const school = (document.getElementById('saVisitSchool').value || '').trim() || 'Unspecified school';
        const notes = (document.getElementById('saVisitNotes').value || '').trim();
        const report = [
          `Purulia School Visit Checklist (${new Date().toISOString().slice(0, 10)})`,
          `School / UDISE: ${school}`,
          ...lines,
          notes ? `Notes: ${notes}` : '',
        ].filter(Boolean).join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(report).then(() => {
            chkStatus.textContent = 'Copied field checklist report to clipboard (local only).';
          }).catch(() => { chkStatus.textContent = 'Could not copy automatically — please use Print / Save PDF.'; });
        } else {
          chkStatus.textContent = 'Clipboard unavailable — please use Print / Save PDF.';
        }
      });
    }
    const printBtn = document.getElementById('saPrintBtn');
    if (printBtn) printBtn.addEventListener('click', () => window.print());

    const [sRes, bRes] = await Promise.all([
      fetch('places/purulia_schools.json'),
      fetch('schools-benchmarks.json'),
    ]);
    const doc = await sRes.json();
    const bm = await bRes.json();

    allSchools = doc.schools || [];
    const t = doc.totals || {};
    document.getElementById('saTotal').textContent = (t.schools || 0).toLocaleString('en-IN');
    document.getElementById('saBlocks').textContent = t.blocks != null ? t.blocks : '—';
    document.getElementById('saBadUdise').textContent = t.bad_udise_count != null ? t.bad_udise_count : '—';
    document.getElementById('saDupRows').textContent = t.dup_name_rows != null ? t.dup_name_rows : '—';
    document.getElementById('saDupGroups').textContent = t.dup_name_groups != null ? t.dup_name_groups : '—';

    const chipWrap = document.getElementById('saBlockChips');
    const mkChip = (label, val) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sa-bchip' + (val === '' ? ' is-active' : '');
      btn.textContent = label;
      btn.addEventListener('click', () => {
        selectedBlock = val;
        chipWrap.querySelectorAll('.sa-bchip').forEach((c) => c.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderSchools();
      });
      return btn;
    };
    chipWrap.appendChild(mkChip(`All (${t.schools || 0})`, ''));
    (doc.blocks || []).forEach((b) => chipWrap.appendChild(mkChip(`${b.name} (${b.schools})`, b.name)));

    const statsByBlock = {};
    allSchools.forEach((s) => {
      const k = s.b || 'Unknown';
      if (!statsByBlock[k]) statsByBlock[k] = { block: k, total: 0, bad: 0, dup: 0, clean: 0 };
      const st = statsByBlock[k];
      st.total += 1;
      const flags = s.f || [];
      if (flags.includes('bad_udise')) st.bad += 1;
      if (flags.includes('dup_name')) st.dup += 1;
      if (!flags.length) st.clean += 1;
    });
    const sumRows = Object.values(statsByBlock).sort((a, b) => (b.bad + b.dup) - (a.bad + a.dup) || b.total - a.total);
    const sumTbody = document.getElementById('saBlockSummaryTbody');
    if (sumTbody) {
      sumTbody.innerHTML = sumRows.map((st) => {
        const pct = st.total ? ((st.clean / st.total) * 100).toFixed(1) : '0.0';
        const badCell = st.bad ? `<span class="sa-pill red">${st.bad}</span>` : '0';
        const dupCell = st.dup ? `<span class="sa-pill">${st.dup}</span>` : '0';
        return `<tr data-sablock="${esc(st.block)}" style="cursor:pointer;">
          <td><strong>${esc(st.block)}</strong></td>
          <td>${st.total.toLocaleString('en-IN')}</td>
          <td>${badCell}</td>
          <td>${dupCell}</td>
          <td>${pct}%</td>
        </tr>`;
      }).join('');
      sumTbody.querySelectorAll('[data-sablock]').forEach((tr) => {
        tr.addEventListener('click', () => {
          const blk = tr.getAttribute('data-sablock') || '';
          selectedBlock = blk;
          chipWrap.querySelectorAll('.sa-bchip').forEach((c) => {
            c.classList.toggle('is-active', c.textContent.startsWith(blk + ' ('));
          });
          renderSchools();
          document.getElementById('saSearch').scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
    }

    document.getElementById('saBmMeta').textContent = `${(bm.source && bm.source.title) || 'UDISE+ 2025-26'} — ${(bm.source && bm.source.note) || ''}`;
    document.getElementById('saBmTbody').innerHTML = (bm.indicators || []).map((ind) => {
      const unit = ind.unit && ind.unit !== '%' ? ` ${ind.unit}` : (ind.unit || '');
      const rank = ind.west_bengal_rank ? `${ind.west_bengal_rank} / ${ind.of || 36}` : '—';
      return `<tr>
        <td><strong>${esc(ind.label)}</strong></td>
        <td>${esc(ind.west_bengal)}${esc(unit)}</td>
        <td>${esc(ind.india)}${esc(unit)}</td>
        <td>${esc(rank)}</td>
      </tr>`;
    }).join('');

    document.getElementById('saSearch').addEventListener('input', renderSchools);
    document.getElementById('saFlagFilter').addEventListener('change', renderSchools);
    document.getElementById('saExportBtn').addEventListener('click', exportCsv);

    // Social Audit Packet wiring
    const pktSel = document.getElementById('saPacketBlock');
    const pktStats = document.getElementById('saPacketStats');
    const pktMeeting = document.getElementById('saPacketMeeting');
    const pktPrint = document.getElementById('saPacketPrint');
    if (pktSel && pktStats) {
      const blocks = [...new Set((schools || []).map((s) => s.block).filter(Boolean))].sort();
      pktSel.innerHTML = '<option value="">All Purulia Blocks (' + (schools || []).length + ' schools)</option>' +
        blocks.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join('');
      const updatePacket = () => {
        const b = pktSel.value;
        const rows = b ? schools.filter((s) => s.block === b) : schools;
        const badU = rows.filter((s) => s.flags && s.flags.includes('bad_udise')).length;
        const dup = rows.filter((s) => s.flags && s.flags.includes('dup_name')).length;
        const clean = rows.length - rows.filter((s) => s.flags && s.flags.length).length;
        const pct = rows.length ? Math.round((clean / rows.length) * 100) : 0;
        const mtg = pktMeeting && pktMeeting.value.trim() ? ` · Meeting: ${esc(pktMeeting.value.trim())}` : '';
        pktStats.innerHTML = `<strong>${esc(b || 'All Purulia Blocks')}</strong>${mtg} — <strong>${rows.length}</strong> schools, <strong>${badU}</strong> non-11-digit UDISE, <strong>${dup}</strong> duplicate name+village rows (<strong>${pct}%</strong> clean).`;
      };
      pktSel.addEventListener('change', updatePacket);
      if (pktMeeting) pktMeeting.addEventListener('input', updatePacket);
      if (pktPrint) {
        pktPrint.addEventListener('click', () => {
          updatePacket();
          window.print();
        });
      }
      const qBlk = new URLSearchParams(location.search).get('block');
      if (qBlk && blocks.includes(qBlk)) {
        selectedBlock = qBlk;
        pktSel.value = qBlk;
        if (chipWrap) {
          chipWrap.querySelectorAll('.sa-bchip').forEach((c) => {
            c.classList.toggle('is-active', c.textContent.startsWith(qBlk + ' ('));
          });
        }
      }
      updatePacket();
    }

    renderSchools();
  }

  init().catch((err) => {
    const meta = document.getElementById('saMeta');
    if (meta) meta.textContent = `Could not load school audit data: ${err.message}`;
  });
})();
