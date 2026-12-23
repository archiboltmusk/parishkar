# NammaKasa-Inspired Design, Product & Architecture Rules for Parishkar

Reference audit conducted live on **Microsoft Edge** against `https://nammakasa.in/` (map, report drawer, Volunteer Communities drawer, Ward Leaderboard drawer, `/analytics/bengaluru`, `/about.html`) plus verified public policies (`/terms.html`, `/privacy.html`, `/wards`, `/ward/nagapura`, `/mp/Bangalore%20Central`).

> **Boundary rule**: Adopt NammaKasa's **clarity, visual discipline, trust rules, and UX patterns** — never copy its proprietary source code, Kannada wordmark, Bengaluru data, or fabricated figures. Keep Parishkar's own brand, code, and verified Purulia / West Bengal data.

---

## 1. Core Product & Trust Rules

1. **Zero-account, anonymous reporting**
   - Citizens must be able to report a garbage spot in seconds with no login, no sign-up wall, and no ads.
   - Use only a random local device ID for rate-limiting and `"I saw this too"` / `"+1 Me Too"` deduplication.
   - Show a quiet green trust line (`All reports are anonymous`) directly under the report photo.
2. **Live on-spot photo evidence & privacy hygiene**
   - Require live on-spot photos on mobile (camera CTA); show a desktop QR / `"Report from your phone"` pill on desktop.
   - Discourage faces, vehicle license plates, and private property interiors.
   - Disclose license clearly: perpetual display/share license for submitted civic photos; open CC-BY attribution for aggregate public data.
3. **Open-until-proven-cleared rule**
   - A report stays **open / unresolved** until a verified cleanup photo is submitted and passes review.
   - Never auto-close reports after a fixed number of days or purely from an official statement.
4. **Layered moderation (where feasible)**
   - NammaKasa reference model: SafeSearch safety filter → AI civic-issue relevance check → human review.
   - Parishkar rule: Always label automated or pending states transparently, and expose `"Not garbage?"` / `"Flag as Incorrect"` right beside the green `"Verify Cleanup"` button.
5. **Clear independence & emergency routing**
   - State clearly on policy/about pages that the platform is independent and **not** run by the municipality or any government body.
   - Always surface emergency `112` and the local civic/municipal helpline clearly.

---

## 2. Design System Rules

| Token / Pattern | Rule |
|---|---|
| **Canvas & surfaces** | Pure white (`#ffffff`) drawers, cards, and editorial pages; soft neutral tint (`#f8fafc` / `#f1f5f9`) for inset boxes, `"In short"` summaries, and avatar placeholders. No heavy drop shadows or busy gradients. |
| **Color semantics** | **Red** (`#dc2626` / `#b91c1c`): active/open counts, top-3 worst-ward ranks, critical status, overdue warning. **Green** (`#16a34a`): resolved counts, `"Verify Cleanup"` CTA, anonymous-trust badge. **Blue** (`#2563eb`): compact `"Get directions"` link, email links. **Periwinkle SVG** (`#93a4f7`): curved connector branch in the `OFFICERS` / `ELECTED` accountability tree. **Charcoal / near-black** (`#0f172a`): primary headings, `"Post on X"`, `"Report from your phone"` pill. |
| **Typography & hierarchy** | Tight, high-contrast sans-serif headings. Micro-labels in uppercase muted grey (`10–11px`, wide letter-spacing). KPI numerals bold and scannable with hairline vertical dividers (`1px solid #e5e7eb`) inside drawers and subtle rounded cards on standalone analytics pages. |
| **Left icon rail (desktop)** | Fixed `48px` vertical rail on the far left: brand mark top, Map / Communities / Ward Leaderboard / Analytics / Install in the middle, utility/language/social icons bottom. |
| **Drawer geometry** | Single-column slide-outs (`372px` for Report Detail, `~320px` for Communities) keep the map live right beside them. **Ward Leaderboard** expands into a **2-column split panel** (ranked 1–10 list left + live choropleth mini-map with `1–10` pins right). Shift `.k-map-topbar` and `.k-map-pill` right (`left: 384px` on `>= 900px`) when a drawer is open (`k-sheet-open`). |
| **Standalone editorial column** | Minimal top header (brand wordmark left + `"Open the map"` pill right). Centered `~700–780px` reading column. Place a rounded grey `"In short"` plain-language summary box at the top of legal/policy pages (`terms.html`, `privacy.html`). |
| **Restraint on media** | Report photo in a crisp rounded container (`height: 290px`, `border-radius: 16px`), single floating white `"I saw this too"` pill (red text) bottom-right. Never duplicate action buttons (`+1 Me Too`, `Share PNG`, `RTI`) inside the same report sheet. |

