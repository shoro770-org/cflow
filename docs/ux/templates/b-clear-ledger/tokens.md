# Clear Ledger: design tokens

Status: draft
Date: 2026-12-16
Owner: UX designer

Framework-neutral design tokens for template B, "Clear Ledger" ([README.md](README.md)). Notation: `name = value`. Role-based names: dark mode swaps values, never names. No technology is chosen; the mockups in this folder implement the same values as CSS custom properties only because they are static HTML. Principles and rules shared by all templates: [ux-overview.md](../../ux-overview.md). Original (lighter) sketch of this direction: [visual-direction.md](../../visual-direction.md) section 1 and 9; this document supersedes that sketch for template B only.

All contrast ratios below are WCAG 2.x ratios computed from the sRGB hex values (relative luminance formula). Where a pair is not listed it is not used for text.

## 1. Color roles

### 1.1 Light

```
color.canvas           = #F2F5F9   app background (cool, very light gray-blue)
color.surface          = #FFFFFF   cards, tables, dialogs
color.surface-sunken   = #E8ECF2   table header band, card header band, progress track
color.surface-raised   = #FFFFFF   dialogs, drawers, popovers (with shadow.2 / shadow.3)
color.surface-hover    = #F5F8FD   row and control hover
color.border           = #D2D9E3   hairlines (decorative only; 1.4:1, never a control boundary)
color.border-strong    = #7A8698   control boundaries: inputs, checkboxes, segmented buttons (3.7:1 on surface, 3.4:1 on canvas)
color.rule             = #C3CBD8   ledger rules: header underline, double rules above totals
color.text-primary     = #0E1A2B
color.text-secondary   = #3B485B
color.text-muted       = #566377   minimum for any text
color.accent           = #1D4ED8   cobalt: primary button fill, links, selected, focus ring
color.accent-hover     = #173FB0
color.accent-subtle    = #E4EBFD   selected row, active quick view, current step
color.on-accent        = #FFFFFF
color.positive         = #0B7A4B   income amounts, "approved", "done"
color.positive-subtle  = #E0F3EA
color.warning          = #7A4600   text on warning-subtle #FFF1D6
color.danger           = #B3261E   danger text and icons
color.danger-subtle    = #FDE9E7
color.danger-fill      = #C0261B   destructive button fill (white text)
color.info             = #1B5FA6
color.info-subtle      = #E4EFFA
color.focus-ring       = #1D4ED8   2 px, 2 px offset, never removed
color.scrim            = rgba(14,26,43,0.50)
color.ink              = #0E1A2B   navigation rail and bulk-selection bar (the one dark surface in light mode)
color.ink-text         = #C5CFDF   text on ink
color.ink-text-muted   = #9AA8BE
color.ink-hover        = #18263B   hover on ink
color.ink-active       = #1B2C47   current item on ink (white text)
```

Computed contrast, light:

| Pair | Ratio |
|---|---|
| text-primary on canvas / surface / sunken | 16.0 / 17.5 / 14.7 |
| text-secondary on canvas / surface / sunken | 8.5 / 9.3 / 7.8 |
| text-muted on canvas / surface / sunken | 5.6 / 6.1 / 5.1 |
| text-muted on surface-hover | 5.7 |
| text-secondary on accent-subtle | 7.8 |
| accent on surface / canvas / accent-subtle | 6.7 / 6.1 / 5.6 |
| on-accent on accent / accent-hover | 6.7 / 8.8 |
| positive on surface / positive-subtle | 5.4 / 4.7 |
| warning on warning-subtle / on surface | 7.0 / 7.8 |
| danger on surface / danger-subtle | 6.5 / 5.6 |
| white on danger-fill | 5.9 |
| info on surface / info-subtle | 6.5 / 5.6 |
| border-strong on surface / canvas | 3.7 / 3.4 |
| focus ring on surface | 6.7 |
| white on ink-active / ink-text on ink / ink-text-muted on ink | 14.0 / 11.1 / 7.3 |
| ink-text-muted on ink-active | 5.8 |

