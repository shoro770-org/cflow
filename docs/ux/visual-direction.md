# cflow visual direction

Status: draft
Date: 2026-12-15
Owner: UX designer

A proposed visual language, written as plain-text design tokens so any front-end technology can implement it. No technology is chosen here. No brand names. Principles and rules: [ux-overview.md](ux-overview.md).

Contrast figures below were computed (WCAG contrast ratio) for the listed pairs; chart series colors were run through a categorical-palette validator (lightness band, chroma floor, color-vision-deficiency separation, contrast vs surface) in light and dark.

## 1. Three style directions

| | A. **Calm Paper** (recommended) | B. **Clear Ledger** | C. **Friendly Pop** |
|---|---|---|---|
| Idea | A well-kept household ledger: warm paper, deep teal, quiet confidence | A crisp, neutral business tool: cool grays, blue accent, tight grid | A cheerful companion: light pastel surfaces, saturated accents, very rounded |
| Mood | calm, trustworthy, a little editorial, human | efficient, serious, banking-like | playful, energetic |
| Surfaces | warm off-white canvas, white cards, soft shadows | cool white and light gray, hairline borders | tinted backgrounds per area |
| Accent | deep teal | cobalt blue | violet and coral |
| Corners | 8 px cards, 6 px controls | 4 px | 16 px+ |
| Density | comfortable by default, dense option | dense by default | roomy |
| Typography | humanist sans with good Hebrew, medium headings | neutral grotesque, small caps labels | rounded sans |
| Fit with a future humorous mascot | good: calm base lets a character stand out | weak: a character looks pasted on | strong, but risks looking childish for money screens |
| Fit with "professional" and "pleasure to use" | high on both | high on professional, medium on pleasure | medium on professional |
| Risk | can feel plain if illustration and spacing are skimped | feels cold for a household product | money feels like a toy; harder to keep dark mode refined |

**Recommendation: A, Calm Paper**, taking one thing from C: slightly generous corner radii and a warm illustration area (reserved for the character later), and one thing from B: crisp tabular numbers and hairline table rules. It is the direction the wireframes use.

Why: the users handle money and charity obligations in a monthly ritual that should feel unhurried and trustworthy; warmth separates the product from cold banking apps, and the neutral-warm canvas leaves room for a character and for charts to carry the color.

## 2. Design tokens (direction A)

Notation: `name = value`. Colors are sRGB hex. The names are role-based so that dark mode swaps values, not names. Do not use a color for anything outside its role.

### 2.1 Color roles, light

```
color.canvas            = #F7F4EE   app background (warm off-white)
color.surface           = #FFFFFF   cards, tables, dialogs, drawers
color.surface-sunken    = #EFEBE3   table header band, inputs on canvas, zebra off
color.surface-raised    = #FFFFFF   popovers, menus (with shadow.2)
color.border            = #DAD4C8   hairlines, card edges (decorative; not for control boundaries)
color.border-strong     = #857D6C   input and checkbox boundaries (3.7:1 on canvas)
color.text-primary      = #1F2A2E   (13.4:1 on canvas)
color.text-secondary    = #4B5A60   (6.5:1)
color.text-muted        = #5F6D73   (4.9:1 on canvas, 5.4:1 on white)  minimum for any text
color.accent            = #0F6B6E   links, primary button fill, focus ring base (5.7:1 on canvas)
color.accent-hover      = #0B5558
color.accent-subtle     = #DCEEEE   selected row, active chip background
color.on-accent         = #FFFFFF   (6.3:1 on accent)
color.positive          = #17703F   income amounts and "complete" states (5.6:1)
color.positive-subtle   = #E1F1E7
color.warning           = #7A4F00   text; background color.warning-subtle = #FFF3D6 (6.5:1)
color.danger            = #A62019   text; background color.danger-subtle = #FDECEA (6.5:1)
color.danger-fill       = #B3261E   destructive button, white text (6.5:1)
color.info              = #1F5FA8   (5.9:1)
color.info-subtle       = #E3EEF9
color.focus-ring        = #0F6B6E 2 px with 2 px offset in canvas color (never removed)
color.suggest           = #5B4BA8   reserved for future AI suggestions chip (not used in V1)
color.scrim             = rgba(20,28,30,0.45)
```