---

## 3. Functionality & Architecture Rules

1. **Accountability chain on every report**
   - Inside `KNOW YOUR WARD`, show a bordered org-chart card with a centered red ward pill root, curved SVG branch, and two clear columns:
     - **OFFICERS** (executive chain with monogram avatars or real portraits, email/phone links).
     - **ELECTED** (mayor / councillor / MLA / MP, clearly marked vacant if no incumbent exists).
   - Keep contractor/utility cards concise with source attribution when verified data is available.
2. **Overdue escalation loop**
   - When a report crosses the overdue threshold, show the overdue card with: days open in red, dark **`Post on X`** button, white outlined **`Escalate`** button, and civic helpline note.
   - Pair it with the white **`Write a formal complaint letter`** banner below.
3. **Standalone Analytics dashboard (`/analytics`)**
   - Open Analytics in its own full-width page/tab from the rail (never cram 8 chart sections into a `372px` drawer).
   - Structure: sticky pill jump-nav (`Overview`, `Ward map`, `Cleanup speed`, etc.) → hero with last-updated timestamp → resolution streak banner → 5-column KPI row (`Total`, `Unresolved` red, `Resolved` green, `Resolution rate`, `Median days to clean`) → `Reports over time` card with `7d | 30d | 90d | 6m | All` selector, 4 delta stats, and `Filed & resolved | Open reports` toggle → reused choropleth ward map.
   - Wrap live Supabase `Promise.all` fetches in `try / catch` and render a clean white **Retry** card on network failures.
4. **MP / MLA & Ward scorecards**
   - Give every ward, MP, and MLA a clean, shareable standalone URL displaying: open / cleared / wait KPIs, `Share` and official escalation button, constituency breakdown, wait-duration buckets, and weekly reporting chart.
5. **PWA & offline resilience**
   - Web-only PWA (no native app required). Bump `sw.js` cache version on every JS/CSS release so stale assets never mask bug fixes.

---

## 4. Slide-Out Drawers vs. Standalone Pages (Decision Matrix)

**Verdict: Hybrid architecture works clearly better than all-slide-out or all-standalone.**

| View / Flow | Use | Why |
|---|---|---|
| **Report Detail** (`?report=<id>`) | **Slide-out drawer** (`372px`) + deep-linkable URL | Citizens inspect a pin, compare nearby pins, pan/zoom the ward boundary, and jump to adjacent reports without losing map context. Deep-link URL preserves sharing. |
| **Volunteer Communities** | **Slide-out drawer** (`~320px`) | Quick directory scan (logo, area, short blurb, contact pills) with sticky `+ Register your community` CTA. Keeping the map visible reinforces local geography. |
| **Ward Leaderboard (Top 10)** | **Wide 2-column slide-out drawer** | Ranked 1–10 worst wards side-by-side with an interactive choropleth mini-map lets users spot hotspots fast before clicking `"See more data on Analytics"`. |
| **Analytics Dashboard** (`analytics.html`) | **Standalone page** (new tab / full view) | Needs 8 jump-linked sections, 5-column KPI row, wide time-series area charts, and a large choropleth map — too dense for a narrow drawer. |
| **Ward / MP / MLA Scorecards** (`ward.html`, `mp.html`, `mla.html`) | **Standalone pages** | Shareable on WhatsApp/X, indexable for search, printable for press/officials, and roomy enough for wait-duration buckets and constituency tables. |
| **Legal, Terms, Privacy** (`terms.html`, `privacy.html`) | **Standalone editorial pages** | Long-form reading benefits from a calm `~700–780px` column, `"In short"` summary box, zero map clutter, and `"Open the map"` escape hatch. |

---

## 5. Quality Checklist for Every Parishkar Edit

