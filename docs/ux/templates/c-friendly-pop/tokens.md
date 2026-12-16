# Friendly Pop: design tokens

Status: draft
Date: 2026-12-16
Owner: UX designer

Plain-text, framework-neutral tokens for template C ("Friendly Pop"). Notation: `name = value`. Colors are sRGB hex. Names are roles, so dark mode swaps values, not names. The five mockups in this folder use exactly these values. Contrast ratios are WCAG 2 ratios, computed. Concept and rationale: [README.md](README.md). Direction A tokens for comparison: [../../visual-direction.md](../../visual-direction.md).

## 1. Color roles

### 1.1 Light

```
color.canvas           = #F7F5FF   page background (very light lavender)
color.surface          = #FFFFFF   cards, tables, dialogs, nav
color.surface-sunken   = #EFEBFF   table header band, track of bars, inactive segments
color.surface-raised   = #FFFFFF   popovers, tooltips (with shadow.2)
color.hover            = #F4F1FF   row and list hover
color.border           = #DDD8F2   decorative hairlines only
color.border-strong    = #7C7899   control boundaries (3.9:1 on canvas, 4.2:1 on white)
color.text-primary     = #1E1B3A   15.3:1 on canvas
color.text-secondary   = #4A4670   8.1:1
color.text-muted       = #5C5882   6.1:1 on canvas, 6.6:1 on white, 5.7:1 on surface-sunken   (minimum for any text)
color.accent           = #5336CC   primary fill, links, focus ring (7.0:1 on canvas; white on it 7.6:1)
color.accent-hover     = #4326B0
color.accent-press     = #3A22A0   the "pop" bottom edge of primary buttons
color.accent-subtle    = #ECE7FF   selected row, secondary button fill (accent-hover on it 8.1:1)
color.on-accent        = #FFFFFF
color.coral            = #D9622B   second accent: chart slot 2, decorative blobs (3.7:1 on white, non-text only)
color.coral-text       = #B8401C   coral as text or badge fill (5.5:1 on white, 4.7:1 on coral-subtle)
color.coral-subtle     = #FFE9DF
color.positive         = #137A4B   income, "done" (5.4:1 white, 5.0:1 canvas, 4.7:1 on positive-subtle)
color.positive-subtle  = #E3F5EB
color.warning          = #9A5300   text on warning-subtle (5.2:1)    warning-subtle = #FFF1D6
color.danger           = #B02A1F   text on danger-subtle (5.7:1)     danger-subtle  = #FDEBE8
color.danger-fill      = #B3261E   destructive button, white text 6.5:1
color.info             = #1F5FA8   text on info-subtle (5.5:1)       info-subtle    = #E3EEF9
color.scrim            = rgba(30,27,58,0.5)
```

Area tints (one per area; used only for the page-header band, its decorative circles, hero cards and the border of the active nav item; text on all of them is text-primary, 14.3:1 to 15.3:1):

```
area.overview     = #F1EDFF  (border #DCD3FF)   lavender   Overview, index
area.transactions = #E5F1FF  (border #C5DDF8)   sky        Transactions
area.queue        = #FFF4CF  (border #F5E09A)   butter     To classify
area.import       = #DFF6EC  (border #B6E6D0)   mint       Import
area.charity      = #FFEBDD  (border #FAD0B6)   peach      Charity
```
Rule: the accent is always violet. The tint says "where you are", never "what status". Status colors are never used as area tints.

### 1.2 Dark

A deep indigo night, not black. Its own selection, not an inversion.

