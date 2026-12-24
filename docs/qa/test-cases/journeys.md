# Test cases: end-to-end journeys (TC-E2E)

Status: draft
Date: 2026-12-17
Owner: QA lead

The only end-to-end tests of the product (D-092): about 20 journeys, hard cap 30, each under about 60 seconds, all on the synthetic golden fixture, every displayed number compared with the independent exact-decimal oracle. Browser: Chrome only, at the desktop sizes 1024x768 and 1920x1080 (D-094, D-098); at the mobile viewport only the read-only journeys marked "mobile" (sign-in, dashboard, charity widget, D-096). Logic, persistence and every arithmetic variant are proven at unit and integration level by the cases of the other files; a journey proves that the screen shows those results and that the screens are wired together. A journey carries the area tags of every area it crosses (line `Areas:`) and is selected whenever one of them is (test-impact-selection.md section 5).

Format: as `README.md`, plus `Areas:` and `Viewport:`. IDs use three digits (TC-E2E-001) so that the index generator reads them like every other case. A new journey needs the rubric of lean-testing-research.md section 3.1 and must stay under the cap.

**TC-E2E-001** Sign in, refuse a stranger, sign out  
Pri: P1 | Level: E | Req: NFR-AUTH-01#1, NFR-PRIV-01#1, NFR-EXT-01#3 | Data: simulated identity provider; allow-listed `owner` and `spouse`; one identity not on the allow-list  
Areas: AUTH, SEC, PRIV | Viewport: desktop; mobile  
Anchor: NFR-AUTH-01#1.  
New failure: the sign-in screens let a stranger see data, or sign-out leaves a working session.  
Steps: sign in as `owner`; open the dashboard; sign out; press back; sign in as the stranger; sign in as `spouse`; open January 2026 and the transactions; as `owner` invite a new person on the users page; sign in as that person.  
Expect: `owner` reaches the dashboard (January 2026 net 8,914.25); after sign-out the back button shows no data: the page is asked from the server again (the test browser never brings a whole page back from its memory; for that the component test of the session sends the event by hand); the stranger sees the "not authorized" page and no data; `spouse` has the same screens as `owner` but the charity screen, which a new user is asked about (D-139), on an empty data set of their own: January 2026 says there is no data, net 0.00, no transaction and no count of open work (D-136); the users page shows only `spouse` and no way to invite (TC-AUTH-007); `owner` sees the invited address marked as not signed in yet and is asked before a removal; the invited person signs in to an empty data set.

**TC-E2E-002** Import a provider file; the dashboard equals the oracle  
Pri: P0 | Level: E | Req: FR-IMP-02#1, FR-IMP-05#1, FR-IMP-11#4, FR-DASH-01, FR-DASH-01#1, FR-DASH-04#1, NFR-MONEY-01#5, FR-SET-03#1, D-053 | Data: DS-CORE seeded without its Cal rows, then the Cal rows as a Cal-style file  
Areas: IMP, DASH, MONEY | Viewport: desktop  
Anchor: FR-IMP-05#1, FR-DASH-01.  
New failure: the screens show a number that differs from what the server stored, or the import steps are wired wrongly.  
Steps: upload without a provider and try Continue; choose Cal; read the preview; reload the preview; confirm; press back; open the dashboard for January and February; open the matrix. Screen part (component test): choose a file, then close the file picker without a choice.  
Expect: Continue refused without a provider; the closed picker keeps the file chosen before; the preview shows the counts of TC-IMP-028 and reload keeps or restarts it with a message; back after confirm does not re-submit; January income 11,000.00, expenses 2,085.75, net 8,914.25; February Health -35.00 with a visible minus, expenses 1,580.40; matrix cells as fixtures/README 2.3; amounts with two decimals, derived figures per D-053; each figure equals the oracle.

**TC-E2E-003** Re-import an overlapping file  
Pri: P1 | Level: E | Req: FR-IMP-06#1, FR-IMP-06#5, FR-IMP-12#4 | Data: imp-ovl-1, imp-ovl-2  
Areas: IMP, ID | Viewport: desktop  
Anchor: FR-IMP-06#5.  
New failure: the preview screen hides which rows are duplicates.  
Expect: the ovl-2 preview shows 5 new, 5 duplicates (each with its line and the existing ID, linked), 0 unparseable; after confirm the ledger shows 15 rows, 1,400.00.

