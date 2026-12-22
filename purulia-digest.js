(function () {
  const $ = (id) => document.getElementById(id);
  let lang = localStorage.getItem("jago_lang") || "en";
  let stats = {
    checked: "2026-09-30",
    mpName: "Purulia MP",
    allocCr: 14.70,
    spentCr: 1.17,
    unspentCr: 13.53,
    spentPct: 8.0,
    worksDone: 15,
    worksRec: 107
  };

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function buildCaption() {
    const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const meetup = $("meetupNote").value.trim();
    if (lang === "bn") {
      return [
        `📊 *সাপ্তাহিক পুরুলিয়া ব্রিফিং (${today})*`,
        ``,
        `• *MPLADS খরচ (${stats.mpName}):* মাত্র *${stats.spentPct.toFixed(1)}%* (₹${stats.spentCr.toFixed(2)} কোটি / ₹${stats.allocCr.toFixed(2)} কোটি)`,
        `• *অব্যয়িত তহবিল:* ₹${stats.unspentCr.toFixed(2)} কোটি (${stats.worksDone}/${stats.worksRec}টি কাজ সম্পন্ন)`,
        `• *সর্বোচ্চ নথিভুক্ত AQI:* 715 (মারাত্মক সীমা 401)`,
        `• *পৌর বর্জ্য প্রক্রিয়াকরণ:* 0 টন (NGT তথ্য)`,
        `• *${meetup}*`,
        ``,
        `তথ্য, দাবিনামা ও RTI: https://archiboltmusk.github.io/parishkar/jago.html`
      ].join("\n");
    }
    return [
      `📊 *Weekly Purulia Briefing (${today})*`,
      ``,
      `• *MPLADS Spent (${stats.mpName}):* Only *${stats.spentPct.toFixed(1)}%* (₹${stats.spentCr.toFixed(2)} Cr of ₹${stats.allocCr.toFixed(2)} Cr)`,
      `• *Unspent Balance:* ₹${stats.unspentCr.toFixed(2)} Cr (${stats.worksDone}/${stats.worksRec} works done)`,
      `• *Peak Recorded AQI:* 715 (Severe mark is 401)`,
      `• *Municipal Waste Processed:* 0 T/day (NGT data)`,
      `• *${meetup}*`,
      ``,
      `Live data, demands & RTI: https://archiboltmusk.github.io/parishkar/jago.html`
    ].join("\n");
  }

  function drawCard() {
    const c = $("digestCanvas");
    const ctx = c.getContext("2d");
    const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

    ctx.fillStyle = "#0a0805";
    ctx.fillRect(0, 0, 1080, 1080);

    // Top bar
    ctx.fillStyle = "#f0a13a";
    ctx.fillRect(0, 0, 1080, 16);

    ctx.fillStyle = "#f0a13a";
    ctx.font = "700 26px 'JetBrains Mono', monospace";
    ctx.fillText(`JAGO PURULIA · WEEKLY BRIEFING · ${today.toUpperCase()}`, 68, 92);

    ctx.fillStyle = "#f5f0e6";
    ctx.font = "800 58px 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
    ctx.fillText(lang === "en" ? "Purulia Numbers" : "পুরুলিয়ার আসল", 68, 178);
    ctx.fillStyle = "#f0a13a";
    ctx.fillText(lang === "en" ? "That Matter This Week" : "সাপ্তাহিক হিসাব", 68, 246);

    const cards = [
      { n: `${stats.spentPct.toFixed(1)}%`, l: lang === "en" ? `MPLADS Spent (${stats.mpName})` : "MPLADS খরচ", s: `₹${stats.spentCr.toFixed(2)} / ₹${stats.allocCr.toFixed(2)} Cr`, col: "#e5484d" },
      { n: `₹${stats.unspentCr.toFixed(2)} Cr`, l: lang === "en" ? "MPLADS Unspent Balance" : "অব্যয়িত MPLADS", s: `${stats.worksDone} of ${stats.worksRec} works completed`, col: "#f0a13a" },
      { n: "715", l: lang === "en" ? "Peak Recorded AQI" : "সর্বোচ্চ AQI", s: lang === "en" ? "Severe threshold is 401" : "মারাত্মক সীমা ৪০১", col: "#e5484d" },
      { n: "0 T/day", l: lang === "en" ? "Waste Processed (NGT)" : "বর্জ্য প্রক্রিয়াকরণ", s: lang === "en" ? "Purulia (20T) & Raghunathpur (11T)" : "পুরুলিয়া ২০T · রঘুনাথপুর ১১T", col: "#e5484d" }
    ];

    cards.forEach((cd, i) => {
      const colIdx = i % 2;
      const rowIdx = Math.floor(i / 2);
      const x = 68 + colIdx * 484;
      const y = 304 + rowIdx * 236;
      ctx.fillStyle = "#16120d";
      ctx.fillRect(x, y, 456, 206);
      ctx.strokeStyle = "rgba(245,240,230,0.16)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 456, 206);

      ctx.fillStyle = cd.col;
      ctx.font = "800 54px 'JetBrains Mono', monospace";
      ctx.fillText(cd.n, x + 28, y + 86);

      ctx.fillStyle = "#f5f0e6";
      ctx.font = "700 23px 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
      ctx.fillText(cd.l, x + 28, y + 134);

      ctx.fillStyle = "#988f80";
      ctx.font = "500 19px 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
      ctx.fillText(cd.s, x + 28, y + 170);
    });

    // Meetup strip
    ctx.fillStyle = "rgba(48, 164, 108, 0.16)";
    ctx.fillRect(68, 796, 944, 128);
    ctx.fillStyle = "#30a46c";
    ctx.font = "700 22px 'JetBrains Mono', monospace";
    ctx.fillText(lang === "en" ? "THIS SUNDAY · BUILD THE CULTURE" : "এই রবিবার · নতুন সংস্কৃতি গড়ুন", 98, 842);
    ctx.fillStyle = "#f5f0e6";
    ctx.font = "600 26px 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
    ctx.fillText($("meetupNote").value.trim().slice(0, 56), 98, 888);

    // Footer
    ctx.fillStyle = "#988f80";
    ctx.font = "600 24px 'JetBrains Mono', monospace";
    ctx.fillText("archiboltmusk.github.io/parishkar/jago.html  |  demands.html", 68, 1014);

    $("captionPre").textContent = buildCaption();
  }

  async function init() {
    $("langLabel").textContent = lang === "en" ? "বাংলা" : "English";
    try {
      const [mplads, leaders] = await Promise.all([
        fetch("places/wb_mplads.json").then((r) => r.json()),
        fetch("places/wb_leaders.json").then((r) => r.json())
      ]);
      const p = mplads.pc["35"];
      const mp = leaders.pc["35"];
      if (p) {
        stats.checked = mplads.checked || stats.checked;
        stats.mpName = (mp && mp.person) || stats.mpName;
        stats.allocCr = Number(p.allocated || 0) / 1e7;
        stats.spentCr = Number(p.spent || 0) / 1e7;
        stats.unspentCr = Math.max(0, stats.allocCr - stats.spentCr);
        stats.spentPct = stats.allocCr > 0 ? (stats.spentCr / stats.allocCr) * 100 : 0;
        stats.worksDone = p.worksCompleted || 0;
        stats.worksRec = p.worksRecommended || 0;
      }
    } catch (_) {}
    drawCard();
  }

  $("langToggle").addEventListener("click", () => {
    lang = lang === "en" ? "bn" : "en";
    localStorage.setItem("jago_lang", lang);
    $("langLabel").textContent = lang === "en" ? "বাংলা" : "English";
    drawCard();
  });
  $("meetupNote").addEventListener("input", drawCard);
  $("dlPngBtn").addEventListener("click", () => {
    const a = document.createElement("a");
    a.download = `purulia-weekly-digest-${new Date().toISOString().slice(0, 10)}.png`;
    a.href = $("digestCanvas").toDataURL("image/png");
    a.click();
    toast("PNG card downloaded!");
  });
  $("copyCaptionBtn").addEventListener("click", () => {
    const txt = buildCaption();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast("WhatsApp caption copied!"));
    }
  });

  init();
})();