- [ ] No duplicate action pills (`+1 Me Too`, `Share PNG`, `RTI`) in the same report sheet.
- [ ] `renderPlaceAccountability`, `officialFor`, and `renderAccountability` all present and verified via `jsc` parse check.
- [ ] `k-sheet-open` shifts topbar/pill clear of the open drawer on desktop (`>= 900px`).
- [ ] `terms.html` and `privacy.html` retain the `.nk-inshort` plain-language callout.
- [ ] `analytics.js` handles failed fetches with a clean Retry card.
- [ ] `sw.js` cache version bumped when any JS/CSS changes.
- [ ] Zero invented data, zero proprietary NammaKasa assets, and `admin.html` / `poster.html` untouched unless requested.
- [ ] `python3 tools/check-site-health.py` passes (all **55 HTML pages**, 0 broken links).
- [ ] `python3 -m unittest discover -s tests -p 'test_*.py'` passes (all **62 unit tests**, `skipped=1`).
- [ ] Report drawer (`#k-sheet`) and ward card (`#k-ward-card`) are mutually exclusive (`body.k-sheet-open .k-ward-card { display: none !important }`).
- [ ] Async `#k-sheet` DOM enhancers (`kasa-upgrades.js`) use a re-entry lock (`dataset.kuEnhancing`), debounce `MutationObserver`, and re-check after every `await`.
- [ ] Hovering a ward shows `.k-ward-card.is-preview`; clicking pins `.k-ward-card.is-pinned` with smooth `fitBounds` focus; `Esc` unpins.
- [ ] Pressing `/` outside text inputs focuses the active map/list search box.
- [ ] `#k-sheet .k-modal-sheet.k-sheet` sets `transform: none !important;` and `height: 100dvh !important;` on desktop (`>= 900px`) so the header, photo, and `×` close button are never shifted off-screen.
- [ ] Report footer buttons (`.k-act-verify`, `.k-act-flag`) stay single-line (`white-space: nowrap`) inside a non-wrapping flex row, and `.k-sheet-body` includes bottom padding + `overscroll-behavior: contain`.
- [ ] List-view controls match the light theme: white rounded `#k-list-search` and explicit `background-repeat: no-repeat` on `#k-sort` / `.k-filter-select`.

---

## 6. Iconography, Avatars & Micro-UI Rules

1. **One outline icon system**: Use `15–20px` single-stroke (`stroke-width: 1.7–2`, `round` caps/joins) inline SVGs. Avoid raw Unicode UI symbols (`⚲`, `✓`) and emoji (`🔥`) in chrome, buttons, filters, and banners.
2. **Never attach `data-i18n` to an icon wrapper**: Always translate `aria-label`, `title`, or an inner `<span>` so `kasa-i18n.js` never overwrites child `<svg>` icons (e.g., the left-rail `Map` pin).
3. **3-tier official avatar rule (Commissioner / Officers / MLA / MP)**:
   - Verified public photo → circular crop.
   - No photo → soft blue rounded-square monogram (`#dbeafe` background, `#2563eb` bold initials).
   - Vacant / unassigned seat → soft grey circle with outline person SVG + muted status label.
4. **Filter & chip restraint**: Use a 3-line `ListFilter` SVG for the Filters control (never a map pin). Keep filter chips text-only inside popovers, and pair `All open reports | Door-to-door missed` toggles with a live count or ward search box.
5. **Color-coded action & contact icons**:
   - Phone links → green handset SVG.
   - Email links → blue envelope SVG.
   - Directions → blue paper-plane SVG.
   - `Verify Cleanup` → white check-circle SVG on `#16a34a`.
   - `Not garbage?` → neutral grey pill, text-only (no icon).
   - `Post on X` → X icon on dark charcoal; `Escalate` → diagonal `↗` on outlined white pill.
6. **Active rail indicator**: Active left-rail icons sit inside a soft red rounded square (`#fef2f2` background, `#dc2626` stroke) rather than relying on text color alone.

---

## 7. Map Interaction, Search, Filtering & Smoothness Rules

1. **Hover preview vs. pinned ward selection**
   - Hovering a ward polygon (`mousemove` on `wards-fill`) shows a compact, non-interactive bottom-left preview card (`.k-ward-card.is-preview`, `pointer-events: none`) showing only the ward number/name, councillor, and open/reported counts—without fighting an already-pinned selection.
   - Clicking a ward polygon pins the full ward card (`.k-ward-card.is-pinned`) with a bold active border (`var(--amber)`), `×` close button, action links, and a smooth `fitBounds` focus onto the ward polygon (`duration: 600`, `essential: true`).
   - Always preserve `#k-ward-card` and `.k-ward-title` selectors for automated browser tests.
2. **Strict mutual exclusion between report drawer and ward card**
   - `#k-sheet` (report detail drawer) and `#k-ward-card` (bottom-left ward card) must **never** overlap or clip behind each other.
   - Opening a report clears `hoveredWard` and `selectedWard`, hides `#k-ward-card`, and resets `wards-hover` / `wards-selected` map filters.
   - Clicking a ward polygon closes `#k-sheet` if open.
   - Backstop the JS logic with `body.k-sheet-open .k-ward-card { display: none !important; }` in `kasa.css`.