Money roles:
```
amount.income   = color.positive   always with "+" sign
amount.expense  = color.text-primary   always with "−" sign; NOT red
amount.refund   = color.positive   with "+" and the chip "{charity.refund} refund"
amount.neutral  = color.text-secondary  (zero, transfers)
```

### 2.2 Color roles, dark

Dark is its own selection, not an inversion; surfaces are blue-green charcoal, not black.

```
color.canvas            = #12181B
color.surface           = #1A2327
color.surface-sunken    = #0E1316
color.surface-raised    = #222D32
color.border            = #2E3B41
color.border-strong     = #6B787D   (3.9:1)
color.text-primary      = #E8EDEE   (15.2:1)
color.text-secondary    = #B4C0C4   (9.6:1)
color.text-muted        = #97A5AA   (6.3:1 on surface)
color.accent            = #4FC3C8   (8.5:1 on canvas)
color.accent-hover      = #7AD6DA
color.accent-subtle     = #1B3A3D
color.on-accent         = #0B1F20   (8.1:1 on accent)
color.positive          = #5CC98A   (7.8:1)    positive-subtle = #17332A
color.warning           = #F0B955               warning-subtle  = #3A2E10
color.danger            = #FF8A80   (7.0:1)    danger-subtle   = #3C1D1B
color.danger-fill       = #D94C42   white text 4.1:1 -> use only with large/bold label (>= 16 px bold)
color.info              = #7FB3F0               info-subtle     = #1B2D44
color.focus-ring        = #7AD6DA
color.suggest           = #A99BEA
color.scrim             = rgba(0,0,0,0.6)
```
Theme switch: system (default), light, dark. Charts, tables and illustrations all follow the role names.

### 2.3 Chart colors (validated)

Categorical series order is fixed, never cycled; most charts use 1 or 2 series. Pairs that must be told apart use position, fill pattern and marker shape in addition to color.

