(function () {
  const $ = (id) => document.getElementById(id);
  const SUPABASE_URL = (window.KASA_CONFIG && window.KASA_CONFIG.SUPABASE_URL) || "https://cnmikcyvyamplbldiivp.supabase.co";
  const SUPABASE_ANON = (window.KASA_CONFIG && window.KASA_CONFIG.SUPABASE_ANON_KEY) || "";
  const LOCAL_KEY = "parishkar_rti_vault_drafts";
  let lang = localStorage.getItem("jago_lang") || "en";
  let remoteRows = [];

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function fmtInr(v) {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return "";
    if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
    if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
    return `₹${n.toLocaleString("en-IN")}`;
  }

  function getDrafts() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); }
    catch (_) { return []; }
  }

  function esc(str) {
    return String(str || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function render() {
    const q = ($("vaultSearch").value || "").trim().toLowerCase();
    const cat = $("vaultCategory").value;
    const list = $("vaultList");

    const all = [
      ...remoteRows.map((r) => ({ ...r, _local: false })),
      ...getDrafts().map((r) => ({ ...r, _local: true }))
    ].filter((r) => {
      const okCat = cat === "all" || r.category === cat;
      const okQ = !q || `${r.title} ${r.block_or_ac} ${r.office_replied} ${r.summary}`.toLowerCase().includes(q);
      return okCat && okQ;
    });

    if (!all.length) {
      list.innerHTML = `<div class="vault-empty" style="grid-column:1/-1">
        <strong>No approved RTI replies published yet.</strong>
        Be the first citizen in Purulia to file a <a href="mlalad.html">BEUP / MLALAD RTI</a> and upload the signed reply below — once 1 reply is verified, everyone in the district can read it forever.
      </div>`;
      return;
    }

    list.innerHTML = all.map((r) => `
      <article class="vault-card">
        <span class="tag">${esc(r.category)} · ${esc(r.block_or_ac)}${r._local ? " · LOCAL DRAFT" : ""}</span>
        <h3>${esc(r.title)}</h3>
        <div class="mla-meta">
          <span>Office: ${esc(r.office_replied)}</span>
          <span>Reply Date: ${esc(r.reply_date || "—")}</span>
          ${r.amount_sanctioned_inr ? `<span>Sanctioned: ${fmtInr(r.amount_sanctioned_inr)}</span>` : ""}
          ${r.amount_spent_inr ? `<span>Spent: ${fmtInr(r.amount_spent_inr)}</span>` : ""}
        </div>
        <p>${esc(r.summary)}</p>
        <div class="mla-actions">
          <a class="btn btn-primary btn-sm" href="${esc(r.proof_url)}" target="_blank" rel="noopener noreferrer">View Signed Proof ↗</a>
        </div>
      </article>
    `).join("");
  }

  async function loadApproved() {
    if (!SUPABASE_ANON) {
      render();
      return;
    }
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rti_replies?status=eq.approved&order=reply_date.desc`, {
        headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${SUPABASE_ANON}` }
      });
      if (res.ok) remoteRows = await res.json();
    } catch (_) {}
    render();
  }

  $("vaultForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const row = {
      category: $("fCat").value,
      block_or_ac: $("fBlock").value.trim(),
      title: $("fTitle").value.trim(),
      office_replied: $("fOffice").value.trim(),
      reply_date: $("fDate").value,
      amount_sanctioned_inr: $("fSanctioned").value ? Number($("fSanctioned").value) : null,
      amount_spent_inr: $("fSpent").value ? Number($("fSpent").value) : null,
      summary: $("fSummary").value.trim(),
      proof_url: $("fUrl").value.trim(),
      status: "pending"
    };

    const status = $("formStatus");
    if (SUPABASE_ANON) {
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/kasa_submit_rti_reply`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: SUPABASE_ANON,
            Authorization: `Bearer ${SUPABASE_ANON}`
          },
          body: JSON.stringify({
            p_category: row.category,
            p_block_or_ac: row.block_or_ac,
            p_title: row.title,
            p_office_replied: row.office_replied,
            p_reply_date: row.reply_date || null,
            p_amount_sanctioned_inr: row.amount_sanctioned_inr,
            p_amount_spent_inr: row.amount_spent_inr,
            p_summary: row.summary,
            p_proof_url: row.proof_url
          })
        });
        if (res.ok) {
          status.textContent = "Submitted to moderation queue! It will appear publicly once verified.";
          $("vaultForm").reset();
          toast("Submitted for review!");
          return;
        }
      } catch (_) {}
    }

    // Fallback: save locally so user sees draft immediately even before migration runs
    const drafts = getDrafts();
    drafts.unshift(row);
    localStorage.setItem(LOCAL_KEY, JSON.stringify(drafts));
    status.textContent = "Saved as a local preview draft (backend migration not active yet). Apply supabase/migrations/20261222180600_rti_replies.sql to enable live public submissions.";
    $("vaultForm").reset();
    toast("Saved local draft!");
    render();
  });

  $("vaultSearch").addEventListener("input", render);
  $("vaultCategory").addEventListener("change", render);
  $("langToggle").addEventListener("click", () => {
    lang = lang === "en" ? "bn" : "en";
    localStorage.setItem("jago_lang", lang);
    $("langLabel").textContent = lang === "en" ? "বাংলা" : "English";
    toast(lang === "en" ? "Switched to English" : "বাংলা মোড চালু (মূল ফর্ম ইংরেজিতে)");
  });

  $("fDate").value = new Date().toISOString().slice(0, 10);
  loadApproved();
})();
