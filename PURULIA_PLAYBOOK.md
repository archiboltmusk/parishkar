# Parishkar — 30-Day Execution & Sustainability Playbook

Per `README.md`, **Parishkar** is an all-India live-photo + GPS civic platform with Purulia as the first test bed. This playbook locks focus on real-world movement before adding more pages.

## 1. 30-Day Feature Freeze
- **Zero new `.html` pages** until Purulia proves the core loop end-to-end.
- Keep the primary action everywhere on mobile focused on **Report Live (`kasa.html?report=new`) → Routed to Office → Re-photographed as Fixed**.
- Keep secondary audits, school hygiene, and reform trackers tucked inside the slideout **More ▾** menu.

## 2. Offline Distribution (First 50 Reports)
1. **Push live first:** Run `git pull --rebase origin main && git push origin main` so GitHub Pages and Vercel serve the latest build.
2. **Physical QR wedge:** Print QR codes pointing straight to `kasa.html?report=new` (using the existing `poster.html` tool) and place them at 10 high-footfall Purulia spots (tea shops, auto/toto stands, PHC entrances, ward offices).
3. **WhatsApp seeding:** Share the 3-line block/district summary from map popups into 5 active local Purulia groups and invite residents to submit one real live photo of a broken road, drain, or streetlight.
4. **First real RTI:** Print and speed-post the pre-built **₹3,77,801 × 45 solar lights** RTI (₹10 IPO/court-fee stamp) to District Planning Section (MPLADS), Purulia.

## 3. Outcomes Only (No Vanity Metrics)
Record every verified step using `scripts/log_outcome.py`:
```bash
python3 scripts/log_outcome.py rti_filed --ref "<SPEEDPOST-NO>" --note "MPLADS solar lights cluster"
python3 scripts/log_outcome.py reply_uploaded --proof "<PDF-PATH-OR-URL>"
python3 scripts/log_outcome.py verified_fixed --proof "<REPORT-ID>"
```

## 4. Sustainability Path ("Free Is Not a Business")
Keep citizen reporting **100% free**, and test one sustainable track once Purulia hits 50 verified reports:
- **Local volunteer ward chapters** keeping Supabase/hosting costs near zero on free tiers.
- **Civic-data grants / CSR funding** backed by verifiable before/after resolution metrics and RTI reply counts.
- **Institutional dashboards / SLA exports** for NGOs, researchers, and local newsrooms needing clean district-level accountability data.

## 5. Pre-Scale Gate (Before Expanding Beyond Purulia)
- [ ] All local commits pushed and verified on mobile 4G (both light and dark modes).
- [ ] 50+ live GPS reports submitted in Purulia.
- [ ] 5+ verified before/after resolved photos.
- [ ] 1+ real RTI receipt & scanned reply logged in `places/outcomes.json`.
