# Template B: Clear Ledger

Status: draft
Date: 2026-12-16
Owner: UX designer

One of several complete visual templates for the owner to compare (A Calm Paper, C Friendly Pop, D). This folder holds the concept, the tokens ([tokens.md](tokens.md)) and five high-fidelity static mockups. Open [index.html](index.html) in a browser. Fake data only; all five screens use the same small dataset. No technology is chosen; the HTML is a picture of the design, not a proposal for the implementation.

## 1. The concept in one paragraph

**A bookkeeper's desk, tidied.** Clear Ledger treats the household's money like a well-kept ledger: cool paper-white surfaces, one confident cobalt accent, a dark ink navigation rail, tight tabular numerals and hairline rules. Its signature is the **double rule**: the same double line that bookkeepers draw under a total appears under the page header and above every totals row, so "this is a sum" is recognizable without reading. Everything is dense and precise by default, corners are nearly square, status is carried by labelled rectangular chips, and the one number that matters most (remaining to donate) is the largest thing on the page. It is the calmest template for people who want to get through the monthly routine quickly and trust every figure.

Refinements compared with the one-column sketch in [visual-direction.md](../../visual-direction.md): a dark ink rail (instead of a light one) gives the product a face and makes "where am I" obvious; ledger rules and double rules replace shadows as the main structure; the "current step" of the month routine is a ledger tape with numbered squares; expenses are not red (an expense is normal, not an alarm); charity always uses amber for "donated", so the color follows meaning across the dashboard and the charity page; and a real keyboard flow in the queue (C, type, Enter, next) because speed is the personality.

## 2. Personality

Precise, quiet, efficient, trustworthy. It speaks in short labelled facts ("12 תנועות · 3,420.00 ₪"), shows its working (the base explainer, the before/after preview) and never decorates. When something is wrong it says so in words with an icon, then shows the fix. It is the template that most looks like serious accounting software, deliberately.

## 3. Who and what it fits

- **Best for**: the person who runs the monthly routine for the household and wants speed and certainty: dense tables, keyboard-first classification, exact figures, a visible audit feel. Good for long sessions and a large screen.
- **Fits the product's central moments**: the work queue (the most repeated job), the undo-import dialog (clear severity and exact consequences), and the charity page (a visible equation: base, ma'aser, extra, required, donated, balance).
- **Less natural for**: a spouse or occasional reader who only wants a glance and a friendly feeling; first-time users who need warmth to build the habit.

## 4. Strengths and weaknesses

Strengths
1. Speed and density: 38 px rows, about a dozen transactions visible without scrolling, all numbers tabular and aligned, the queue fully keyboard-driven.
2. Trust: exact amounts (a value with three decimals is shown with three decimals; totals are exact sums), double-ruled totals, and visible derivations (equation cards, impact tables, "סה״כ לפי הסינון").
3. Status is always text plus icon, never color alone; chips are rectangular and so unmistakably different from buttons.
4. Strong, consistent hierarchy with very little ornament; light and dark both feel designed (dark is blue-black with the same structure).
5. Charts are quiet and exact (direct labels, tooltips on hover and on focus, table toggle, patterns as a second cue).

Weaknesses
1. It can feel cold and "banking-like" for a household product. The warmth has to come from copy, spacing and the future character, not from the palette.
2. Density costs approachability: first-time and occasional users may find it busy. A comfortable-density toggle exists but is not the default.
3. The dark ink rail is a strong, heavy block next to a light page; some people will find it more formal than they want.
4. Little room for celebration or delight by itself; success moments need the character or a deliberate illustration to avoid feeling flat.
5. The hatch patterns that make charts accessible add visual noise.

## 5. How the future humorous character fits: the "margin note" idea

Clear Ledger would not put a character in a speech bubble on top of the interface. It uses a bookkeeper's **marginalia**: the character appears in the page margin, as a small pencil-line figure next to a "margin note", a note with a 4 px start rule in `color.accent`, in the same body type as the rest, written in the voice of someone who has seen a lot of receipts. The humor is dry and short (one sentence), set in the same voice rules as the rest of the copy, and the note can always be dismissed or turned off. It stays out of the data: never inside tables or charts, never covering a number.

The mockups reserve the slots as dashed circles or squares labelled `slot.*` (visible in the dashboard header, the queue side panel and the queue success state). Planned appearances:

| Slot | Where it appears | Size | In this style |
|---|---|---|---|
| `slot.greeting` | beside the page title on the dashboard; one short line | 34 px circle | The figure sits at the start of the header line; the greeting is plain text in `text-secondary` ("בוקר טוב. נשארו ארבעה צעדים לסיום החודש."). No bubble. |
| `slot.empty` | empty tables and first-use states ("עוד אין תנועות") | 120 x 90 | A centered line-art figure above the explanation, drawn in `border-strong` strokes with one accent line; the call-to-action button stays the primary element. |
| `slot.loading` | long operations (parsing a file) | 56 px | The figure beside a stepwise status line ("קורא את הקובץ", "בודק כפילויות"); never replaces the real progress text; static under reduced motion. |
| `slot.success.*` | queue empty, month complete, import done | 56 px square (shown in the queue success state) | A figure with a single stamped check mark next to the check icon and the "אין מה לסווג" headline; the stamp echoes the ledger's "paid" stamp. |
| `slot.tip` | the side panel of the queue and next to the keyboard hint line | 34 px circle | A margin note with one tip ("אחרי כלל אחד על ״קפה שמש״ אפשר לסווג את כל השורות הדומות"); can be dismissed permanently. |
| `slot.error` | page-level error banner and failed operations | 34 px circle | Serious figure, no joke; the banner stays a standard `danger` note with a retry button. The character never jokes about errors or money loss. |

The character must work in both color schemes: line art that takes `currentColor`, plus at most one accent stroke.

## 6. Accessibility notes

- **Contrast** (computed from the hex values, WCAG 2.x ratios; full tables in [tokens.md](tokens.md)). Light: primary text on the page background 16.0:1, secondary text 8.5:1, muted text (the minimum for any text) 5.6:1 on the canvas and 6.1:1 on white; cobalt accent on white 6.7:1; white on the accent button 6.7:1; positive green on white 5.4:1; danger text on white 6.5:1; white on the red destructive button 5.9:1; warning text on its tinted band 7.0:1; control boundaries 3.7:1 on white. Dark: primary text 14.9:1 on surface, muted 6.4:1, accent 7.3:1, positive 8.9:1, danger text 7.9:1, white on the red fill 4.8:1, control boundaries 3.9:1. Chart marks against their surface are at least 3:1 in both themes (blue 5.6 / 6.2, green 4.9 / 7.4, amber 4.0 / 7.5, neutral 3.3 / 3.3 light / dark).
- **Not color alone**: signs (+/−), chips with icon and text, "חייבים" and "שולם ביתר" labels, hatch and marker shapes in charts, a bold-plus-underline selected state, edge bars together with checkboxes and text.
- **Color-vision deficiency**: computed separation (simulated protan, deutan, tritan) is above 30 for all adjacent chart pairs except blue vs green under tritanopia (about 20); that pair is separated by pattern and position in addition to color. Details in tokens.md.
- **Keyboard**: visible 2 px focus ring everywhere; table rows, chart points, quick views and dialogs are all reachable; the queue is fully keyboard-driven (arrows, C, type, Enter, F, S, Ctrl+Z); Esc closes dialogs and the drawer; the undo dialog starts with focus on the safe button and traps Tab.
- **RTL**: the mockups use logical properties; the page direction toggle (button at the top) flips layout, icons that carry direction, chart axes and hatch angle. Numbers and dates are LTR isolates inside Hebrew text.
- **Reduced motion**: all transitions are short and are switched off under the user preference; no motion is essential.
- **Screen reader basics**: chart groups have aria labels with the values; progress bars are `progressbar`; tables use real headers with `aria-sort`; the stepper marks `aria-current="step"`.
- **Not covered by the mockups**: they are desktop-first static pages. Narrow-screen layouts, a real screen-reader pass and zoom testing belong to the implementation phase.

## 7. The mockups

Open [index.html](index.html). Each page has Light / dark and RTL / LTR toggles in the top strip (the strip is mockup chrome, not part of the design). Hebrew copy is gender-neutral (infinitives, nouns, impersonal forms).

