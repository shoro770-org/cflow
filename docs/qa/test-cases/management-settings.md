# Test cases: management page, settings, language, direction, RTL (TC-MGT, TC-SET, TC-I18N)

Status: draft
Date: 2026-12-15
Owner: QA lead

## Management page

**TC-MGT-004** Settings are stored data and persist across sessions  
Pri: P1 | Level: I | Req: FR-MGT-04#1, FR-SET-05, FR-SET-06#1, FR-SET-06#2, FR-SET-06#3, BR-02 | Data: fresh store; DS-CORE  
Anchor: FR-MGT-04#1, FR-SET-05.  
New failure: a setting is a code constant, lost on restart, or not seeded.  
Steps: change extra percentage (with its confirmation), language, direction, an opening balance; log out; log in again; restart the server; log in as the other user.  
Expect: every setting has the value just saved after the restart; the other user still has the default values and no account (settings and accounts are the user's own, D-136); settings are read from stored data (changing the stored extra percentage directly in a test database changes the computed figures after a refresh); a new user's data set starts with every key (extra 10, language Hebrew, direction auto, every account opening balance and the opening charity balance 0.00); opening balances of 5,000.00 on disc-main and 300.00 on cal-1 persist after reload and restart and can be edited again; with none set, no V1 screen depends on them.

## Settings, language, direction

**TC-SET-001** All user-visible text comes from a translatable source  
Pri: P1 | Level: I | Req: FR-SET-01#1, NFR-I18N-01 | Data: pseudo-locale  
Anchor: FR-SET-01#1, NFR-I18N-01.  
New failure: a user-visible string bypasses the translation catalog.  
Steps: (1) static scan of the front-end source for literal user-visible strings outside the translation catalog; (2) run the application with a pseudo-locale in which every catalog string is replaced by a marked form (for example "[!!text!!]"); walk every screen.  
Expect: the scan finds none (allow-list for non-text literals); in the pseudo-locale every visible word is marked; any unmarked visible text (error messages, tooltips, chart labels, validation messages, server messages shown to the user, empty states, date and number formatting words) is a defect.

**TC-SET-002** A second language needs no change to feature logic  
Pri: P1 | Level: I | Req: FR-SET-01#1 | Data: test-only English catalog  
Anchor: FR-SET-01#1.  
New failure: a second language needs feature-code changes.  
Steps: add an English catalog (translations only) and set language = English.  
Expect: every screen renders English text with no code change outside the catalog and locale data; layout switches to LTR when direction follows language; every feature test of this suite passes unchanged under the English catalog (smoke subset of 20 representative cases).

**TC-SET-003** Direction follows language and can be set explicitly  
Pri: P1 | Level: I | Req: FR-SET-02#1 | Data: -  
Anchor: FR-SET-02#1.  
New failure: the direction does not follow the language or the explicit setting.  
Steps: language Hebrew, direction auto; then direction LTR explicitly; then RTL; then language English with direction auto.  
Expect: Hebrew+auto = RTL; explicit LTR/RTL honored regardless of language; English+auto = LTR; the setting persists (TC-MGT-004) and applies to a new session at login.

**TC-SET-004** Number, date and currency formatting  
Pri: P1 | Level: U | Req: FR-SET-03#1, NFR-MONEY-01#5 | Data: DS-CORE, DS-CHR-C3, DS-CHR-ROUND  
Anchor: FR-SET-03#1, NFR-MONEY-01#5.  
New failure: a number is shown with hidden decimals, a swapped date order or a misplaced minus.  
Expect: transaction amounts always show exactly two decimals (8,000.00; -35.00; 0.00); derived exact figures show as many decimals as needed, at least 2 and at most 6, no trailing zeros beyond 2 (1,600.00; 275.800704; 20.006; 12.30), never hiding a non-zero fraction; one currency; one date format per locale everywhere (day/month order never swapped between views); negative amounts show a visible minus correctly placed in RTL. Hover and focus values of charts and CSV/full-copy output carry the exact decimal string. [exact date pattern not in the PRD: QR-23]

**TC-SET-005** Mixed-direction descriptions render in readable order  
Pri: P1 | Level: E | Req: FR-SET-04#1, FR-SET-03#1 | Data: bidi-descriptions.txt; DS-CORE  
Anchor: FR-SET-04#1, FR-SET-03#1.  
New failure: a mixed-direction description or a signed number renders in the wrong order.  
Expect: for each of the 5 descriptions, and for a negative amount (-35.00) and a range (100.00-200.00) in RTL text, the stored text is unchanged and the rendered order matches the reviewed golden image: Hebrew words read right to left, Latin words and digits keep their internal order, numbers such as "24" and "#12" are not reversed, parentheses and hyphens attach to the correct side. The golden images are reviewed once by a Hebrew reader and then frozen. Same result in the table, the detail view, the preview and tooltips; the minus stays attached to the number, the currency symbol is in the documented place, and copying a cell yields the plain number text.

**TC-SET-007** Opening balances never alter totals, categories or the charity base  
Pri: P1 | Level: I | Req: FR-SET-06#4 | Data: DS-CORE  
Anchor: FR-SET-06#4.  
New failure: an opening balance changes a total, a category or the charity base.  
Steps: record income, expenses, category totals, matrix, charity figures; set non-zero opening balances on all accounts; re-read.  
Expect: all those figures identical (the opening CHARITY balance is the one exception: it changes only the running balance, TC-CHR-018).

## RTL and presentation

**TC-I18N-001** Hebrew RTL baseline screenshots  
Pri: P2 | Level: E | Req: FR-SET-02#1, NFR-I18N-01 | Data: DS-CORE  
Anchor: FR-SET-02#1, NFR-I18N-01.  
New failure: a key screen drifts from its approved RTL baseline.  
Expect: each key screen (login, dashboard, ledger, work queue, rules, import preview, import history, undo dialog, charity, cash-flow, settings, management) matches its approved RTL baseline within the agreed tolerance at 1280x800 and 1920x1080; reviewed by a person at first approval.

**TC-I18N-003** Charts under RTL and LTR  
Pri: P2 | Level: E | Req: FR-SET-02#1, FR-DASH-09#3 | Data: DS-CORE  
Anchor: FR-SET-02#1, FR-DASH-09#3.  
New failure: chart axes, legends or numbers are mirrored wrongly.  
Expect: value axis side, time order of months, legend position and tooltip alignment follow the documented convention for each direction (the design states whether the month axis reads right-to-left in RTL); numbers and labels are not reversed; the text equivalent (table) mirrors with the page.

**TC-I18N-005** Keyboard and focus order in RTL  
Pri: P2 | Level: E | Req: FR-SET-02#1 | Data: -  
Anchor: FR-SET-02#1.  
New failure: keyboard order does not follow the reading order.  
Expect: Tab order follows the visual reading order in both directions; arrow-key navigation inside menus, tabs and date pickers moves in the visually expected direction; focus is always visible.

**TC-I18N-006** Date inputs and pickers  
Pri: P2 | Level: E | Req: FR-SET-03#1, FR-DATE-01 | Data: -  
Anchor: FR-SET-03#1, FR-DATE-01.  
New failure: a date input stores another day in RTL or LTR, or accepts an impossible date.  
Expect: the date picker and the typed date accept the locale format, reject impossible dates (31/02/2026) with a message, and send the stored ISO date; week/month names are localized; the same input gives the same stored date in RTL and LTR.

**TC-SET-009** Opening charity balance entry: non-negative amount plus an explicit direction  
Pri: P1 | Level: I | Req: FR-SET-06#5, FR-CHR-10#5 | Data: DS-CHR-CARRY  
Anchor: FR-SET-06#5, FR-CHR-10#5.  
New failure: the opening charity balance direction is lost or a negative is accepted.  
Steps: enter 250.00 with "still owed"; enter 250.00 with "overpaid"; try -250.00.  
Expect: "still owed" raises every running balance by 250.00 (as TC-CHR-018); "overpaid" lowers every running balance by 250.00 (carried in to 2026 = 350.00, closing 350.00); a negative number is refused; the sign convention of FR-CHR-10 (positive = still owed) is shown on the screen.

## Round 4 (D-079)

**TC-MGT-009** An account is created from the first import that carries a new identifier, after the user confirms the mapping  
Pri: P1 | Level: I | Req: FR-MGT-07#1, FR-MGT-07#2, FR-SET-06#3, FR-XC-01#1, NFR-AUD-01#4, D-079 | Data: imp-cal-a (card CARD-A, unknown), imp-isracard-real (last four 0001, unknown), then imp-cal-b  
Anchor: FR-MGT-07#1, FR-MGT-07#2.  
New failure: an account is created without the user's confirmed mapping, or accounts merge.  
Steps: upload imp-cal-a; read the preview; cancel in one run; in another confirm the mapping with the nickname "Cal main"; open the accounts list; import imp-cal-a's overlap file with the same identifier; import imp-cal-b with a different identifier.  
Expect: (a) the preview shows the new identifier as "unknown card or account" and confirmation is blocked until the user gives it a nickname (TC-IMP-071); cancelling creates no account and no transaction; after confirming, the accounts list shows one account with nickname "Cal main", provider Cal, active, opening balance empty or 0.00 (FR-SET-06); the second import with the same identifier asks nothing; the different identifier asks again and creates a second account; no account is created by any other route than this one and the add form of TC-MGT-012. (b) The account shows its nickname on every screen that shows an account, and old transactions keep the same account after a rename (TC-MGT-012); no merge control or endpoint exists in V1 and a merge request is refused. (c) The accounts table shows provider, nickname and opening balance (default 0.00) for every account seen in imports; its columns are in the registry test (TC-XC-001).

**TC-SET-010** Charity tracking is asked for a new user and changes no figure of an existing one  
Pri: P1 | Level: I | Req: FR-SET-07#1, FR-SET-07#2, FR-SET-07#3 | Data: DS-CORE for `owner`, who was there before; `spouse` new  
Anchor: FR-SET-07, D-139, D-149.  
New failure: a new user gets charity figures or an extra percentage they did not ask for, the existing user loses theirs, the answer is lost or turned round on the screen, or the switch changes data.  
Steps: read both users' setting; send `ask` and other unknown values; as `spouse` answer "off" twice; as `owner` switch off and on, comparing the charity months, all flags and categories and all other settings each time. On the screens: answer "yes" with a refused and then a successful save; with tracking off open the charity address and the settings, and switch it on; open the application with each stored choice while the settings cannot be read.  
Expect: `owner` on with the extra percentage 10, `spouse` asked with 0; the session answer holds the same choice; unknown values are refused; the answer of one user does not reach the other; every compared value is identical; one history entry per real change. A refused save says so and keeps the question; while a choice is being saved no second one can be made; with tracking off the charity address says so and the settings have no extra percentage; switching on says that all income counts; the menu has or lacks the charity entry from its first drawing.

**TC-SET-011** All income of a user who does not track charity counts once they do, and the flag is hidden until then  
Pri: P1 | Level: I | Req: FR-SET-07#4 | Data: invented bank rows and legacy sheet rows; one user in both states of the setting  
Anchor: FR-SET-07#4.  
New failure: income is missing from the base because nobody could flag it, a refund or a transfer enters the base, a mark of the user is overwritten, or the flag shows to someone who does not track.  
Steps: with tracking off and all income counting, add rules without a flag; import a payroll row (income rule), a row without a rule, a payment-app credit, an incoming transfer and an expense; move a row to an income, an expense and the transfer category one at a time, in bulk and by restoring the history; load a legacy sheet without marks and one with a mark; switch on; take one flag off; switch off, import, switch on. Repeat import and classification for the user of before, tracking on and off. On the screens, with tracking off and on: the queue, the transaction details and history, the rules, a rule's form and history.  
Expect: exactly the income rows carry the flag at every step, and the comparison with the sheet finds no difference; in the marked sheet only the marked row; the base after switching on is 5,737.00, then 5,547.00 after the flag that was taken off (200.00) and the new income (10.00); for the user of before no row and no rule gets a flag. The flag and its history show only with tracking on.

**TC-MGT-012** A user adds an account or card before its first import, and corrects a mistake in it  
Pri: P1 | Level: I | Req: FR-MGT-07#2, FR-MGT-07#4, FR-SET-06, NFR-AUD-01, NFR-PRIV-01 | Data: DS-CORE for `owner`; `spouse` with an empty data set  
Anchor: FR-MGT-07#4, D-136.  
New failure: a new user cannot start without the legacy sheet, an account opens in another user's data set, two accounts get one key, a card number is stored as a nickname, or a mistake stays for good.  
Steps: as `spouse` send every invalid form (missing or unknown provider, a provider code with a zero byte, a history-only provider, empty, 61-character or control-character nickname, balance with three decimals or above the limit); send nicknames with six digits or more in a row, with spaces, dashes, dots, slashes, underscores or invisible marks between them, and in Arabic-Indic, full-width and circled digits; add "My card" (Cal, typed with direction marks around it) and "Bank 24" (Discount, -500.00); repeat "MY CARD"; add two cards at the same moment; add one card twice at the same moment, with a 60-character nickname that starts with five digits and a balance of 99,999,999.99; as `owner` add "My card" (Cal). Then rename "My card", with invalid, taken and valid names, as each user; switch it off and on; fill the list to 100 accounts and add one more. On the screens: answer the form with every error code and with no connection, in both languages; let the company list fail; add an account of a company with and without a ready template; change the company while an account is being saved.  
Expect: each invalid form is refused with its own code, with no account and no history entry; the keys are `cal-1`, `discount-1`, `cal-2`, `cal-3`, `max-1`, made by the server; a nickname is used once per user, whatever its letter case, and the other user can have the same one; each user lists and changes only their own accounts; one history entry per account holds the provider, nickname and opening balance, and one per real change the old and new value; a switched-off account is not offered for import and refuses a file, and keeps its key, company, transactions and place in the list; the 101st account is refused. Every error has a text in both languages, at the field it is about; the page says that files can be imported only when they can; the new account is chosen only under its own company.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the case named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-MGT-001 | TC-CAT-001 | row b |
| TC-MGT-002 | TC-RUL-002 |  |
| TC-MGT-003 | TC-IMP-057 | template view and edit |
| TC-MGT-007 | TC-APR-007 |  |
| TC-MGT-008 | TC-MGT-009 | part c |
| TC-MGT-010 | TC-MGT-012 | rename and active flag |
| TC-SET-006 | TC-MGT-004 |  |
| TC-SET-008 | TC-MGT-004 |  |
| TC-I18N-004 | TC-SET-005 | numbers and signs |
| TC-I18N-007 | TC-PLAT-003 | Chrome viewports |

## Changelog

- 2026-12-23: TC-MGT-012 takes the rename and the active flag from TC-MGT-009 (b), and gets the forms of a long number, the edges, the same nickname twice at once and the screen texts (review of M10-08).
- 2026-12-22: TC-SET-010 added, charity tracking as a choice (M10-09).
- 2026-12-22: TC-MGT-012 added, add an account or card (M10-08); TC-MGT-009 names it.
- 2026-12-17: Consolidation pass (D-089 to D-091): one level per case; MGT 11 to 6, SET 9 to 7, I18N 7 to 5; absorbed IDs listed above.

- 2026-12-17: Tested browsers are Chrome only, desktop and mobile viewport (D-094); supported browsers unchanged pending Q-084.