**TC-E2E-004** A bad file is refused and nothing stays  
Pri: P1 | Level: E | Req: FR-IMP-09#1, FR-IMP-11#1, NFR-SEC-03#1 | Data: imp-bad; an empty file; a Windows-1255/UTF-8 mixed file  
Areas: IMP, PRIV | Viewport: desktop  
Anchor: FR-IMP-09#1.  
New failure: the error screen shows file content or the file name, or a failed upload leaves something.  
Expect: the empty and mixed files show a clear message naming the problem class; imp-bad shows 3 valid and 5 unparseable rows with line and reason and imports the 3; no message shows a file name or content; the residue scan of TC-IMP-050 after the journey is clean.

**TC-E2E-005** Undo an import  
Pri: P1 | Level: E | Req: FR-IMP-13#1, FR-IMP-13#2, FR-IMP-13#6, FR-IMP-13#9 | Data: scenario U1 of import-history-undo.md  
Areas: HIST, DASH, APR | Viewport: desktop  
Anchor: FR-IMP-13#1.  
New failure: the undo dialog shows a count instead of the rows, or the dashboard does not follow.  
Steps: open the history; open undo for B1; cancel; open it again, give the reason "wrong file", confirm; open the dashboard for March.  
Expect: the dialog lists the 3 modified, 2 approved and 1 effective-date rows individually; cancel changes nothing; after confirm the history shows B1 "undone" with the reason; March expenses drop by 1,247.50.

**TC-E2E-006** Work queue: classify with and without a reason  
Pri: P1 | Level: E | Req: FR-RUL-06#1, FR-RUL-11#5, FR-RUL-11#6, FR-RUL-11#7, FR-DASH-06#1, FR-IMP-14#6, FR-IMP-08#5 | Data: DS-CORE; imp-credits-bank (C-3)  
Areas: RUL, DASH | Viewport: desktop  
Anchor: FR-RUL-06#1, FR-RUL-11#5.  
New failure: the reason field appears where it must not, is mandatory, or the indicator lags.  
Steps: from the dashboard indicator (2 / 227.00 for March) open the queue; assign C28 to Food/Groceries; override C02 from Groceries to Eating out with the reason "this was a restaurant bill"; override C07 with no reason; assign C29 from the ledger edit form; classify the credit C-3 into Food/Groceries, then Work/Salary.  
Expect: the queue assignment shows no reason field and the row leaves at once; the indicator reads 1 / 150.00; the overrides show a reason field and save with and without it; the C29 form shows no reason field; C02's history shows the reason; for C-3 the resulting type ("refund", then "income") is shown next to the category picker before saving, with no separate income/refund switch.

**TC-E2E-007** Create and reorder a rule; re-apply with preview  
Pri: P1 | Level: E | Req: FR-RUL-03#1, FR-RUL-03#2, FR-RUL-10#1, FR-XC-01#6, FR-MGT-05 | Data: DS-APR; ds-rules  
Areas: RUL, APR | Viewport: desktop  
Anchor: FR-RUL-10#1.  
New failure: the screen lets a sorted view reorder rules, or the preview shown differs from the result.  
Steps: sort the rules by keyword and try to move one; clear the sort; move "bit" with its confirmation; retarget "market" to Home/Maintenance; re-apply to all six DS-APR rows from the management page.  
Expect: reordering is disabled while sorted and enabled after clearing; the system-rule label and the confirmation text are shown for "bit"; the preview lists P3 only; the summary reads changed 1, unchanged 2, skipped 3.

**TC-E2E-008** Approve; an approved row resists changes  
Pri: P1 | Level: E | Req: FR-APR-01#2, FR-APR-02#1, FR-APR-02#3, FR-APR-06#1, FR-MGT-06#1 | Data: DS-CORE  
Areas: APR | Viewport: desktop  
Anchor: FR-APR-02#1, FR-APR-06#1.  
New failure: the approval state or the skipped rows are not visible, or the edit screen hides that a row is approved.  
Steps: approve March with the dashboard on the effective basis; read the dialog; confirm; filter the ledger by approved; edit an approved row.  
Expect: the dialog says "7 will be approved, 2 skipped because unclassified" (C28, C29) and "by original date"; the state shows as text in every list; the edit screen says "approved".