3. **Async race-safe drawer enhancement**
   - Any `MutationObserver`-triggered async enhancer on `#k-sheet` (such as `enhanceSheet()` in `kasa-upgrades.js`) must:
     - Debounce observer callbacks with a single `clearTimeout` / `setTimeout` timer.
     - Guard against re-entry with a synchronous flag (`dataset.kuEnhancing = "1"` cleared in `finally`).
     - Re-check for existing injected nodes (`.ku-sheet-bar`) immediately after every `await` and prune any accidental duplicates.
4. **Topbar search, filter pills & keyboard hygiene**
   - Keep the topbar calm: white pill search input (`Search a place, ward or official`), compact dropdown pills (`All Severity` with colored dots; `All Status` with checkmarks), and a `Filters` icon popover with text-only rounded chips grouped by waste type and problem plus a live-count bottom button.
   - Support `/` (when not focused in an input/textarea/select/contenteditable) to focus the visible search box, and `Esc` to close dropdowns, unpin a selected ward card, or dismiss the open sheet.
5. **Smooth scrolling & motion discipline**
   - Use `overscroll-behavior: contain` on drawers, popovers, and scrollable ward cards so wheel/trackpad scrolling inside a panel never drags or zooms the map underneath.
   - Use short, subtle CSS transitions (`border-color .15s ease`, `box-shadow .15s ease`) on cards and `duration: 600–900` with `essential: true` on programmatic map camera moves (`fitBounds`).
   - Do not add heavy blur/glow animations or unrequested floating buttons that duplicate native map CTAs.

---

## 8. Report Drawer Shell, Deep-Linking & List-View Rules

1. **Full-height docked drawer (zero vertical-center leak)**
   - Base modal CSS uses `transform: translateY(-50%)` on desktop. Any left-docked slide-out panel (`#k-sheet .k-modal-sheet.k-sheet`) **must** explicitly reset `transform: none !important;` and `animation: none !important;` alongside `top: 0; bottom: 0; height: 100dvh;`.
   - Keep the header bar (`status` dot + label, Share icon, `×` close button) pinned above the scrollable body, and the action footer pinned below with generous body bottom padding so metadata never clips behind buttons.
2. **Single-line balanced footer actions**
   - Keep footer CTA rows `display: flex; flex-wrap: nowrap; gap: 8px;` with `white-space: nowrap` on both buttons (neutral outlined secondary left + green primary `Verify Cleanup` right) so neither button wraps unevenly to 2 lines.
3. **Calm action bar inside `#k-sheet`**
   - Never wrap `.ku-sheet-bar` in a bulky grey box or duplicate it across async renders. Render secondary actions transparently or as clean subtle pills with inline SVGs.
4. **Deep-link auto-open & camera focus**
   - `?report=<id>` must coerce `String(id)` before looking up `state.byId` and smoothly fly the map camera (`mainMap.flyTo(...)`, `duration: 700`, `essential: true`) to the report pin once `mapReady` resolves.
5. **List-view visual parity**
   - Every view sharing the light app layout (`body[data-app-layout]`) must keep search inputs white and rounded (`#ffffff` background, `#0f172a` text, `#d1d5db` border) — never dark-mode charcoal leftovers.
   - Any `<select>` using a custom SVG arrow background image must explicitly declare `background-repeat: no-repeat !important;` with fixed `background-position` and `background-size` so the caret never tiles horizontally.
   - Replace solid black thumbnail fallbacks on photo-less reports with a calm neutral grey placeholder.

---

## 9. MP & MLA Profile Rules

1. **Hybrid standalone dossier + live-report scorecard**
   - Keep `mp.html` and `mla.html` as shareable, printable standalone pages for public records (WBLA/NeVA contacts, official portraits, affidavits, ministerial portfolios, MPLADS funds, `Draft RTI`, `Print`).
   - Where live civic reports are linked to a constituency, layer in NammaKasa's **3-tab scorecard anatomy** (Photos grid with `Xd` days-open tags, Constituency/Ward mini-map + ranked Top 5 worst wards, Insights stacked severity/wait bars + 12-week bar chart).
2. **Collapse unlinked empty metrics**
   - Never render 3 oversized empty `—` KPI boxes or a standalone `"Response rate: Not on record yet"` heading. Collapse unlinked metrics into a single calm sentence with a direct link to the live report map (`Open this area on the map →`).
3. **Consistent avatar & monogram hierarchy**
   - Verified public photo → circular crop (`object-position: 50% 22%`).
   - No photo yet (e.g., MP seat without a verified public image) → soft-red rounded square monogram (`#fee2e2` background, `#b91c1c` bold initials, `16px` radius).
