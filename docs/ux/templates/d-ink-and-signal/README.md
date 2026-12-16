# Template D: Ink & Signal (דיו ואות)

Status: draft
Date: 2026-12-16
Owner: UX designer

A fourth visual direction for the cflow web app, to be compared with A (Calm Paper), B (Clear Ledger) and C (Friendly Pop) in [../../visual-direction.md](../../visual-direction.md). Mockups are static HTML with fake data: open [index.html](index.html). Tokens: [tokens.md](tokens.md). No technology is chosen here.

## 1. Concept in plain language

**Ink & Signal is a financial newspaper at night.** Dark-first: near-black "ink" surfaces, bone-white text, hairline rules and serif headlines, with exactly one loud colour, an acid lime **signal**, used like a highlighter pen: only on the one thing that matters now (the next step, the selected item, the biggest number, the active tab). In light mode the same system becomes newsprint: off-white paper, black ink, and the lime highlighter on top.

- **Personality:** confident, editorial, calm under load. Numbers are the headline (large serif figures); everything else is quiet.
- **Fits:** two non-technical people doing a monthly routine, who like a clear "what is next" and a satisfying, fast classify loop. It suits evening use and dense tables.
- **Navigation:** a top masthead with section tabs (not a side rail), page titles as newspaper headlines with a small "kicker" line above them.

### How it differs from A, B and C

| | A Calm Paper | B Clear Ledger | C Friendly Pop | **D Ink & Signal** |
|---|---|---|---|---|
| Default mode | light | light | light | **dark** (light = newsprint) |
| Colour idea | warm paper + teal | cool grey + blue | pastels, violet + coral | **monochrome + one lime signal** |
| Structure | white cards, shadows | hairline grid | rounded tinted areas | **flat columns divided by heavy and hairline rules, no card shadows** |
| Type | humanist sans | grotesque | rounded sans | **serif display for headlines and big numbers, sans for UI** |
| Corners | 8 px | 4 px | 16 px+ | **2-6 px, pills only for chips** |
| Emphasis device | accent fill | blue fill | colour tints | **highlighter block behind a figure; inverted (ink-on-bone) pressed states** |

## 2. Strengths and weaknesses

Strengths: very strong hierarchy (one signal per screen guides the monthly routine); excellent contrast; dense tables stay readable; charts need only one accent, so colour-blind safety is easy; distinctive, professional, memorable.

Weaknesses: lime plus black can feel "tech/neon" and less warm than A; the highlighter block is loud if overused (rule: at most one or two per screen); a serif Hebrew display face needs a good open font (Frank Ruhl Libre or similar) or fallback looks generic; dark-first needs the light theme to be equally polished (it is specified, but doubles QA); less obvious home for a cute illustration than A or C (see section 3).

## 3. Reserved mascot "personality slots" in this style

The character lives in the **margins**, like a newspaper cartoonist: a small ink line-art figure (bone stroke on dark, black on light), with at most one lime accent (a highlighter in its hand). Speech appears as an editorial pull-quote or footnote, never as a chat bubble over data.

| Slot | V1 (as in the mockups) | Later with the mascot |
|---|---|---|
| `slot.greeting` | a dashed "reserved" chip in the kicker line above the title | the figure peeks above the headline with a time-of-day line in the kicker |
| `slot.empty.*` | line + next-step button | spot illustration in a column-width box, one dry one-liner |
| `slot.loading.*` | skeleton and "רגע, טוען..." | the figure at a typewriter; a rotating ticker line under the masthead |
| `slot.success.*` | a static **stamp** (double ring, lime, check) | the stamp is "applied" by the character; the one-liner as a pull-quote |
| `slot.tip` | dashed reserved box in the margin column (shown on Charity) | a marginal note with the figure pointing at a feature |
| `slot.error.*` | neutral message with a heavy top rule | "correction notice" box with an apologetic figure |
| `slot.assistant` | not shown | a small figure at the end of the masthead |

## 4. Accessibility (contrast computed, WCAG 2.x ratios)

Dark: text-primary `#F2F0E8` on canvas `#0D0E0C` **16.96:1**, on surface `#161714` 15.77; text-secondary `#C4C2B8` 10.83; text-muted `#A4A298` 7.56 (7.03 on surface, 6.34 on raised); signal `#D7FF3D` as text 16.83 (15.65 on surface); ink on signal (button label) 16.83; control border `#85877D` 5.31 (4.94 on surface, needs 3); danger `#FF7B6B` 7.65; ink on danger fill `#FF6B5B` 6.92; warning `#FFC247` 12.03; info `#7CC4FF` 10.32.

Light: text-primary `#0D0E0C` on canvas `#F5F4EE` **17.56:1**; secondary `#3D3E38` 9.80; muted `#5A5B53` 6.24 (6.87 on white); positive text `#2D5A00` 7.40 (8.16 on white); danger `#B3261E` 5.93; white on danger fill 6.54; warning `#7A4F00` 6.47; info `#0B5CAD` 6.05; control border `#6F7066` 4.55 (5.02 on white). Lime is **never text on light** (1.04:1 on paper): on light it is only a fill under ink text (16.83) and every lime mark has a 1.5 px ink outline.

Rules: never colour alone (income `+`, expense `−`, refund chip, status icon + word, unclassified = icon + word + hatched row); focus ring 2 px signal (dark) / ink (light), 2 px offset, never removed; income vs expenses differ by fill (solid vs hatch), lightness and position; net line has circle markers, running balance square markers; targets 32 px minimum (40 for controls); reduced motion respected; amounts are LTR-isolated; Hebrew copy is gender-neutral. Chart colour-blind note: lime and grey differ strongly in lightness (about 2.7:1 between series), plus pattern, so protan/deutan/tritan viewers can separate them; no automated CVD simulation was run for this draft, re-validate before use.

## 5. Notes on requirements and specs

- Queue reason field: the spec (D-039) says the queue never asks for a reason. The mockup offers only an opt-in "הוספת סיבה (רשות)" link; nothing opens by itself.
- "ממתינות לאישור" counts classified, unapproved rows (15); the 4 unclassified rows are counted under "לסיווג" because they cannot be approved (FR-APR-01).
- Exact amounts: all totals are computed from the dataset; 10.005 is shown exactly and makes the expense total `12,190.655`. A strict "two decimals" rule on totals would hide this; the exact display is intentional (see the product rule on exactness).
- Keyboard shortcuts in the mockups use physical keys (`KeyC`, `KeyF`, ...), so they work on a Hebrew layout; the real product should do the same.
- Mockup-only behaviours: charts do not recompute after "apply" on the Charity page; light/dark and RTL/LTR toggles are demo controls in the top bar.

## Changelog
- 2026-12-16: Initial draft (UX designer).