**TC-E2E-009** Re-parent a category; parent totals update  
Pri: P1 | Level: E | Req: FR-CAT-02#2, FR-CAT-02#3, FR-MGT-01#1, FR-MGT-06#1 | Data: DS-CORE  
Areas: CAT, DASH | Viewport: desktop  
Anchor: FR-CAT-02#2.  
New failure: the preview screen or the dashboard does not show the moved totals.  
Expect: the preview shows 2026 Health 110.00 -> 0.00, Food 2,576.15 -> 2,686.15, 3 rows; after confirm the dashboard, filters and charts show Food 2,686.15 at once, total 5,643.15.

**TC-E2E-010** Dashboard periods, filters, sort and a month edge  
Pri: P1 | Level: E | Req: FR-DASH-02, FR-DASH-03#1, FR-DASH-08#1, FR-DATE-04#2, FR-XC-01#2, FR-XC-02#2 | Data: DS-CORE  
Areas: DASH, XC, DATE | Viewport: desktop; mobile (read only)  
Anchor: FR-DASH-08#1, FR-XC-02#2.  
New failure: the screen applies a filter or basis without showing it, or totals lag behind the filters.  
Steps: choose 2026-01-15..2026-02-15; filter provider Cal and flag yes; open the work queue and come back; switch the basis to effective for March and April; show January with C08 listed.  
Expect: range income 11,000.00, expenses 1,630.65; Cal AND flag yes 120.00 (C09 only; 500.00 is the whole-year figure, D-127) with a "filters active" indicator per view; the basis is named in every dated view; March income 11,000.00 and C27 shows both dates; January says in words that totals exclude internal transfers.

**TC-E2E-011** Charity widget for a month and a year  
Pri: P0 | Level: E | Req: FR-CHR-08, FR-CHR-08#1, FR-CHR-09#1, FR-CHR-10#3, FR-CHR-04#2, FR-DASH-07, NFR-MONEY-01#5 | Data: DS-CORE (clock 2026-12-15); DS-CHR-OVER; DS-CHR-ROUND  
Areas: CHR, DASH, MONEY | Viewport: desktop; mobile (read only)  
Anchor: FR-CHR-10#3.  
New failure: the widget shows a number for another period than labelled, or hides an overpayment or a fraction.  
Expect: year 2026 by default (required 6,880.00, donated 1,100.00); March required 2,000.00, donated 500.00, carried in 2,680.00, running balance 4,180.00; DS-CHR-OVER April running balance -900.00 shown negative as overpaid; drill-down lists add up to the figures; DS-CHR-ROUND August shows 20.006; every figure equals the oracle.

**TC-E2E-012** Change the extra percentage  
Pri: P1 | Level: E | Req: FR-CHR-03#2, FR-CHR-03#3, FR-APR-09#1, FR-APR-09#2 | Data: DS-CORE  
Areas: CHR, SET | Viewport: desktop  
Anchor: FR-APR-09.  
New failure: the preview on screen differs from the result, or cancel leaves a change.  
Steps: change extra to 5; read the preview; cancel; repeat and confirm. (The re-confirmation after 15 minutes is proven by TC-AUTH-005 at server level with a fake clock, D-127.)  
Expect: preview Jan 1,456.00 -> 1,092.00, Feb 1,824.00 -> 1,368.00, Mar 2,000.00 -> 1,500.00, Apr 1,600.00 -> 1,200.00, year 6,880.00 -> 5,160.00; cancel leaves 10 and every figure; after confirm all periods recompute (January required 1,092.00; running balance at the end of April 4,060.00).

**TC-E2E-013** An effective date moves an expense month; charity keeps the original date  
Pri: P1 | Level: E | Req: FR-DATE-02#1, FR-DATE-02#2, FR-DATE-02#3, FR-DATE-02#4, FR-DATE-06#1, FR-DASH-10#1 | Data: DS-CORE (C27)  
Areas: DATE, CHR, DASH | Viewport: desktop  
Anchor: FR-DATE-02, D-041.  
New failure: the override is shown by color only or without the original date, or the charity widget follows the effective date.  
Steps: set C27 effective 2026-04-01 with a reason; view the ledger, drill-down, cash-flow view and charity drill-down.  
Expect: "effective date" in text beside the original date and the reason; other rows show one date; the cash-flow view opens on the effective basis with April income 10,000.00 and keeps its own basis choice; the charity widget is unchanged.

**TC-E2E-014** Charts and their text equivalent  
Pri: P1 | Level: E | Req: FR-DASH-09#1, FR-DASH-09#3 | Data: DS-CORE  
Areas: DASH | Viewport: desktop  
Anchor: FR-DASH-09#3.  
New failure: a chart value is reachable only by mouse, or the table equivalent differs from the chart.  
Expect: hover and keyboard focus show exact values (Food 2,576.15); each chart's table equivalent equals TC-DASH-024; series are told apart without color.