### 1.2 Dark

A selection, not an inversion. Surfaces are blue-black with a slight cool tint; the ink rail goes deeper than the canvas so it still reads as a rail.

```
color.canvas           = #0A101A
color.surface          = #111A27
color.surface-sunken   = #0B121C
color.surface-raised   = #182233
color.surface-hover    = #152033
color.border           = #233047
color.border-strong    = #6A788E   (3.9:1 on surface, 4.3:1 on canvas)
color.rule             = #2F3E57
color.text-primary     = #E7EDF6
color.text-secondary   = #B0BCCF
color.text-muted       = #8F9DB3
color.accent           = #7FA6FF
color.accent-hover     = #A5C0FF
color.accent-subtle    = #17284D
color.on-accent        = #0A1633
color.positive         = #4FD08A      positive-subtle = #123325
color.warning          = #F2B84B      warning-subtle  = #352A0E
color.danger           = #FF8F85      danger-subtle   = #3A1B19
color.danger-fill      = #D13C30      white label 4.8:1
color.info             = #7DB6F2      info-subtle     = #14283F
color.focus-ring       = #A5C0FF
color.scrim            = rgba(0,0,0,0.62)
color.ink              = #070C14   ink-text = #C5CFDF   ink-text-muted = #8C9AB0
color.ink-hover        = #101A2A   ink-active = #16233B
```

Computed contrast, dark:

| Pair | Ratio |
|---|---|
| text-primary on canvas / surface / raised | 16.2 / 14.9 / 13.6 |
| text-secondary on canvas / surface / raised | 9.9 / 9.1 / 8.3 |
| text-muted on canvas / surface / raised | 6.9 / 6.4 / 5.8 |
| text-muted on surface-hover | 5.9 |
| text-primary on accent-subtle | 12.3 |
| accent on surface / canvas / accent-subtle | 7.3 / 8.0 / 6.1 |
| on-accent on accent | 7.5 |
| positive on surface / positive-subtle | 8.9 / 7.0 |
| warning on warning-subtle | 7.9 |
| danger on surface / danger-subtle | 7.9 / 7.1 |
| white on danger-fill | 4.8 |
| info on surface / info-subtle | 8.2 / 7.0 |
| border-strong on surface / canvas | 3.9 / 4.3 |
| focus ring on surface | 9.7 |
| ink-text on ink | 12.5 |

Theme: follows the system by default, with an explicit light / dark override remembered per user.

### 1.3 Money roles

```
amount.income    = color.positive      always with "+"
amount.expense   = color.text-primary  always with "−" (U+2212), NOT red; expense is normal, not an alarm
amount.refund    = color.positive      "+" and the text chip "החזר"
amount.neutral   = color.text-muted    internal transfers and zero
currency symbol  = color.text-muted    same size, weight 400
```

Never color alone for sign or status: sign characters, chips with icon + text, and labels ("עודף", "גירעון", "חייבים", "שולם ביתר") always carry the meaning.

## 2. Typography

```
font.family.ui       = "Heebo", "Assistant", "Noto Sans Hebrew", "Segoe UI", system-ui, sans-serif
font.family.numbers  = same family, tabular figures (font-feature-settings "tnum"), for every amount, date and count
font.family.mono     = ui-monospace, "SF Mono", Consolas, monospace      keyboard keys and technical ids only
```

One family for Hebrew and Latin (shared metrics, so mixed descriptions look even). No web font is required by the mockups: they use the stack above, so the look on a machine without Heebo falls back gracefully. Any open-licensed Hebrew-capable neutral grotesque may replace Heebo without changing the scale.

Scale (px / line-height / weight). rem-based in a real build so browser zoom and text-size settings work.