```
color.canvas = #14122B   color.surface = #1D1A38   color.surface-sunken = #100E24   color.surface-raised = #26224A   color.hover = #241F47
color.border = #34305E   color.border-strong = #8D89B5 (5.1:1 on surface)
color.text-primary = #F1EEFF (14.7:1 on surface, 16.0:1 on canvas)   text-secondary = #C3BFE6 (9.5:1)   text-muted = #A6A2CF (6.9:1)
color.accent = #A99BFF (7.0:1 on surface)   accent-hover = #C0B6FF   accent-press = #7C6BE0   accent-subtle = #2D2760 (accent-hover on it 7.2:1)   on-accent = #14122B (7.7:1 on accent)
color.coral = #EA7B4B (5.9:1)   coral-text = #FF9F76 (7.1:1 on coral-subtle)   coral-subtle = #3E2418
color.positive = #5CD6A0 (9.2:1)   positive-subtle = #14352A
color.warning = #F2B855 (9.4:1)    warning-subtle = #3A2E10
color.danger = #FF9C92 (8.3:1)     danger-subtle = #3E1D1B     danger-fill = #C8372D (white text 5.2:1)
color.info = #8FBDF5               info-subtle = #1B2D44
color.scrim = rgba(8,6,24,0.7)
area.overview #262150 · transactions #1B2D4A · queue #3A3012 · import #133229 · charity #3E2418   (borders #3C3580 · #2F4B78 · #5E5020 · #235A47 · #66402B)
```
Theme switch: system (default), light, dark.

### 1.3 Money roles

```
amount.income  = color.positive, weight 600, always with "+"
amount.expense = color.text-primary, always with "−" (U+2212), never red
amount.refund  = color.positive with "+" and the chip "החזר"
amount.neutral = color.text-secondary (zero, internal transfers)
```
Formatting: sign, exact value, thousands separator, "₪" after the number. Two decimals only when the value has no more digits (`1,300.00`, `10.005`, `3,412.605`). The whole amount is a left-to-right isolate (`direction: ltr; unicode-bidi: isolate`) so the sign never jumps in Hebrew text.

## 2. Typography

```
font.family.ui = "Rubik", "Heebo", "Assistant", "Noto Sans Hebrew", system-ui, "Segoe UI", sans-serif
font.numbers   = same family, font-variant-numeric: tabular-nums (amounts, dates, counts)
font.mono      = ui-monospace, "SF Mono", Consolas, monospace (technical details only)
```
Why: Rubik is a rounded-corner sans with full Hebrew weights (400/500/600/700) and a Latin set of the same character, which carries the friendly voice without cartoon lettering. No font is bundled in the mockups; the stack falls back gracefully. One family for Hebrew and Latin; digits and Latin words inside Hebrew text use the same face.

```
text.hero      = 48 / 56 / 700   the one big number of a page (remaining to donate)
text.display   = 32 / 40 / 700   page titles (h1)
text.h2        = 22 / 30 / 700
text.h3        = 18 / 26 / 600   card titles
text.number-lg = 26 / 36 / 600 tabular   summary tiles
text.body      = 16 / 24 / 400
text.body-strong = 16 / 24 / 600
text.small     = 14 / 20 / 400-500   table cells, helper text
text.caption   = 13 / 18 / 400-500   minimum size; chips, axis labels
```
Rules: letter-spacing 0 everywhere. No uppercase, no italics (Hebrew). Emphasis by weight. Body line-height at least 1.5. Sizes are rem-based so browser text-size settings work.

## 3. Spacing, layout, shape

```
space = 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64      (px; gap between cards 18, page padding 32 / 14 on phones)
layout.nav = 248 (floating rounded panel, collapses to a top bar under 860)   layout.content-max = 1440
radius.control = 14 (inputs)   radius.card = 24   radius.hero = 28 (page header band, dialog, nav)   radius.pill = 999 (buttons, chips, segments)
radius.bar = 5 (chart bars)
border.width = 1 (cards) · 1.5 (inputs, chips, segments) · 2 (selected, focus-adjacent) · 3 (focus ring)
```
Density: `row.comfortable = 64` (queue cards), table rows 56 (comfortable) / 40 (dense), control height 44 (36 small), minimum target 36, 44 for primary actions. Default is **roomy**; the dense toggle exists on tables.

## 4. Shadows and borders

```
shadow.1 = 0 1px 0 rgba(83,54,204,.05), 0 6px 18px rgba(83,54,204,.09)     cards (violet-tinted, soft)
shadow.2 = 0 12px 32px rgba(83,54,204,.18)                                   hover lift, tooltips, toast
shadow.3 = 0 28px 70px rgba(30,27,58,.35)                                    dialogs
shadow.pop = 0 3px 0 accent-press                                            primary button bottom edge (tactile, signature)
```
Dark mode: shadows become black at 28-60% alpha; cards rely on the border and the lighter surface.