**TC-E2E-015** Hebrew RTL and English LTR  
Pri: P1 | Level: E | Req: FR-SET-02#1, FR-SET-04#1, FR-XC-01#1 | Data: DS-CORE; bidi-descriptions.txt  
Areas: I18N, SET | Viewport: desktop  
Anchor: FR-SET-02#1.  
New failure: switching direction breaks a screen or reverses numbers.  
Steps: with a filter popover and an unsaved edit open, switch to English LTR and back.  
Expect: the open state is kept or a warning shown; the layout mirrors: reading order, navigation, table column order, popovers, directional icons flip and non-directional icons do not, no clipped text; -35.00 and the mixed-direction descriptions keep their reading order; filters and sort stay usable.

**TC-E2E-016** Management page: a setting, a template, an account; all audited  
Pri: P1 | Level: E | Req: FR-MGT-03, FR-MGT-06#1, FR-MGT-07#3, NFR-AUD-01#1 | Data: DS-CORE; imp-isracard-real  
Areas: MGT, AUD, IMP | Viewport: desktop  
Anchor: FR-MGT-06#1, FR-MGT-07#3.  
New failure: a destructive action runs on one click, a card number appears on screen, or a change does not show in the history.  
Steps: edit the Cal template; delete a rule; rename an account; open every screen that shows an account; open the history of each item.  
Expect: delete and template save confirm with the number of affected rules or rows and Cancel changes nothing; account screens show only the nickname, never digits of the card; each change is in its item's history with who, when, previous and new value.

**TC-E2E-017** A large category change asks Google to confirm again  
Pri: P1 | Level: E | Req: NFR-AUTH-01#5, D-088 | Data: a ledger with 60 transactions in one category; controllable clock  
Areas: AUTH, CAT | Viewport: desktop  
Anchor: NFR-AUTH-01#5.  
New failure: the re-confirmation screen is skipped or the change runs after an abandoned confirmation.  
Expect: at 16 minutes after sign-in, cancelling that category with a replacement sends the user to confirm with the identity provider; abandoning leaves everything unchanged; confirming runs it; a change of 50 or fewer rows never asks.

**TC-E2E-018** Migration of the legacy dataset  
Pri: P1 | Level: E | Req: FR-MIG-01#7, FR-MIG-02#1, FR-MIG-07#5 | Data: DS-LEGACY as a file; imp-adoption-cal  
Areas: MIG | Viewport: desktop  
Anchor: FR-MIG-02#1.  
New failure: the migration screens show a reconciliation that differs from the oracle, or adoption pairs are not shown side by side.  
Expect: the wizard hands over a template with a header row only next to each file it asks for; the upload shows 24 rows and the reconciliation report with zero differences and the separate lines (TC-MIG-005); the adoption preview shows the 2 pairs with their differing fields and 1 new row.

**TC-E2E-019** The audit trail after journeys 6 to 9  
Pri: P1 | Level: E | Req: FR-HIS-01#1, FR-HIS-02#1, NFR-AUD-01#1 | Data: the state after TC-E2E-006 to TC-E2E-009 (run in one session)  
Areas: AUD | Viewport: desktop  
Anchor: FR-HIS-01#1.  
New failure: the history screen misses a change or a restore does not show.  
Expect: C02's history lists the override with its reason; the rule, category and approval changes are in their histories with who and when; restoring C02's earlier category appends a "restore" entry on screen.

**TC-E2E-020** Download a full copy  
Pri: P1 | Level: E | Req: NFR-BAK-01, NFR-BAK-01#3 | Data: DS-CORE with canary descriptions [QR-16]  
Areas: BAK, PRIV | Viewport: desktop  
Anchor: NFR-BAK-01#3.  
New failure: the copy misses data or adds data.  
Expect: the copy holds the 33 rows and the rules, categories, settings and history, with totals equal to the application's, and nothing else (no file blobs, no secrets); the settings page then shows "last full copy downloaded 0 days ago". The re-confirmation of the download is proven by TC-AUTH-005 (server level, fake clock, D-127).

