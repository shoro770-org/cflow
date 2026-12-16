# Template C: Friendly Pop

Status: draft
Date: 2026-12-16
Owner: UX designer

One of several complete visual templates for the cflow web app, built so the owner can compare them on the same five screens and the same invented data, then pick one to roll out. This template refines the original "Friendly Pop" direction in [visual-direction.md](../../visual-direction.md) (section 1, column C). No technology is chosen here and no requirement is changed.

Open [index.html](index.html), or go straight to the screens: [Overview](dashboard.html) · [Transactions](transactions.html) · [To classify](work-queue.html) · [Import](import.html) (also [with the undo dialog open](import.html#undo)) · [Charity](charity.html) (also [with the confirmation open](charity.html#confirm)). Tokens: [tokens.md](tokens.md).

## 1. The concept in plain language

**Friendly Pop is a money tool that is pleasant to open and quick to finish.** The monthly routine is a small chore the household does together; this template makes it feel like ticking off four friendly steps, not like auditing a bank.

How it looks and behaves:

- **Roomy and rounded.** Big pill buttons, 24 px cards, a floating rounded navigation panel, generous space. Numbers are large and chunky (a 48 px hero figure for "remaining to donate").
- **One accent, five moods.** The accent is always violet, so the product has one recognizable face. Each area (Overview, Transactions, To classify, Import, Charity) gets a soft pastel tint on its header band and hero cards (lavender, sky, butter, mint, peach), so people always know where they are. The tint never carries status.
- **A little tactile.** The primary button has a small "pop" edge that presses down when clicked. Link cards lift slightly on hover. That is the whole animation vocabulary; nothing bounces or loops.
- **Warm voice, plain words.** Short, impersonal Hebrew ("כמה צעדים קטנים, והחודש מסודר"), no jokes in the money flow. The jokes are reserved for the future character, in its own slots.
- **Serious where it must be.** Totals, tables and charts use calm ink-on-white typography with tabular numbers, exact values and hairline rules. The only red fill in the whole product is the level-3 confirm (undo import, change of the extra percentage), together with a warning icon, a thick top rule and a tick box.

### What changed from the original sketch

The first description said "pastel surfaces, saturated violet and coral, 16 px+ radii". Refinements, to keep the friendliness and remove the toy risk:

1. Pastel is limited to header bands and hero cards. Working surfaces (tables, forms, dialogs) are white (dark: deep indigo), so money rows are never on candy colors.
2. Coral is the second accent for charts and decorative circles only, never for status; danger is a separate deep red and always has an icon and text.
3. The font is a rounded-corner sans with real Hebrew (Rubik, with Heebo/Assistant fallbacks), not a cartoon face.
4. Dark mode is a deep indigo, not black, and is its own palette.

## 2. Who and what it fits

- **Fits**: a household that opens the app once or twice a month and wants the routine to feel light; people who are not finance-minded; a future humorous character (this style is its natural home); a charity calculation, which benefits from warmth and plain explanations.
- **Less suited to**: someone who lives in the ledger for hours and wants maximum rows per screen (use the dense toggle; still less compact than Clear Ledger); anyone who finds rounded, colorful UI unserious regardless of polish.

## 3. Strengths and weaknesses

| Strengths | Weaknesses |
|---|---|
| The monthly routine strip and the single next-step button are easy to love and hard to miss | Roomy layout shows fewer table rows per screen; long lists need more scrolling |
| Area tints give orientation without reading the title | Five tints plus violet plus coral is the busiest palette of the candidates; each new screen must hold the line |
| Large hero numbers make the one question of each page ("how much is left?") answerable at a glance | Rounded type and pill shapes can drift toward childish if illustration or microcopy is overdone |
| The most natural home for the future mascot: slots already read as part of the visual language | Needs more design effort per new component (tint, radius, pop edge) than a plain grid |
| Dark mode is a pleasant indigo and keeps the personality | Without the mascot, the style can feel slightly "decorated" next to a plain ledger |

## 4. The future mascot's personality slots

The mascot is not designed here. The slots from [ux-overview.md](../../ux-overview.md) (section on personality slots) are visible in the mockups as dashed blob outlines (toggle "מקומות לדמות" at the bottom of the navigation; on by default for demonstration). In V1 they render nothing, or the neutral V1 content listed in the last column.

| Slot | Where it lives in this style | Size | V1 content |
|---|---|---|---|
| `slot.greeting` | Overview header band, beside the title: the band's pastel circles behave like a stage | 92 x 68 | title only |
| `slot.empty.*` | Large empty states (empty queue state, no data): center of the card, above the sentence, on a tinted wash | 200 x 140 | one neutral line and the next-step button |
| `slot.loading.*` | Import parsing and long tasks: in the card where the preview will appear | 120 x 90 | skeletons and "רגע, טוען..." |
| `slot.success.*` | Queue cleared (shown in the mockup when the last row is classified), month complete, import done: above a static check badge | 170 x 120 | static check and one factual sentence |
| `slot.tip` | A rail at the bottom of the Overview, mascot on the start side, tip text beside it | 72 x 56 | hidden |
| `slot.error.*` | Error pages and failed import: in the banner or page card, with the plain message and actions below | 120 x 90 | neutral message and actions |
| `slot.assistant` | Bottom of the floating navigation panel, above the theme tools | full panel width | nothing |

Why it works here: the pastel header band and the tinted hero cards already frame a "stage", the shapes are soft, and the pop-edge buttons give the character something to sit next to. Rules to keep it professional: the character appears only in these slots and never beside a number, a table or a destructive dialog; it respects reduced motion; the factual sentence is always present, so it can be switched off without losing information.

## 5. What the mockups show

All five screens use one invented dataset (December 2026; income 16,200.00; net expenses 12,386.35; net +3,813.65; 12 unclassified rows totalling 3,420.00; charity base 8,000.00, required 1,600.00, donated 300.00, remaining 1,300.00, balance carried 600.00, balance at the end 1,900.00). Exact values are shown as exact (`10.005`, `3,412.605`); two decimals appear only when the value has no more digits. Interactions implemented with a few lines of inline script:

- **All screens**: light/dark, RTL/LTR (charts are drawn in both orientations), mascot slots on/off, hover, focus rings, skip link, chart and table toggles with the same numbers, chart tooltips on hover and keyboard focus.
- **Overview**: month-routine strip with the next-step button, four tiles, expenses by parent category, income vs expenses with net (hatched expenses, circle markers), charity widget, charity required vs donated with running balance (hatched donated, square markers, "חייבים"/"שולם ביתר" zero line), tip slot.
- **Transactions**: quick-view buttons with counts, filter chips, sortable columns (click date, amount, description, approval), original/effective date with the "אפקטיבי" marker, approval chips, bulk bar with selected rows, an unclassified row with a "לסיווג" action, an internal transfer, a refund chip, density toggle.
- **To classify**: working keyboard flow. Press `C` (or Enter), type part of a category, Enter: the row leaves, counters, nav badge and progress update, focus moves to the next row, an undo toast appears. Also `↑ ↓`, `F` (flag), `S` (skip), the "approve while classifying" toggle, optional reason field (collapsed), and the success state after the last row.
- **Import**: three-step stepper, provider cards (disabled ones with the reason), auto-detect suggestion, preview counts (212 / 38 / 2), preview table, import-history table (sortable headers, an undone row with its reason), and the level-3 undo dialog (open `import.html#undo`): per-row lists of manually changed (3) and approved (5) rows, optional reason, tick box that enables the red confirm, focus trap and Esc.
- **Charity**: hero, equation (ma'aser + extra, "donated is not split"), cards, per-period table with a "total / breakdown" switch, running balance, and the extra-percentage change: type a new percentage and a per-period before/after table recalculates exactly (open `charity.html#confirm` for the level-3 confirmation with tick box and red button).

Not designed here: the category/matrix table of the Overview, the transaction details drawer, rules, approval, cash flow, settings, migration. Their rollout would reuse the same tokens and components.

## 6. Accessibility notes

Contrast ratios were computed (WCAG 2). Text pairs all meet 4.5:1; non-text boundaries meet 3:1.

| Pair (light) | Ratio | | Pair (dark) | Ratio |
|---|---|---|---|---|
| text-primary on canvas | 15.3:1 | | text-primary on surface | 14.7:1 |
| text-secondary on canvas | 8.1:1 | | text-secondary on surface | 9.5:1 |
| text-muted on canvas / white | 6.1:1 / 6.6:1 | | text-muted on surface | 6.9:1 |
| text-muted on surface-sunken | 5.7:1 | | | |
| on-accent (white) on accent | 7.6:1 | | on-accent on accent | 7.7:1 |
| accent on canvas | 7.0:1 | | accent on surface | 7.0:1 |
| accent-hover on accent-subtle | 8.1:1 | | accent-hover on accent-subtle | 7.2:1 |
| positive on white / canvas / positive-subtle | 5.4 / 5.0 / 4.7 | | positive on surface | 9.2:1 |
| warning on warning-subtle | 5.2:1 | | warning on surface | 9.4:1 |
| danger on danger-subtle | 5.7:1 | | danger on surface | 8.3:1 |
| white on danger-fill (red confirm) | 6.5:1 | | white on danger-fill | 5.2:1 |
| coral-text on white / coral-subtle | 5.5 / 4.7 | | coral-text on coral-subtle | 7.1:1 |
| info on info-subtle | 5.5:1 | | | |
| text-primary on the five area tints | 14.3 to 15.3 | | text-primary on dark tint #262150 | 13.0:1 |
| border-strong (control edges) on canvas / white | 3.9 / 4.2 | | border-strong on surface | 5.1:1 |
| chart violet / coral / teal on white | 5.6 / 3.7 / 3.8 | | chart violet / coral / teal on surface | 5.6 / 5.9 / 5.7 |

- **Color is never the only signal**: statuses use icon + text; income/expense use `+`/`−`; the second chart series is hatched and the line has circle or square markers; the selected row has a bar and a checked box; the date basis, sort order and focus are shown by shape, not hue alone. The coral series (3.7:1 on white) is a non-text mark that also carries hatching and direct labels.
- **Focus**: a 3 px accent outline with offset on every control, never removed. Tables, charts (each month column) and the queue are fully keyboard operable; the queue's fast path is documented in the hint line and the strip.
- **Targets**: 44 px for primary controls, 36 px minimum.
- **Reduced motion**: all transitions and the row-collapse animation are disabled.
- **Forced colors**: buttons, chips and cards get real borders.
- **RTL**: logical properties everywhere, amounts are LTR isolates, chart axes mirror, direction-aware icons flip.
- **Known gaps** (mockup level, to be solved in the real build): no live-region announcement for the date-basis change; tooltips are not dismissable with Esc; the hatch pattern is not exposed to screen readers (the table view is the accessible equivalent).

## 7. Notes on requirements and open points for the owner

No requirement was changed. Friction and choices worth a look:

1. **Reason field in the queue.** The To classify spec says assigning from the queue never opens a reason field (D-039). The task asked to see an optional reason field, so the mockup offers it **collapsed** ("הוספת סיבה או הערה (רשות)") and never opens it by itself. If the owner prefers the strict spec, delete the link.
2. **"Approve while classifying"** is a spec Proposal (UXD-02); it is shown as a header toggle, on by default, as in the spec.
3. **Changing the extra percentage** touches approved past periods. The mockup shows all six periods, marks five as "approved, stays approved" and requires the tick box and the red button. It also shows the effect on the final running balance. Whether the change should apply to past periods at all is a product question already covered by the spec; the design simply makes the consequence visible.
4. **Quick views** (counts on the buttons of the Transactions list) are as in the spec; with five of them the bar is wide at 1,100 px and below; the segmented control wraps.
5. **Five tints.** The tint is a presentation choice that the spec does not require. If the owner finds it too playful, a single tint (lavender everywhere) is a one-line change and keeps everything else.
6. **Font.** No font is bundled; the mockups fall back through the stack. Choosing and licensing a font is a build decision.
7. **Where a requirement hurts the design**: the always-visible date-basis control plus the period selector plus filters make the header of every data page tall and busy. The band absorbs it, but a denser template will handle it better.

## Files

| File | Content |
|---|---|
| [index.html](index.html) | Links to the five mockups |
| [dashboard.html](dashboard.html), [transactions.html](transactions.html), [work-queue.html](work-queue.html), [import.html](import.html), [charity.html](charity.html) | Self-contained static mockups (inline CSS, SVG and a few lines of script; no external dependencies; fake data only) |
| [tokens.md](tokens.md) | Design tokens |

## Changelog
- 2026-12-16: Initial draft (UX designer, template C).