## 5. Motion

```
motion.fast = 120ms ease-out   (button lift, press)      motion.base = 200ms ease-out (row leaves the queue, tooltip)
```
Primary button: hover lifts 1 px, press sinks 2 px and flattens the bottom edge. Cards that are links lift 2 px on hover. The queue row collapses with a short fade and scale to 0.97. Nothing bounces, wobbles or loops. With `prefers-reduced-motion` every transition and animation is off and state changes are instant. Any future mascot animation must obey the same rule.

## 6. Iconography

One outline set, 20 px (16 px inline), 2 px stroke, rounded caps and joins, `currentColor`. Navigation icons sit in a 32 px rounded-square "bubble" (sunken surface; filled accent when active). Status always carries icon and text: check + `הושלם`/`מאושר`, open circle + `ממתין`, warning triangle + `לא מסווג`, flag + `מסומן`, calendar-arrow + `אפקטיבי`, lock + fixed value, undo + `בוטל`. Direction-aware icons (chevrons, arrows) mirror in RTL; others do not. No provider logos: a neutral rounded monogram with the provider name.

## 7. Components and states

All controls share this state model. Nothing is conveyed by color alone.

| State | Button (primary) | Button (secondary, accent-subtle) | Input / select | Row / card | Chip / segment |
|---|---|---|---|---|---|
| default | accent fill, on-accent text, shadow.pop | accent-subtle fill, accent-hover text | surface fill, 1.5 px border-strong, radius 14 | surface | sunken fill, 1.5 px border |
| hover | accent-hover fill, lifts 1 px, edge grows to 4 px | fill darkens to area border tint, lifts 1 px | border becomes accent | row: hover fill; link card: lifts 2 px + shadow.2 | segment: hover fill |
| focus | 3 px accent outline, 2 px offset (all controls; never removed) | same | same, offset 1 px | queue row: 2 px accent border + 4 px area halo | same |
| active / pressed | sinks 2 px, edge 1 px | same | n/a | n/a | selected segment: accent fill, on-accent text, bold |
| disabled | sunken fill, muted text, 1.5 px border, no edge, `not-allowed` cursor, plus a visible reason next to it | same | sunken fill, muted text | provider card: sunken, 75% opacity, text "התבנית עוד לא מוכנה" | same |
| error | n/a | n/a | 2 px danger border + icon + message under the field | inline banner with icon | err chip: danger-subtle + icon + text |
| selected | n/a | n/a | n/a | row: accent-subtle fill + 4 px accent bar at the start edge + checked box; provider card: 2 px accent border, area halo, checked radio | segment/pressed: filled accent |