| File | Screen | Interactive states included |
|---|---|---|
| [dashboard.html](dashboard.html) | Overview: month-routine tape with the next-step button, tiles, three V1 charts, charity widget, date basis always visible, category tree table | chart/table toggle, tooltips on hover and focus, tree expand, segmented controls |
| [transactions.html](transactions.html) | Transactions list: quick views, filter chips, bulk bar, sortable columns, original/effective date marker, approval state, unclassified rows, exact amounts | row selection with live count, select-all (indeterminate), sorting (date, description, category, amount), density toggle, hover, focus row, details drawer (click a description), `/` and Esc |
| [work-queue.html](work-queue.html) | To classify: keyboard-first queue, category combobox, ma'aser flag with remembered default, optional reason, rule shortcut | the real flow: `C`, type, `Enter`, next row; arrows, `F`, `S`, `Ctrl+Z`, toast with undo, finish state |
| [import.html](import.html) | Import: stepper, provider choice, preview (new / duplicates / unreadable), history table with metadata, undo dialog | provider radios, preview tabs, the level-3 undo dialog (button "ביטול ייבוא" on the first history row, or open [import.html#undo](import.html#undo)): checkbox gate, running state, history row switches to "בוטל" |
| [charity.html](charity.html) | Charity: required (ma'aser + extra), donated, remaining, running balance across periods, base explainer, chart, per-period table, extra-percentage change | live before/after preview per period while typing the new percentage, validation, explicit confirmation gate |

**The shared fake dataset** (December 2026 unless stated): income 19,200.00; net expenses 13,840.00; net +5,360.00; 12 unclassified transactions totalling 3,420.00; 230 pending approval; 18 internal transfers excluded. Charity: monthly bases 7,500 / 7,800 / 7,400 / 8,000 / 7,800 / 8,000 (July to December), 10% ma'aser + 10% extra, so December required 1,600.00, donated 300.00, remaining 1,300.00, carried in 600.00 (cumulative end 1,900.00). Year 2026 (tracked from July, opening balance 0.00): base 46,500.00, required 9,300.00, donated 7,400.00, remaining 1,900.00. Changing the extra percentage from 10 to 12 gives a total required of 10,230.00 (+930.00) and a cumulative balance of 2,830.00. Dates are dd.mm.yyyy. One transaction has the amount 10.005 and is shown with three decimals; the transactions footer totals are exact sums (1,939.705 and 17,260.295) for the shown rows. No real merchants, accounts or people.

## 8. Where the design touches a requirement or a screen spec (for the owner to decide)

No requirement was changed. These are friction points or choices:

1. **Reason field in the queue (D-039).** The spec says no reason is asked in the queue. The mockup shows an optional, collapsed "סיבה (רשות)" in the classify strip, with a line saying it is not needed here, because the brief asked for it. If D-039 stays as is, remove it from the strip and keep it only in the details drawer (where it appears only when an automatic classification is changed, as in the transactions drawer mockup).
2. **Default columns of the transactions table.** At 1,440 px, twelve columns do not fit without horizontal scrolling at the dense row height. The mockup shows ten and leaves notes and import in the column chooser. Screen spec [transactions.md](../../screens/transactions.md) lists them as default; this is a density decision for the owner.
3. **Exact amounts in totals.** FR-DASH-09 and the money rules call for exact values; showing `1,939.705` in a totals bar is correct but makes numeric columns uneven. A fixed minimum width for numeric columns is needed in the implementation.
4. **Unclassified in "expenses by category".** The spec does not say whether unclassified transactions appear as a bar. The mockup shows "לא מסווג" as a grey bar so the totals add up to the tile; this is an assumption.
5. **Where the extra percentage is changed.** The screen specs put it in Settings (FR-APR-09). The mockup puts the same flow on the Charity page so the before/after preview sits next to the periods it changes. FR-CHR-03 stays: one percentage for all periods, shown per period only as a preview of the effect.
6. **Refunds in the charity base** are described in the explainer text only; the drill-down panels (clicking base, donated) are not mocked.
7. **Month-routine step state.** The dashboard shows all four steps as "נדרש" with step 1 current, as in the wireframe; the "done" and "not relevant" states are specified in tokens.md but not shown.

## 9. Not included

Other screens (approval, cash flow, categories, rules, templates, settings, migration), narrow-screen layouts, loading/empty/error variants of each screen, the real character artwork, and any implementation choice.

## Changelog
- 2026-12-16: Initial draft (UX designer).
