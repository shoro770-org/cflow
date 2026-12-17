# Style direction review

Status: draft
Date: 2026-12-17
Owner: UX designer

The owner picked direction A, Calm Paper (D-105). This file holds the component list, one comparison table and the questions for this round. The round is closed; requirements and the remaining screens are written per the choice. Rules and tokens already agreed stay as they are ([ux-overview.md](ux-overview.md), [visual-direction.md](visual-direction.md)); this round only compares looks.

Waiting for owner: 0. Round closed: direction A (D-105), Hebrew in mockups (D-104), defaults for traits, navigation, density, fonts and component set (D-106). Section 4 below is empty (answered rows are deleted; history is in `decisions/log.md`).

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

The mockups use Hebrew UI text, right-to-left (owner decision D-104: Hebrew is allowed in `style-directions/**`, which is exempt from the English-only check). Right-hand navigation, charts running right to left and the first table column on the right are all mirrored. Terms follow the glossary; copy is gender-neutral (UXD-09); merchants are invented Latin names so mixed-script text is visible. Only the mockup folder is exempt; this file stays English.

## 4. Questions for the owner

| ID | Question | Recommendation | Answer |
|----|----------|----------------|--------|

## 5. Direction A applied to the remaining screens

After the choice (D-105, D-106) the remaining screens were drawn in A, Calm Paper, in Hebrew right-to-left, from the screen specs, with invented data. All use the same tokens, side navigation, comfortable density and light/dark switch as the first five pages. Open them in a browser from `style-directions/a-calm-paper/`:

| Screen | File | Spec |
|---|---|---|
| Classification rules (ordered list, tester, shadowed and system tags) | `rules.html` | [screens/rules.md](screens/rules.md) |
| Categories (tree, reserved categories, re-parent preview, cancel with replacement) | `categories.html` | [screens/categories.md](screens/categories.md) |
| Settings (language and direction, charity percentage with impact preview, opening balances, flags, display) | `settings.html` | [screens/settings.md](screens/settings.md) |
| Charity (hero, required breakdown, chart with running balance, base explainer, period table) | `charity.html` | [screens/charity.md](screens/charity.md) |
| Cash flow (effective date default, moved-transactions column) | `cashflow.html` | [screens/cash-flow.md](screens/cash-flow.md) |
| Approval (approval column, bulk approve, protected-change confirmation) | `approval.html` | [screens/approval.md](screens/approval.md) |
| History migration (wizard step 2 and reconciliation) | `migration.html` | [screens/migration.md](screens/migration.md) |
| Import history and undo (list and undo confirmation) | `import-history.html` | [screens/import-history-undo.md](screens/import-history-undo.md) |

The side navigation of A now links to rules, categories, charity and settings. Not drawn yet: provider templates and the global patterns page (they reuse the components on `states.html`).

Note for the screen-spec owner: the example in [screens/charity.md](screens/charity.md) shows a remaining-to-donate hero of 1,300 next to a required 1,600, a donated 300 and a carried balance of 600 owed, which does not add up if the carried balance counts towards the remaining amount (1,600 + 600 - 300 = 1,900). The charity mockup uses consistent invented figures (carried 760 owed + required 1,600 - donated 300 = 2,060 remaining, equal to the running balance in the table). Please confirm that the hero includes the carried balance (FR-CHR-04, FR-CHR-10).

## Changelog
- 2026-12-17: Direction A applied to the remaining screens (section 5).
- 2026-12-17: Q-UX-18..Q-UX-22 answered (recommended defaults, D-106); round closed.
- 2026-12-17: Owner chose A Calm Paper (D-105); Q-UX-01 removed.
- 2026-12-17: Owner allowed Hebrew in the mockups (D-104): mockups switched to Hebrew, section 3 rewritten, Q-UX-17 removed.
- 2026-12-17: First version: component list, four style directions with mockups, comparison table, questions (UX designer; owner request to prepare the visual-direction choice).