| Slot | Name | Light (on white) | Dark (on #1A2327) | Used for |
|---|---|---|---|---|
| 1 | teal | `#00909A` | `#1FA3AB` | primary series: expenses by category bars; "required" |
| 2 | amber | `#C9761A` | `#D9822A` | second series: expenses in income-vs-expenses; "donated" |
| 3 | violet | `#6A4CE2` | `#9887EF` | third series if ever needed |
| 4 | rose | `#C23B6B` | `#E0679A` | |
| 5 | blue | `#2F73C9` | `#4F95E8` | |
| 6 | olive | `#6F8A1F` | `#8FA83A` | |

Specific assignments (the stable mapping, so color follows meaning):
- Income = `color.positive` (a green), Expenses = slot 2 amber, Net line = `color.text-primary` with markers. Required = slot 1 teal, Donated = slot 2 amber, Running balance = text-primary line with circle markers.
- Single-hue ranked bars (expenses by category): slot 1 teal, all bars the same color.
- Context, "Other", gridlines: `color.border` / `color.text-muted`; never a series color.
- Beyond 6 entities a chart folds the rest into `spec.dashboard.other` (“Other”). Categories are never encoded by color alone in charts with more than 3 entries; they are labelled on the axis.

Validation results (computed): light and dark sets pass lightness band, chroma floor, normal-vision separation and contrast vs surface (>= 3:1). Color-vision-deficiency separation between adjacent slots: worst case about 15 (protan/deutan) and about 9 (tritan) on the light set, which is why pairs also carry a second cue (pattern, marker, position, label). Re-run the validation when any chart color changes.

Patterns: expenses bars in the income-vs-expenses chart use a diagonal hatch (45 degrees, 2 px line, 6 px pitch) in addition to amber; the hatch is mirrored in LTR (so it looks the same relative to the reading direction). Net line uses circle markers, running balance uses square markers.

## 3. Typography

Font stacks (any open-licensed Hebrew-capable family can be used; the stack is the contract):
```
font.family.ui      = "Heebo", "Assistant", "Noto Sans Hebrew", system-ui, "Segoe UI", sans-serif
font.family.numbers = same as ui, with tabular figures (font-variant-numeric: tabular-nums) for amounts, dates, ids
font.family.mono    = ui-monospace, "SF Mono", Consolas, monospace     (technical details only)
```
Why: a humanist sans with full Hebrew weights (400/500/700) and good Latin pairing; Latin and Hebrew glyphs share metrics, so mixed descriptions look even. Use the same family in both scripts; do not mix fonts.

Scale (px / line-height / weight), rem-based so browser zoom and text-size preferences work:
```
text.display   = 36 / 44 / 700   hero numbers (remaining to donate)
text.h1        = 28 / 36 / 700   page titles
text.h2        = 22 / 30 / 700   section titles
text.h3        = 18 / 26 / 500   card titles
text.body      = 16 / 24 / 400   default
text.body-strong = 16 / 24 / 500
text.small     = 14 / 20 / 400   table cells (dense), helper text
text.caption   = 13 / 18 / 400   minimum; captions, chips
text.number-lg = 28 / 32 / 500 tabular   tiles
```
Rules: Hebrew has no capitals, so emphasis is by weight, never by uppercase or italics (italic Hebrew is poorly readable); line-height at least 1.5 for body Hebrew; letter-spacing 0; do not use letter-spaced text. Maximum line length for prose 70 characters.

## 4. Spacing, layout, shape, elevation

```
space.0 = 0   space.1 = 4   space.2 = 8   space.3 = 12   space.4 = 16
space.5 = 20  space.6 = 24  space.8 = 32  space.10 = 40  space.12 = 48   space.16 = 64   (px)
layout.gutter = 16 (24 above 1280)       layout.content-max = 1440
layout.nav-width = 232 (collapsible to 64)   layout.drawer-width = 440   layout.dialog = 520 / 720 / 960
radius.sm = 6   radius.md = 8   radius.lg = 12   radius.pill = 999
shadow.1 = 0 1px 2px rgba(31,42,46,0.08)                         cards
shadow.2 = 0 4px 16px rgba(31,42,46,0.14)                        popovers, drawers
shadow.3 = 0 12px 40px rgba(31,42,46,0.22)                       dialogs
border.width = 1  (2 for focus and selected)
```
Density tokens: `row.comfortable = 44`, `row.dense = 32`, control height 40 (36 dense), minimum target 32.

Motion: `motion.fast = 120ms`, `motion.base = 200ms`, easing standard ease-out; used only for drawers, popovers and the toast; none when reduced motion is requested.

## 5. Components in brief

- **Buttons**: primary (accent fill), secondary (outline, accent text), tertiary (text), destructive (danger-fill, used only at level 3 of [confirmation levels](screens/global-patterns.md)); one primary per screen. Disabled buttons stay readable (contrast >= 3:1) and are paired with a visible reason.
- **Chips**: pill, 28 px, always text; filter chips with a remove "×" that has a label; status chips with icon + text (`spec.ia.approved` (“Approved”), `spec.approval.pending` (“Pending”), `import.history.status.undone` (“Undone”), `tx.edit.source_value.manual` (“Manual”), `tx.edit.source_value.migrated` (“Migrated”)).
- **Tables**: no vertical lines; hairline row separators; header on `surface-sunken`; sticky header; amounts tabular, end-aligned; selected row `accent-subtle` plus a 2 px edge bar on the start side (text and checkbox also show selection).
- **Inputs**: 40 px, `border-strong`, 8 px radius; error = danger border + icon + message below; optional marker as a text "(`spec.prd.optional` (“optional”))" suffix in muted color.
- **Cards**: surface, shadow.1, radius.lg, padding space.5; card title text.h3.
- **Dialogs**: radius.lg, shadow.3; title is the action; level 3 dialogs use a 4 px danger-colored top rule plus an icon (not only color).
- **Toast**: surface-raised, shadow.2, start-aligned icon, optional action link.
- **Progress bar** (charity): 12 px track in `surface-sunken`, fill accent; the number is always printed next to it.

## 6. Iconography

- One outlined icon set, 20 px (16 px dense), 1.75 px stroke, rounded joins, matching the text weight; icons always accompany text for statuses; icon-only buttons have a tooltip and an accessible name.
- Direction-aware icons mirror in RTL, others do not ([ux-overview §5.2](ux-overview.md)). Icon source: any open-licensed outline set; no brand logos.
- Provider logos are **not used** (avoids brand names and trademarks); providers are identified by name text with a small neutral monogram circle.
- Reserved illustration area (200 x 140, 120 x 90 compact) with a neutral line-art style (accent stroke on surface) for empty and success states; a future character replaces it.

## 7. Charts in detail

General (follows the general rules in [ux-overview §4/§5.4](ux-overview.md)):
- Thin marks, 2 px lines, bar corner radius 4 px on the data end, 2 px gap between adjacent fills; recessive grid (`border`, dashed 1 px), no chart borders, no 3D, no dual axes.
- **Axes in RTL**: time axis runs right to left; value axis on the right; tick labels `text.caption`, numbers LTR-isolated; zero baseline drawn heavier than grid. In LTR everything mirrors.
- **Labels**: direct labels on bars (value at the end), line end labels; legends only when two or more series, always with swatch + text and the same shape as the mark (hatch or marker). Text never uses series color; it uses text roles.
- **Hover and focus**: crosshair + tooltip with all values of the category at that point, same on keyboard focus; tooltip includes the date basis when relevant (`approval.dialog.byOriginal` (“By original date”)).
- **Table view**: each chart has a `spec.dashboard.table` (“Table”) toggle (FR-DASH-09 AC) with the same numbers (and the same formatting).
- **Empty / loading / error**: skeleton of axes, `spec.dashboard.no_data_for_the_period` (“No data for the period”), retry.
- **Negative stack**: below-zero values (running balance when overpaid) sit under a clearly labelled zero line with the text `charity.overpaid` (“Overpaid”).
- **Ranked bars** (expenses by category): start-side labels (right in RTL), end-side values; top 10 plus `spec.dashboard.other` (“Other”).
- Reduced motion: no entry animation.

## 8. Visual rules for money (consistency)

- Amount format: sign, exact number (D-044, D-053: at least 2 and at most 6 decimals, no trailing zeros beyond 2; transaction amounts always 2), currency symbol per locale; currency symbol at the same weight but `text-secondary`.
- Zero is shown as `0.00`, never blank, except in matrices where blank is "–".
- Positive/negative never rely on color alone; income `+`, expense `−`, refund `+` with chip.
- Large numbers (hero) use `text.display`; no abbreviations like "K" in V1; thousands separators always.
- Percentages: display-only labels (never rounded amounts); `%` after the number in an LTR isolate; the exact figures always sit beside them.

## 9. Mapping of directions B and C (so they can be tried)

To try another direction only the token values change; names, roles, spacing scale and component rules stay.
- B Clear Ledger: canvas `#F4F6F8`, surface `#FFFFFF`, border `#D5DBE1`, accent `#1D4ED8` (check contrast again), radius 4, density default dense, number font tabular grotesque, shadow minimal.
- C Friendly Pop: canvas `#FBF7FF`, accent `#6D3FD6`, secondary accent coral `#E4572E`, radius 16, tints per area.
Both need a fresh chart-palette validation and a contrast pass before use.

## Changelog
- 2026-12-17: Owner accepted the defaults for traits, side navigation, comfortable density, self-hosted font family and the first component set (D-107).
- 2026-12-17: Owner chose direction A, Calm Paper (D-106); sections 1 and 9 keep B and C as history, a fourth option D was compared in style-direction-review.md. Status stays draft until the open style questions (Q-UX-18..Q-UX-22) are answered.
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
- 2026-12-16: Aligned with owner decisions D-050..D-064 and ADR 0018/0019 (category lifecycle, exact-amount display, installments, adoption, whole-word rule, Google sign-in).