```
text.hero        = 54 / 58 / 700   the single "remaining to donate" number on the dashboard; 60/64 on the charity page
text.number-lg   = 28 / 36 / 700   summary tiles
text.h1          = 26 / 34 / 700   page titles
text.h2          = 20 / 28 / 700   dialog titles
text.card-title  = 14.5 / 20 / 700 card header bands
text.body        = 15 / 22 / 400   default
text.body-strong = 15 / 22 / 600
text.table       = 14 / 20 / 400   dense tables
text.table-head  = 13 / 18 / 600
text.caption     = 13 / 18 / 400   chips, helper text; absolute minimum 12.5 (chart axis labels only)
```

Rules: Hebrew has no capitals, so emphasis is by weight and by a hairline rule, never uppercase, italics or letter-spacing (Latin uppercase labels are not used either, so both scripts behave the same). Numbers and dates are LTR-isolated inside RTL text (`unicode-bidi: isolate`). Amount format: sign, number with thousands separators, symbol after the number ("1,300.00 ₪"). Amounts are exact: two decimals when the value has no more digits, otherwise all digits (for example `10.005`); totals are exact sums, never rounded for display; no "K" abbreviations; percentages one decimal at most.

## 3. Spacing, layout, shape

```
space.1 = 4   space.2 = 8   space.3 = 12   space.4 = 16   space.5 = 20   space.6 = 24   space.8 = 32   space.10 = 40   space.12 = 48
layout.nav-width = 224 (ink rail)     layout.page-padding = 28 (16 on narrow)     layout.content-max = 1480
layout.card-gap = 16                  layout.drawer-width = 440    layout.dialog = 760 (undo import), 520 (small)
radius.sm = 3   (chips, kbd)          radius.md = 4   (buttons, inputs, selected)     radius.lg = 6   (cards, dialogs)     radius.round = 50% (avatars, slots only)
border.width = 1   (2 for focus ring and selected edge bar, 3 for the "current" bar and ledger double rule)
```

Corner radii are deliberately small and mostly rectangular: chips are rectangles with 3 px radius (stamp-like), never pills.

