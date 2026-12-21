# Screen: To classify (work queue)

Status: draft
Date: 2026-12-15
Owner: UX designer

Hebrew name: **לסיווג**. Nav item with a live count badge. Wireframe: [work-queue.html](../wireframes/work-queue.html).

**Purpose.** Empty the list of unclassified transactions as fast and pleasantly as possible: the most repeated job of the product (J2).

**PRD coverage.** FR-RUL-06, FR-DASH-06, FR-RUL-04/05/07/11, FR-APR-01/02, FR-XC-01/02, D-006, D-028, D-039.

## 1. Layout

```
Page header:  לסיווג · 12 תנועות · ₪3,420       [period: הכול ▾ ]   [✓ לאשר גם כשמסווגים]  [צפיפות]
Hint line:    ↑↓ למעבר · C לסיווג · Enter לאישור · S לדילוג · ? קיצורי מקלדת
Table (most recent first):
  ☐ | תאריך | תיאור | ספק | סכום | קטגוריה [picker] | דגל | ⋮
  The focused row expands into the "classify strip": category typeahead, flag toggle, optional rule creation.
Right side/summary card: "נותרו 12 · סווגו עכשיו 0"  (progress within this session)
```

The queue shows all unclassified transactions regardless of period by default (the work is done when the list is empty); a period filter is available. Default sort: date descending (FR-RUL-06: most recent first). Every field is filterable and sortable like any table (FR-XC-01), including by amount and by description so similar items can be handled together.

## 2. Row and the classify strip
- Row: date (with effective marker if any), description (`dir="auto"`), provider, amount with sign.
- The category cell is a combobox (typeahead over "אב › תת"): typing filters; arrow keys choose; Enter assigns. Recent categories and the most frequent for similar descriptions appear first as plain chips ("אחרונות"), computed from the user's own history without guessing a category (no AI, FR-IMP-07 AC). Chips are quick-pick shortcuts of recently used categories, not suggestions for this transaction. **Note**: this stays inside "no guessing" because the chips are the same for every row. Label: "בשימוש לאחרונה".
- Flag: the ma'aser flag matters for the charity base and is deliberately not uniform inside a category (FR-CHR-07), so it must never be set invisibly. The flag control sits next to the category picker and shows its value in text (`flagged` / `not flagged`). After a category is chosen, the control is **preset to the flag most recently used with that category** (rule or manual) and says so under the control ("same as last time in this category"); the person can flip it with `F`. It is a remembered default, not a guess about the transaction, and it is always visible before and after assigning. Open question Q-UX-03 (alternative: force an explicit choice per row). Decided (D-109): the flag starts as "same as last time in that category", always visible, one key to flip.
- Assigning applies immediately: no reason is asked (D-039), the row leaves the queue with a short collapse (no animation under reduced motion), the count and the nav badge update, and an undo toast appears ("סווג ל׳מכולת׳. ביטול פעולה").

## 2b. Credits in the queue (D-043)
A credit row that no rule matched is in the queue with the label "זיכוי · נספר זמנית כהחזר/הכנסה" (text). The category the person picks decides its type, shown next to the picker as it will be recorded: an income-side category records income ("יירשם כהכנסה"), an expense-side category records a refund ("יירשם כהחזר"). No separate income/refund switch exists.

## 3. Approve while classifying (UXD-02, D-109)
- Header toggle "לאשר גם כשמסווגים" (default **on**). When on, assigning a category also approves the transaction (the person has just reviewed it). The toast says "סווג ואושר".
- Rationale: in the monthly routine the person looks at each row once; asking twice (classify, then approve) doubles the clicks. Approval remains a separate state and is audited separately.
- When off, rows are only classified and appear later in "ממתינות לאישור".
- The setting is remembered per browser (D-133): another browser, or a browser whose data was cleared, starts with it on. Decided (D-109): on by default, with the switch; the toast says "classified and approved" so it is never hidden.

## 4. Create a rule from a row
- Per row, a "ליצור כלל" link expands: keyword prefilled from the description (the person edits it down to the useful part), live count "מתאים ל-6 תנועות בתור ו-31 בהיסטוריה", position choice, and a note when the keyword would be shadowed by an earlier rule (UXD-06). Saving creates the rule and classifies this row. Then the dialog offers "לסווג גם את 6 התנועות הדומות בתור" (impact preview level 2): a one-click way to clear many rows with one rule.
- "bit"/"paybox" rows: a small label "תשלום באפליקציה · מסווג ידנית לפי תכנון" explaining why it is here (D-006), shown once per row group and collapsible. These rows are expected in the queue every month.
- Position default (D-132): with no position given, the new rule goes right after the system rules of its list, as in the rules screen.

## 5. Bulk assignment (FR-RUL-06)
- Select rows (checkbox, Shift range, "בחירת כל התנועות עם תיאור דומה": all rows whose description contains the same text as the focused row, presented as a filter shortcut).
- Bulk bar: "לסווג N תנועות" opens the category picker; applies to all selected; if more than one, impact preview level 2 shows count only (no reason needed, since all are unclassified).

## 6. Skip and defer
- `S` skips (moves the row to the end for this session). A skipped row stays unclassified (it is not a state in the data). The counter shows "דולגו 3".
- Notes can be added in the drawer; `Enter` on the row (when the strip is closed) opens the details drawer.

## 7. States

| State | Behavior |
|---|---|
| Normal | As above |
| **Empty = success** | The key moment. Static check icon (reserved `slot.success.queue`), "אין מה לסווג" and "כל התנועות מסווגות." Primary [לאשר את החודש] (if unapproved rows remain) or [לחזור לסקירה]. If the user cleared rows in this session: "סווגו 12 תנועות בביקור הזה." |
| Loading | Skeleton rows |
| Error | Banner + retry; selection kept |
| Partial | A failed assignment restores the row to the list with an inline error; others stay done |
| Large queue (e.g. after migration or a first import, 300 rows) | A banner suggests the fastest path: filter by similar descriptions, create rules (Section 4); progress "סווגו 40 מתוך 300" |

## 8. Keyboard map

| Key | Action |
|---|---|
| `↑` `↓` | move row focus |
| `C` or `Enter` on the category cell | open and focus the typeahead |
| type letters | filter categories (Hebrew or Latin) |
| `↑` `↓` in the list, `Enter` | pick category and assign (and approve if the toggle is on) |
| `F` | toggle ma'aser flag for the row before assigning |
| `R` | create rule from this row |
| `S` | skip |
| `Space` | select row; `Shift+↑/↓` extend |
| `Ctrl/Cmd+Z` | undo last assignment (same as the toast) |
| `?` | shortcuts |

Focus after assigning moves to the next row's category cell, so the person can chain "C, type, Enter" for each row. This is the fast path of the whole product.

## 9. Acceptance hooks
- Count in the header = Overview tile = nav badge = number of rows with "לא מסווג" (FR-DASH-06, FR-RUL-06).
- Assigning from the queue never opens a reason field (D-039).
- Bulk and single assignment mark rows as manual (FR-RUL-05).

## Changelog
- 2026-12-21: Rule from a row: default position right after the system rules (D-132).
- 2026-12-21: Approve while classifying is remembered per browser (D-133).
- 2026-12-17: Approve-while-classifying and the flag default decided (D-109).
- 2026-12-15: Initial draft (UX designer).
- 2026-12-16: Aligned with owner decisions D-043..D-049 (see open-questions.md).