4. **Navigation & picker polish**
   - Individual profile pages (`mla.html?ac=...`) must display an explicit **`← All 294 MLAs`** back link top-left.
   - Style `SEAT` / `CONSTITUENCY` / filter `<select>` controls as rounded white pills with explicit `appearance: none` and a single non-repeating SVG caret.

---

## 10. Slide-Out Drawer Routing (`#k-slideout`)

1. **One reusable left drawer host on `kasa.html`**
   - Route high-frequency, map-linked pages through `kasa-slideout.js` (`#k-slideout`) instead of full page reloads:
     - **Narrow (`390px`)**: `case.html`, `helplines.html`, `communities.html`, `demands.html`, `adopt.html`, `events.html`, `calendar.html`, `toilets.html`, `schools.html`, `waste.html`, `join.html`, `suggest-feature.html`.
     - **Wide (`720px`)**: `ward.html`, `mp.html`, `mla.html`.
   - Use a same-origin `<iframe>` inside `#k-slideout` with `Open full page ↗` and `×` close button (`Esc` closes) so CSS/JS stay isolated and every standalone HTML file continues working natively for SEO, WhatsApp shares, and printing.
2. **Keep dense & legal pages standalone**
   - Keep dashboards (`analytics.html`, `money.html`, `mlalad.html`, `municipality.html`, `works.html`, `radar.html`, `accountability.html`, `districts.html`, `data.html`, `open-data.html`), legal/docs (`terms.html`, `privacy.html`, `about.html`, `faq.html`, `rti*.html`, `grievance.html`, `escalate.html`), and internal pages (`admin.html`, `poster.html`, `og-card.html`) as standalone pages.
3. **Zero overlap with map panels**
   - Opening `#k-slideout` closes `#k-sheet` and hides `#k-ward-card` (`body.k-slideout-open .k-ward-card { display: none !important; }`). Add `data-no-slideout` to any specific link that must always trigger a full-page load.

---

## 11. Live Interactive Controls & Anti-Crowding Rules (Edge Audit)

Verified against live `nammakasa.in` in Microsoft Edge (main map, MP slide-out, Ward Leaderboard, Changelog, language toggle, and `/analytics/bengaluru`):

1. **Single-drawer mutual exclusion on desktop**
   - Allow at most one active left side panel alongside the map (`Changelog`, `Ward leaderboard`, or `#k-slideout`). Never stack two left drawers simultaneously alongside an expanded rail — that clips the top search bar, stats pill, and bottom location pill.
2. **Zero-blank-state search + keyboard shortcut**
   - Empty-focus search dropdowns must display Top 5 `Most open reports` with right-aligned red counts plus a footer hint (`Press / to search · Esc to close`). Bind global `/` (outside editable fields) to focus the search input and `Esc` to dismiss.
3. **Live-count filter CTA**
   - Multi-facet chip filter popovers (`WASTE TYPE` + `PROBLEM` / category filters) must update the primary action button dynamically with the live matching report count (`Show X reports`).
4. **Expandable accountability strip**
   - Floating map stats pills (`Active | Reports`) may include a bottom-center collapse chevron expanding into clickable circular lead/official avatars with live open counts.
5. **Default accountability sort & `Xd` age chips**
   - Report photo grids default to **`Unresolved` + `Oldest`** to surface longest-ignored issues first, with a combined `SHOW` (`All` / `Unresolved` / `Resolved`) + `SORT` (`Oldest` / `Newest`) control and bottom-left `Xd` age chips on thumbnails.
6. **Click-outside popover guard**
   - Dismiss open dropdowns/popovers on outside click without clicking through to the underlying tab or control.
7. **Compact sticky tab header + stacked aging bar**
   - Collapse profile hero cards into a compact sticky bar on map/insights sub-tabs, and pair the 12-week volume sparkline with a stacked horizontal wait-time aging bar (`<1w`, `1–4w`, `1–3m`, `3m+`).
8. **Analytics parity**
   - Include sticky breadcrumbs, jump-link anchor pills, a live freshness indicator dot, resolution streak banner, 5-column KPI row, and a `7d | 30d | 90d | 6m | All` range switcher with period-over-period deltas.
9. **View Transition language toggle**
   - When toggling English / Bengali (`বাংলা`), trigger a radial `document.startViewTransition` sweep from the clicked control when supported, respecting `prefers-reduced-motion`.
10. **Labeled static social links & popover ARIA**
    - Avoid rotating unlabeled social icons on the left rail; keep labels explicit and sync `aria-expanded` on every dropdown/popover toggle.