Ledger motifs (the template's signature, use sparingly and only for money structure):
- **Double rule**: `3px double color.rule` under the page header and above every totals row (table `tfoot`, footer bar, summary figure). It means "this is a total".
- **Inline-start edge bar**: 3 px bar on the logical start edge of a row marks state: accent = selected, warning = unclassified.
- **Margin note** (future character): a note with a 4 px start rule sitting in the page margin, see README.

## 4. Elevation

```
shadow.1 = 0 1px 2px rgba(14,26,43,0.06)       cards (none in dark; the border carries separation)
shadow.2 = 0 6px 20px rgba(14,26,43,0.14)      popovers, dropdown lists, bulk bar, toast
shadow.3 = 0 18px 50px rgba(14,26,43,0.28)     dialogs, drawer
```

Separation is mostly by hairline borders and surface tone, not by shadow. Dark mode drops shadow.1 and uses stronger black shadows for 2 and 3.

## 5. Density

Dense by default (the template's identity), comfortable available per table and remembered.

```
row.dense = 38    row.comfortable = 46    control.height = 36 (30 small, 42 large for the primary action of a screen)
target.min = 30 (pointer), keyboard is the primary path in dense tables
header.band = 46 (card header), table.head = 36
```

## 6. Motion

```
motion.fast = 120ms   hover, press, color changes
motion.base = 180ms   row collapse after classification, drawer slide, tooltip fade (200ms ease-out)
easing = ease-out
```

Used only for drawers, tooltips, row collapse and toast. None when reduced motion is requested (the queue row then disappears instantly and focus still moves to the next row).

## 7. Charts

Principles: charts support the numbers, they do not replace them. Every chart has direct labels, a "גרף | טבלה" toggle with the same numbers, a hover and keyboard-focus tooltip with all values of that point, and a text title/aria label.

### 7.1 Palette (fixed mapping, color follows meaning)

| Role | Light | Dark | Second cue |
|---|---|---|---|
| Expenses, ranked category bars, "required" (charity) | `#2F5FD6` | `#6C97F5` | solid fill (category bars); hatched 45° (expenses in income-vs-expenses) |
| Income | `#12805A` | `#3DBE85` | solid fill, bar placed first in reading order |
| Donated | `#C2680A` | `#E39A3B` | hatched 45° (mirrored in LTR) |
| Net line, running balance | `#0E1A2B` (text-primary) | `#E7EDF6` | net: circle markers; balance: square markers |
| Context ("not classified", "other") | `#838FA2` | `#5E6C82` | grey, labelled |
| Grid / baseline | `border` dashed 1 px / `text-secondary` 1.5 px | | zero baseline heavier |

Contrast of marks against their surface (white / `#111A27`), computed: blue 5.6 / 6.2, green 4.9 / 7.4, amber 4.0 / 7.5, ink 17.5 / 14.9, neutral 3.3 / 3.3, all at least 3:1. Amber against the progress-bar track (`surface-sunken`): 3.4 (light), 8.0 (dark); the progress number is always printed next to the bar.

Color-vision-deficiency separation, computed by simulating protanopia, deuteranopia and tritanopia (Machado matrices, severity 1) and measuring CIE76 delta-E between the pairs that sit next to each other in a chart:

| Pair (light / dark) | normal | protan | deutan | tritan |
|---|---|---|---|---|
| blue vs green | 102 / 93 | 81 / 76 | 79 / 70 | 20 / 19 |
| blue vs amber | 126 / 110 | 118 / 108 | 129 / 114 | 85 / 82 |
| green vs amber | 84 / 78 | 37 / 33 | 51 / 44 | 88 / 88 |

The weakest case is blue vs green under tritan (about 20), which is why those two are never distinguished by color alone (green is solid, blue is hatched, and they are in fixed positions). This is my own computation, not a run of an automated palette validator; re-check when any chart color changes.

### 7.2 Style

- Thin marks: lines 2.25 px, bars with 1.5 px radius, 2 px gap between paired bars, recessive dashed grid, no chart borders, no 3D, no dual axes, no gradients.
- Axes: **the time axis runs right to left in RTL** (oldest month at the right edge) and the **value axis sits on the right**; in LTR everything mirrors (the mockups ship both variants of each chart and switch with the page direction). Tick labels 12.5 px; numbers are LTR text. Thousands separators on ticks; no abbreviations.
- Labels: category labels at the start side of ranked bars (right in RTL) with the exact value and share at the end; latest month directly labelled in the month charts; a legend only for multi-series charts, with swatches that reproduce the mark (solid, hatch, line with marker). Text in charts uses text roles, never a series color.
- Hover and focus: a thin crosshair plus a tooltip with every value of that point and the date basis ("לפי תאריך מקורי"); the same on keyboard focus (each point is focusable, Tab moves along the time axis).
- Zero and negatives: zero baseline is heavier; below it the zone is labelled "שולם ביתר", above it "חייבים" (the charity chart), so direction is stated in words.
- Table view: every chart has a "טבלה" toggle with the same numbers and the same formatting.
- Empty / loading / error: axes skeleton, "אין נתונים לתקופה", retry; numbers dim while recomputing instead of being replaced by spinners.
- Reduced motion: no entry animation.

## 8. Iconography

- One outlined set, 18 px (15 px dense), 1.75 px stroke, round caps and joins, `currentColor`. The mockups use hand-drawn inline paths in that style; any open-licensed outline set with the same weight can replace them.
- Direction-aware icons (chevrons, back/next arrows, "next step") mirror in RTL; others (check, flag, calendar, warning) do not.
- Icons always accompany text for statuses; icon-only buttons have an accessible name and tooltip.
- No provider logos or brand marks. Providers are text plus a neutral monogram circle.
- The product mark: a cobalt square with two ledger lines and a dot, with the word "cflow".

## 9. Components and states

State recipe (applies to buttons, segmented controls, quick views, rows, inputs):

| State | Treatment |
|---|---|
| default | as specified per component |
| hover | background `surface-hover` (buttons/rows/quick views), border `text-secondary`; never changes size |
| focus | 2 px `focus-ring` outline with 2 px offset (inside the box, offset -3, for segmented controls and table rows); always visible on keyboard focus |
| active (pressed) | background `surface-sunken`; primary: `accent-hover` |
| selected | `accent-subtle` background plus a 3 px `accent` edge bar on the start side (rows) or a 2 px accent underline (quick views, tabs), plus a checkbox or "pressed" text state; never color alone |
| disabled | `surface-sunken` fill, `text-muted` label (contrast at least 5:1), no pointer, and a visible reason next to or under it ("אי אפשר לאשר תנועה שלא סווגה") |
| error | `danger` 1 px border plus 1 px inner ring, icon, and message below the field; never only a red border |

Per component:

- **Buttons**: primary (accent fill, white label), secondary (surface fill, strong border), tertiary (text), destructive (danger-fill, only at confirmation level 3), destructive outline (for the entry point to a destructive dialog, for example "ביטול ייבוא"). One primary per screen region; large (42) only for the screen's main action. Height 36, radius 4.
- **Segmented control** (period unit, date basis, chart toggle): borders `border-strong`, pressed segment filled `accent` with bold text. The date-basis control is always visible; where the basis is fixed (charity) it is shown disabled with a lock chip and the reason.
- **Chips**: rectangles with 3 px radius, 13 px text, icon + text for status (`מאושר`, `ממתין`, `לסיווג`, `החזר`, `חייבים`, `שולם ביתר`, `בוטל`). Filter chips have a removable "×" with an accessible name.
- **Quick views**: buttons with a live count; pressed = accent-subtle + 2 px accent underline + bold.
- **Tables**: header band `surface-sunken`, sticky; hairline row rules, no vertical lines; sortable headers are buttons with a sort icon and `aria-sort`; filter button per header (revealed on hover and focus); amounts end-aligned and tabular; totals row with the double rule; selected row as in the state table; unclassified row has a warning edge bar plus the "לסיווג" chip; a row with an effective date shows the original date muted with the label "מקורי" and the effective date in accent with a calendar icon and the word "אפקטיבי".
- **Bulk bar**: the `ink` surface, sticky under the header, "נבחרו N תנועות" and the actions as outline buttons on ink, the main action filled in light accent.
- **Inputs**: 36 high, `border-strong`, radius 4; focus ring; optional fields carry the text "(רשות)" in muted color; combobox lists show matched text in bold with an underline (not only color) and the selected option filled.
- **Cards**: white, 1 px border, radius 6, shadow.1; a header band in `surface-sunken` carries the card title (14.5 px, 700) and card-level controls (chart toggle).
- **Dialogs**: radius 6, shadow.3; level-3 dialogs have a 5 px `danger` top rule, a warning icon in a circle and a text chip "רמת אישור 3 · לא ניתן לשחזר", so the severity is not color alone. Footer is sticky; the safe button comes first and receives initial focus, the destructive button is disabled until the acknowledgement box is ticked and says exactly what it does ("לבטל ייבוא ולמחוק 212 תנועות"). A non-destructive level-3 confirmation (changing the extra percentage) keeps the primary color, not red.
- **Drawer**: end side (left in RTL), 440 px, keeps the list visible, Esc closes.
- **Toast**: `ink` surface, white text, a text action ("ביטול פעולה"), start-aligned, 4.5 s, never the only way to learn the outcome.
- **Progress** (charity): 10-14 px track in `surface-sunken` with a 1 px border, fill in the "donated" amber, the percentage and the amounts printed next to it.
- **Stepper** (import): numbered squares; done = check + "הושלם" text, current = accent fill + bold + 3 px accent underline.

## Changelog
- 2026-12-16: Initial draft (UX designer).