**TC-E2E-021** A new user answers the charity question, adds a card and imports a first file  
Pri: P1 | Level: E | Req: FR-MGT-07#4, FR-SET-07#1, FR-IMP-02#1, NFR-PRIV-01#2 | Data: `owner` has already imported imp-ovl-1 into an account with the key `cal-1`; `spouse` has an empty data set (a retry signs in as `newcomer`, who has one too)  
Areas: MGT, SET, IMP, PRIV | Viewport: desktop  
Anchor: FR-MGT-07#4, D-136.  
New failure: a new user gets stuck without an account, or another user's import makes their rows duplicates.  
Steps: sign in as `spouse`; answer "No, not now" to the charity question; reload; choose imp-ovl-1 and Cal on the import screen; try to add a card with a long number as its nickname; add "My card"; continue; confirm; open March 2026; open the settings page and add "Second card" (Max); switch charity tracking on.  
Expect: after "no" the question does not return and no charity menu or figure shows, until the switch in the settings brings the charity screen and an extra percentage of 0; the import screen says that there is no account yet and offers the form in place; the number is refused with a reason; the new card is chosen and the file still is; the preview shows 10 new, 0 duplicates, 0 not read; March 2026 shows expenses 930.00; the settings page lists both cards.

## Not end to end (kept elsewhere)

Arithmetic variants (unit vectors), dedupe scenarios (integration), every column sortable and filterable (TC-XC-001 registry test), every action audited and authorized (TC-AUD-014, TC-EXT-001 registry tests), the visual RTL comparison and the accessibility scan (TC-I18N-001, TC-I18N-003, TC-I18N-005, TC-I18N-006, TC-SET-005, TC-PLAT-004: non-functional jobs, weekly, D-097), performance (TC-PERF-*, D-086), the 16-minute re-confirmation steps (TC-AUTH-005, server level with a fake clock, D-127).

## End-to-end cases kept in their area files

These cases run at level E and are selected with the journeys, but their text stays in the area file (D-127):

| Case | File | Note |
|---|---|---|
| TC-CHR-035 | `charity.md` | charity widget on a custom dashboard range and under filters; implemented next to TC-E2E-011 |

## Absorbed IDs (D-091, D-092)

The screen-only cases that waited for the journeys are absorbed here. Retired IDs are never reused.

| Old | Absorbed into | Note |
|---|---|---|
| TC-IMP-004 | TC-E2E-002 | provider choice, reload, back |
| TC-IMP-044 | TC-E2E-006 | the credit type is shown before saving (TC-IMP-040 holds the rules) |
| TC-RUL-028 | TC-E2E-006 | reasons on screen |
| TC-XC-017 | TC-E2E-007 | sorted rules list |
| TC-MGT-005 | TC-E2E-007 | correction tools on the management page |
| TC-APR-002 | TC-E2E-008 | approval state as text |
| TC-XC-015 | TC-E2E-010 | filter state, transfer statement |
| TC-DASH-021 | TC-E2E-010 | basis named in every dated view |
| TC-CHR-020 | TC-E2E-011 | widget and drill-down |
| TC-MONEY-005 | TC-E2E-002, TC-E2E-011 | display convention |
| TC-CHR-012 | TC-E2E-012 | percentage preview and cancel |
| TC-DATE-006 | TC-E2E-013 | both dates and the reason |
| TC-DASH-029 | TC-E2E-013 | cash-flow default basis |
| TC-DASH-028 | TC-E2E-014 | chart values and table equivalent |
| TC-I18N-002 | TC-E2E-015 | mirroring and switching mid-task |
| TC-MGT-006 | TC-E2E-016 | destructive actions confirm |
| TC-MGT-011 | TC-E2E-016 | no account digits on screen |
| TC-EXT-003 | TC-E2E-001 | both users hold all actions |
| TC-BAK-003 | TC-E2E-020 | full copy |

## Changelog

- 2026-12-17: First version: 20 journeys (D-092), Chrome only (D-094 to D-098); absorbs the screen-only cases listed above (QA lead).
- 2026-12-20: Owner decisions (D-127): TC-E2E-010 expects 120.00 for the range; the 16-minute steps of TC-E2E-012 and TC-E2E-020 move to TC-AUTH-005; TC-CHR-035 listed as an end-to-end case kept in `charity.md`.
- 2026-12-23: TC-E2E-001 also invites a person on the users page (review of M10-06).
- 2026-12-23: TC-E2E-001 says what "back" proves in the test browser; TC-E2E-002 has the closed file picker as a screen part (review of M10).
- 2026-12-23: TC-E2E-021 cites NFR-PRIV-01#2, which it proves, and no longer #1 (review of M10-08).