Specific components:
- **Primary action**: one per screen, pill, 44 px, with the "pop" edge. The destructive confirm is the only red fill (`danger-fill`, edge #7E1A14); it appears only at confirmation level 3 and is disabled until the tick box is ticked, with the reason printed under it.
- **Cards**: surface, 1 px border, radius 24, shadow.1, padding 22. Hero cards use a diagonal wash from the area tint to the surface.
- **Page header band**: area tint, radius 28, two soft circles in the area border tint (decorative, `aria-hidden` by being CSS only), title 32 px, period and date-basis controls on the same band. The date basis is always visible.
- **Tables**: sticky header on surface-sunken, hairline row separators, no vertical lines, radius 20 container, amounts end-aligned and tabular, sortable headers are buttons with `aria-sort` and a visible sort icon, sorted column gets accent-subtle.
- **Chips**: pill, 26 px, icon + text. Variants: neutral, ok, warn, err, info, accent, coral.
- **Dialog**: radius 28, shadow.3, 8 px danger top rule plus warning icon (level 3), focus starts on the safe button ("לא, לחזור"), Esc closes, focus is trapped, the scrim is rgba.
- **Toast**: surface-raised, shadow.2, radius 18, start-aligned, with the undo action.
- **Progress bar**: 16 px pill track, accent fill, with the number printed beside it.
- **Mascot slots** (V1 empty, CSS class `slot`): a blob-shaped dashed outline (`border-radius: 48% 52% 46% 54% / 55% 45% 55% 45%`) at 200 x 140 (hero), 120 x 90 (compact), 92 x 68 (greeting). In the mockups they are visible only when the "מקומות לדמות" toggle is on. In the product they render nothing in V1.

## 8. Charts

Palette (validated with the categorical-palette validator: lightness band, chroma floor, color-vision-deficiency separation, normal-vision separation, contrast >= 3:1 against the surface):

| Slot | Role | Light (on #FFFFFF) | Dark (on #1D1A38) | Contrast |
|---|---|---|---|---|
| 1 | violet: income, required, single-hue bars | `#6A4CE2` | `#9A86F0` | 5.6:1 / 5.6:1 |
| 2 | coral: expenses, donated | `#D9622B` | `#EA7B4B` | 3.7:1 / 5.9:1 |
| 3 | teal: reserved third series | `#0E9384` | `#27A898` | 3.8:1 / 5.7:1 |
| line | net and running balance | color.text-primary | color.text-primary | 15.3 / 14.7 |

Validator results: light (3 slots) PASS on all checks, worst adjacent CVD separation dE 11.7 (protan) and 29.4 (tritan), normal vision >= 25.5; dark (3 slots) PASS, worst CVD 10.4, normal >= 24.7. A fourth slot (gold, `#C28A00` light / `#CC9A14` dark) passes in light and fails the dark lightness band, so it is not part of the set; the charts use at most two series plus the ink line. Re-run the validator if any value changes.

Chart style:
- Bars: radius 5, 3 px gap inside a month group, no outline except the 1.5 px coral outline on hatched bars. Lines 2.5 px, markers 10 px with a 2 px surface ring. Net line: circle markers; running balance: square markers. Gridlines dashed 1 px in `border`, the zero baseline 1.5 px in text-secondary.
- Second series (expenses, donated) is **hatched** (45 degrees, 2.4 px stripes, 6 px pitch, coral on surface) as well as coral, so the pair is readable without color. The hatch angle flips in LTR so it looks the same relative to the reading direction.
- **RTL**: the time axis runs right to left (oldest month at the right, newest at the left); the value axis is on the right; in LTR everything mirrors (the mockups draw both orientations and show the one that matches the page direction). Tick numbers are LTR isolates and have thousands separators, no "K".
- Direct labels: exact value on the latest month only. Everything else on hover and keyboard focus: a tooltip with all values of the month, which also states the date basis ("לפי תאריך מקורי"). Every month column is a focus stop (`tabindex=0`) with an accessible label.
- Legend: swatch (same fill or hatch) or marker shape + text, above the chart. Text never wears a series color.
- Ranked bars (expenses by parent category) are HTML, not SVG: one hue (violet), pill-shaped track, label at the start side, exact value and share at the end, whole row is a link into Transactions. Top 10 then "אחרות".
- **Table toggle**: each chart has a segmented control `גרף | טבלה`; the table has the same numbers and formatting and a caption. Charts and their table are fed by one dataset.
- Below-zero values (overpaid): the charity chart reserves a band under the zero line, labelled `חייבים ↑` above the line and `↓ שולם ביתר` below it.
- Empty, loading and error: skeleton of the axes (no spinner on numbers), "אין נתונים לתקופה", retry button. Reduced motion: no entry animation.

## 9. Mapping to the shared token names of direction A

Names, spacing scale and component rules follow [visual-direction.md](../../visual-direction.md) section 2; only values and these shape rules differ: radii 14/24/28 instead of 6/8/12, pill buttons, violet accent with a coral second accent, area tints, roomy density by default, the "pop" edge and the blob-shaped slots. `color.suggest` (reserved for future AI suggestions) = `#5B4BA8` light / `#A99BEA` dark is kept as in A.

## Changelog
- 2026-12-16: Initial draft (UX designer, template C).
