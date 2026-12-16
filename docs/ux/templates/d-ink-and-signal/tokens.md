# Template D tokens: Ink & Signal

Status: draft
Date: 2026-12-16
Owner: UX designer

Framework-neutral design tokens, `name = value`. Role names are shared with [visual-direction.md](../../visual-direction.md); only values change. Dark is the default theme.

## 1. Colour roles

| Role | Dark | Light (newsprint) |
|---|---|---|
| canvas | #0D0E0C | #F5F4EE |
| surface | #161714 | #FFFFFF |
| surface-raised | #1F211C | #FFFFFF |
| surface-sunken | #090A08 | #EBEAE2 |
| hairline (decorative) | #2C2E28 | #CFCDC2 |
| rule (heavy, 2 px, section tops) | #F2F0E8 | #0D0E0C |
| border-strong (controls) | #85877D | #6F7066 |
| text-primary | #F2F0E8 | #0D0E0C |
| text-secondary | #C4C2B8 | #3D3E38 |
| text-muted (minimum for text) | #A4A298 | #5A5B53 |
| signal (fill) | #D7FF3D | #D7FF3D |
| on-signal | #0D0E0C | #0D0E0C |
| signal-subtle (selected row) | #20270E | #EDF8B8 |
| accent-text | #D7FF3D | #2D5A00 |
| positive (income amounts) | #D7FF3D | #2D5A00 |
| danger text / fill / on-fill | #FF7B6B / #FF6B5B / #0D0E0C | #B3261E / #B3261E / #FFFFFF |
| danger-subtle | #2E1411 | #FBE6E3 |
| warning text / subtle | #FFC247 / #2A2108 | #7A4F00 / #FFF1CC |
| info | #7CC4FF | #0B5CAD |
| focus-ring | #D7FF3D | #0D0E0C |
| scrim | rgba(0,0,0,.66) | rgba(13,14,12,.55) |
| mark-edge (outline on lime marks) | none | #0D0E0C 1.5 px |

Money: income `+` in positive; expense `−` in text-primary (never red); refund `+` with chip "החזר"; internal transfer muted. Signal use budget: at most one primary button and one or two highlight blocks per screen.

## 2. Typography

```
font.display = "Frank Ruhl Libre", "David Libre", "Noto Serif Hebrew", serif   headlines, hero numbers, kpi
font.ui      = "Heebo", "Assistant", "Noto Sans Hebrew", system-ui, sans-serif   everything else
numerals     = tabular, lining; amounts always LTR-isolated; no abbreviations (no "K")
display-xl 88/1.05/700 serif (charity hero)   display 64 / 44 serif (widget hero, kpi)
h1 46/1.05/700 serif   h2 21/1.25/700 serif   h3 16/1.3/700 sans
body 15/1.55/400   small 14.5 (dense cells)   caption 13 (minimum)
```
Hebrew: emphasis by weight only; no italics, no letter-spacing, no uppercase. Latin and digits share the UI family; keys shown in `kbd` chips.

## 3. Spacing, shape, borders, density

```
space = 4 8 12 16 20 24 28 40 64      page max width 1320, gutter 24 (16 on phones)
radius.sm 2 (checkbox 3)  radius.md 4 (controls, panels)  radius.lg 6 (dialogs)  radius.pill 999 (chips, badges only)
rule.heavy = 2 px (top of every section, table header bottom)   rule.hair = 1 px   control border 1.5 px   selected 4-5 px start-edge bar
shadow: none on content; overlays only: 0 18px 60px rgba(0,0,0,.6) dark / 0 18px 50px rgba(13,14,12,.28) light
density: row 36 (default dense), 46 comfortable; control 40, small 32; min target 32
```

## 4. Motion
120 ms colour/transform, toggle knob 150 ms, nothing else animates; no animation under reduced motion. The highlighter never animates.

## 5. Charts
- Palette (assignments stay fixed): **income and donated = signal** (solid); **expenses = hatched grey** (45 degree hatch, 2.5 px line on `#2E2F2A` / `#E4E3DA`, outline `#B9B7AD` / `#3D3E38`); **net and running balance = sky** line `#7CC4FF` (dark) / `#0B5CAD` (light) with a 6 px canvas halo; **required = outline only** (2 px text-primary, no fill); ranked bars: neutral `#9C9A90` / `#6F7066`, the largest bar in signal; unclassified = hatched. Contrast of marks vs surface: grey 6.38 / 5.02, signal 15.65 (dark), sky 9.60 / 6.67, all above 3:1; light-mode lime marks carry an ink outline.
- Style: flat marks, 2 px radius, dashed hairline grid, heavy zero line, direct value labels with a canvas halo, legends with the same swatch shape as the mark (hatch, circle marker for net, square marker for balance).
- RTL: time axis runs right to left (oldest at the right), value axis on the right; LTR mirrors everything (the mockups draw both variants). Numbers are LTR-isolated.
- Each chart has a "גרף | טבלה" toggle with the same numbers; bars are focusable, with a title/tooltip of all values.
- Negative running balance: below the heavy zero line, labelled "▼ שולם ביתר"; above "▲ חייבים".

## 6. Iconography
Outline, 24 grid shown at 18 px, 1.75 px stroke, round joins; icon + word for every status; direction icons flip in RTL; no brand logos; provider shown by name. Mascot art (later) is ink line-art in the margin; see README.

## 7. Component states

| State | Treatment |
|---|---|
| default | outline 1.5 px border-strong, transparent fill |
| hover | border to text-primary, fill raised; table row to surface |
| focus | 2 px focus-ring, 2 px offset (inside for segmented controls) |
| active | 1 px press; segmented/tab: signal fill |
| selected | row: signal-subtle + 4 px start-edge signal bar + checked box; chip/quick view: inverted (text on canvas colour) |
| disabled | dashed border, sunken fill, muted text (stays readable) with a visible reason |
| error | danger border + icon + message below the field |
| primary button | signal fill, on-signal text (light: plus ink border) |
| destructive | danger fill, only for level-3 confirmation, enabled only after the tick box |

Level-3 dialog: 8 px danger top rule, warning icon with text "פעולה בלתי הפיכה", lime highlight on the consequence sentence, focus starts on "לא, לחזור".

## Changelog
- 2026-12-16: Initial draft (UX designer).
