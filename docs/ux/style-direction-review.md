# Style direction review

Status: draft
Date: 2026-12-17
Owner: UX designer

The owner picks one visual direction. This file holds the component list, one comparison table and the questions for this round. Nothing here is chosen: requirements and the remaining screens are written after the owner answers. Rules and tokens already agreed stay as they are ([ux-overview.md](ux-overview.md), [visual-direction.md](visual-direction.md)); this round only compares looks.

Waiting for owner: 6 new questions plus Q-UX-01 (reshaped). Answer in the `Answer` column of section 4 (free language; `OK` accepts the recommendation; an unmarked row is not approved). The same rows are listed in [open-questions.md](open-questions.md), which points here for the answer, so there is one place to answer. The UX session then handles each answer and deletes the row.

## 1. Components and screens to design first (8)

Trimmed from the owner's list to what the product actually needs; the same eight appear in every direction so only the look differs.

| # | Component / screen | Why it is in the first set |
|---|---|---|
| 1 | **Page layout and navigation** (shell, 8 destinations, live badge, period and date-basis control) | Every screen sits in it; the date basis must always be visible (UXD-03). |
| 2 | **Buttons and forms** (primary/secondary/tertiary/destructive, inputs, switch, validation, optional reason) | Reused everywhere; the "reason (optional)" field and the ma'aser switch are product-specific. |
| 3 | **Messages: toasts, banners, errors, empty states, confirmations with impact preview** | Trust pattern for approved data and global changes (UXD-04, FR-APR); tone must be calm, no blame. |
| 4 | **Dashboard and charts** (totals tiles, ranked category bars, income vs expenses with net, charity widget, month routine strip) | The main reading screen; FR-DASH-09 and the table equivalent. |
| 5 | **Tables** (ledger with amounts, status chips, filters, bulk bar, details drawer) | The densest screen; every field is filterable and sortable (FR-XC-01). |
| 6 | **Import flow** (choose file, preview with duplicates and problem rows, result, undo, unrecognised file) | The monthly entry point; errors and previews are where trust is won. |
| 7 | **To classify queue** (list, category picker, ma'aser flag, approve-as-I-classify, rule offer) | The most repeated work; speed matters more here than anywhere (UXD-02). |
| 8 | **Charity status** (hero figure, progress, required vs donated) | A product-specific card with its own display rules; shown inside the dashboard mockups. |

Left out of the first set on purpose: rules, categories, settings, migration and provider templates (they reuse 1-3 and 5), and the mascot (Later).

## 2. Evaluation criteria and comparison

Criteria follow [guidelines/ux.md](../guidelines/ux.md) section 3 (clarity of the money picture, speed of classifying, RTL fit, accessibility, brand tone), plus density, dark mode, mascot room (PRD Later) and build effort. Ratings are the UX designer's reading of the mockups, not a recommendation; contrast and chart-palette validation is done for the chosen direction only (the earlier validated tokens exist for A).

Mockups (open the HTML files in a browser; each page has a light/dark switch; desktop first, narrow windows show the responsive fallback): [index](style-directions/index.html) · [A](style-directions/a-calm-paper/dashboard.html) · [B](style-directions/b-clear-ledger/dashboard.html) · [C](style-directions/c-friendly-pop/dashboard.html) · [D](style-directions/d-midnight-focus/dashboard.html). Pages per direction: dashboard, ledger (table and drawer), queue, import, components (buttons, forms, messages, empty states, confirmation).

| Criterion | A. Calm Paper | B. Clear Ledger | C. Friendly Pop | D. Midnight Focus |
|---|---|---|---|---|
| Idea | Warm ledger on paper | Neutral business tool | Cheerful companion | Dark-first focus dashboard |
| Palette | Warm off-white, deep teal, amber | Cool grays, cobalt, orange | Lavender tints, violet, coral | Graphite, lime, orange |
| Navigation | Labeled side bar, start side | Top bar tabs, no icons | Floating rounded side dock, colored icon chips | Narrow icon rail with small labels |
| Shape and density | 8-12 px corners, comfortable rows (44 px) | 3-4 px corners, dense rows (32 px), hairlines | 16-24 px corners, roomy rows (52 px) | 8-14 px corners, medium rows (40 px) |
| Typography | Humanist sans, medium headings | Neutral sans, small labels | Rounded sans, bold numbers | Light-weight very large numerals |
| Clarity of the money picture | High: calm cards, one hero per card | High: totals strip and tables first; least decoration | Medium-high: tinted tiles aid scanning, more visual noise | High for headline numbers; cards recede, charts need care on dark |
| Speed of classifying | Good: roomy targets | Best for keyboard and many rows per screen | Good for mouse; fewer rows per screen | Good; focus look suits a one-item-at-a-time queue |
| RTL fit | Good: side bar and drawer mirror cleanly | Good: top tabs read naturally; no direction icons | Good; dock and pills mirror cleanly | Good; icon rail is direction-neutral |
| Accessibility headroom | High (tokens already contrast-checked) | High; dense targets need care (32 px minimum) | Medium: tints and light text need checking | Medium: lime on dark is strong, light theme needs a separate pass |
| Dark mode | Designed as an equal twin | Equal twin | Equal twin; saturated colors need tuning | Native look; light theme is the twin |
| Tone fit (calm, trusted, plain) | High | High, a little cold | Medium: money can feel like a toy | Medium-high: serious, less warm |
| Room for the later mascot | Good: calm base | Weak: a character looks pasted on | Strong, risk of looking childish | Medium: bold accent can carry one |
| Build effort and risk | Low (tokens exist) | Low | Medium (shadows, tints, many radii) | Medium (two full themes, dark default) |
| Main risk | Can feel plain | Feels cold for a household | Looks unserious for money | Dark default may tire in long sessions; follows UXD-18 only if system theme stays the default |

A and B and C match the three earlier directions in [visual-direction.md](visual-direction.md) (the earlier draft leaned towards A); D is new. The earlier lean is not repeated here: the owner chooses.

## 3. How the mockups handle language

The UI is Hebrew, right-to-left. Hebrew text in committed files is blocked by the English-only check unless the owner decides otherwise (D-087, [guidelines/english-only.md](../guidelines/english-only.md)), so the mockups use English placeholder labels inside the already mirrored right-to-left layout (right-hand navigation, charts running right to left, first table column on the right). The real UI uses the Hebrew terms from the glossary. Question Q-UX-17 asks how to handle Hebrew sample text from here on.

## 4. Questions for the owner

| ID | Question | Recommendation | Answer |
|----|----------|----------------|--------|
| Q-UX-01 | Which visual direction: A Calm Paper, B Clear Ledger, C Friendly Pop or D Midnight Focus (section 2)? | None in this round: the owner picks by looking at the mockups. A combination is allowed (see Q-UX-18). | |
| Q-UX-17 | Hebrew sample text in mockups: keep English placeholders until a direction is chosen, then show Hebrew in the chosen direction only? | Yes. After the choice, put the Hebrew copy of the chosen mockups in files covered by an owner-approved exemption (a decision-log entry plus a path rule), or attach the `hebrew-approved` label for that PR. Nothing is added to the allowlist or exempt paths without your decision. | |
| Q-UX-18 | May the chosen direction borrow up to two traits from another (for example A's look with D's dark theme, or B's density with A's colors)? | Yes: one base direction plus at most two named traits. | |
| Q-UX-19 | Navigation shape: labeled side bar (A, C), top bar (B) or icon rail (D)? Independent of the look if you want to mix. | Labeled side bar: eight destinations with a live "To classify" badge, and labels help non-technical users. | |
| Q-UX-20 | Default table density: comfortable (44 px rows) with a dense option, or dense (32 px) with a comfortable option? | Comfortable by default with a dense option (the existing token spec). | |
| Q-UX-21 | Fonts: self-host one open-licensed Hebrew-capable family (no third-party font server), or system fonts only? | Self-host one open-licensed family: even look in both scripts, no data sent to a font server. Architecture confirms the packaging. | |
| Q-UX-22 | Is the component set in section 1 (8 items) the right first set? | Yes. | |

## Changelog
- 2026-12-17: First version: component list, four style directions with mockups, comparison table, questions (UX designer; owner request to prepare the visual-direction choice).
