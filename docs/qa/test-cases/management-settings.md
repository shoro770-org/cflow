# Test cases: management page, settings, language, direction, RTL (TC-MGT, TC-SET, TC-I18N)

Status: draft
Date: 2026-12-15
Owner: QA lead

## Management page

**TC-MGT-001** Category changes take effect without restart  
Pri: P1 | Level: E | Req: FR-MGT-01#1 | Data: DS-CORE  
Steps: add, rename, re-parent and cancel (with replacement) a category on the management page; switch to the dashboard (no reload, no restart).  
Expect: the dashboard, filters, the rule target pickers and the work queue show the change at once (see TC-CAT-001 for numbers).

**TC-MGT-002** Rules are edited on the management page with search  
Pri: P1 | Level: E | Req: FR-MGT-02#1, FR-RUL-03 | Data: ds-rules  
Expect: add/remove/reorder/edit as TC-RUL-002; search "shop" returns rules 7 and 8; search by category works; the list shows both income and expense lists.

**TC-MGT-003** Provider templates: view and edit  
Pri: P1 | Level: E | Req: FR-MGT-03, FR-IMP-04#1 | Data: six templates  
Expect: every provider has a viewable template showing: column mapping, credit column (banks), date format (Discount MM/DD/YYYY, others DD/MM/YYYY), rows to skip, bank-or-card flag; edits save and apply to the next import only (TC-IMP-057); invalid edits are refused (TC-IMP-057); template changes are audited.

**TC-MGT-004** Settings persist across sessions  
Pri: P0 | Level: E+I | Req: FR-MGT-04#1, FR-SET-05 | Data: -  
Steps: change extra percentage (with its confirmation), language, direction, an opening balance; log out; log in as the other user; restart the server.  
Expect: every setting has the value just saved, for both users, after the restart; settings are read from stored data (no setting is a code constant: changing the stored value changes behavior).

**TC-MGT-005** Retroactive correction tools reachable from the management page  
Pri: P2 | Level: E | Req: FR-MGT-05, FR-RUL-08, FR-RUL-09, FR-RUL-10 | Data: DS-APR  
Expect: per-transaction correction, re-apply to a selection, and the preview are all reachable from the management page; the behavior is that of TC-RUL-024.

**TC-MGT-006** Destructive actions confirm and state the effect size  
Pri: P0 | Level: E | Req: FR-MGT-06#1, FR-APR-03 | Data: DS-CORE, ds-rules  
Steps: delete a rule; delete a category in use; re-apply rules to 33 rows; undo an import; change the extra percentage; re-parent a category.  
Expect: each shows a confirmation with the number of affected rows/rules (for example "re-apply to 33 transactions: 31 eligible, 2 skipped"), requires explicit confirmation, and Cancel changes nothing. No destructive action executes on a single click or on a GET request.

**TC-MGT-007** Changes never alter approved transactions unless explicitly chosen  
Pri: P0 | Level: I | Req: FR-MGT-06 | Data: DS-APR  
Expect: via the management page: rule edit/delete/reorder, category rename/re-parent/delete-with-reassign, template edits, extra percentage change, language and direction never change any approved transaction's category, parent or flag; only the explicit "include approved" option does (TC-APR-010).

**TC-MGT-008** Accounts list and opening balances table  
Pri: P2 | Level: E | Req: FR-SET-06#3, FR-XC-01#1, FR-MGT-07 | Data: DS-CORE accounts  
Expect: the accounts (bank accounts and cards) exist for every account/card seen in imports; each shows provider, label, opening balance (default 0.00); the table is filterable and sortable on every field. Accounts are managed items (D-079): TC-MGT-009 to TC-MGT-011.

## Settings, language, direction

**TC-SET-001** All user-visible text comes from a translatable source  
Pri: P1 | Level: I+E | Req: FR-SET-01#1, NFR-I18N-01 | Data: pseudo-locale  
Steps: (1) static scan of the front-end source for literal user-visible strings outside the translation catalog; (2) run the application with a pseudo-locale in which every catalog string is replaced by a marked form (for example "[!!text!!]"); walk every screen.  
Expect: the scan finds none (allow-list for non-text literals); in the pseudo-locale every visible word is marked; any unmarked visible text (error messages, tooltips, chart labels, validation messages, server messages shown to the user, empty states, date and number formatting words) is a defect.

**TC-SET-002** A second language needs no change to feature logic  
Pri: P1 | Level: I | Req: FR-SET-01#1 | Data: test-only English catalog  
Steps: add an English catalog (translations only) and set language = English.  
Expect: every screen renders English text with no code change outside the catalog and locale data; layout switches to LTR when direction follows language; every feature test of this suite passes unchanged under the English catalog (smoke subset of 20 representative cases).

**TC-SET-003** Direction follows language and can be set explicitly  
Pri: P1 | Level: E | Req: FR-SET-02#1 | Data: -  
Steps: language Hebrew, direction auto; then direction LTR explicitly; then RTL; then language English with direction auto.  
Expect: Hebrew+auto = RTL; explicit LTR/RTL honored regardless of language; English+auto = LTR; the setting persists (TC-MGT-004) and applies to a new session at login.

**TC-SET-004** Number, date and currency formatting  
Pri: P1 | Level: U+E | Req: FR-SET-03#1, NFR-MONEY-01#5 | Data: DS-CORE, DS-CHR-C3, DS-CHR-ROUND  
Expect: transaction amounts always show exactly two decimals (8,000.00; -35.00; 0.00); derived exact figures show as many decimals as needed, at least 2 and at most 6, no trailing zeros beyond 2 (1,600.00; 275.800704; 20.006; 12.30), never hiding a non-zero fraction; one currency; one date format per locale everywhere (day/month order never swapped between views); negative amounts show a visible minus correctly placed in RTL. Hover and focus values of charts and CSV/full-copy output carry the exact decimal string. [exact date pattern not in the PRD: QR-23]

**TC-SET-005** Mixed-direction descriptions render in readable order  
Pri: P1 | Level: E (golden screenshots) | Req: FR-SET-04#1 | Data: bidi-descriptions.txt  
Expect: for each of the 5 descriptions the stored text is unchanged and the rendered order matches the reviewed golden image: Hebrew words read right to left, Latin words and digits keep their internal order, numbers such as "24" and "#12" are not reversed, parentheses and hyphens attach to the correct side. The golden images are reviewed once by a Hebrew reader and then frozen. Same result in the table, the detail view, the preview and tooltips.

**TC-SET-006** Opening balances default to zero and persist  
Pri: P1 | Level: E | Req: FR-SET-06#1, FR-SET-06#2, FR-SET-06#3 | Data: fresh store, DS-CORE  
Expect: fresh: every account opening balance 0.00 and opening charity balance 0.00; set 5,000.00 on disc-main and 300.00 on cal-1, reload, restart: values persist and can be edited again; with nothing set, no V1 screen depends on them.

**TC-SET-007** Opening balances never alter totals, categories or the charity base  
Pri: P0 | Level: I | Req: FR-SET-06#4 | Data: DS-CORE  
Steps: record income, expenses, category totals, matrix, charity figures; set non-zero opening balances on all accounts; re-read.  
Expect: all those figures identical (the opening CHARITY balance is the one exception: it changes only the running balance, TC-CHR-018).

**TC-SET-008** Settings are data, not constants  
Pri: P1 | Level: I | Req: FR-SET-05, BR-02 | Data: -  
Expect: extra percentage, language, direction and currency are read from stored settings: changing the stored extra percentage directly in a test database changes the computed figures after a refresh; no setting key is missing from the settings store of a fresh install (defaults are seeded: extra 10, language Hebrew, direction auto, opening balances 0).

## RTL and presentation

**TC-I18N-001** Hebrew RTL baseline screenshots  
Pri: P2 | Level: E (visual) | Req: FR-SET-02#1, NFR-I18N-01 | Data: DS-CORE  
Expect: each key screen (login, dashboard, ledger, work queue, rules, import preview, import history, undo dialog, charity, cash-flow, settings, management) matches its approved RTL baseline within the agreed tolerance at 1280x800 and 1920x1080; reviewed by a person at first approval.

**TC-I18N-002** Switching to LTR mirrors the layout  
Pri: P1 | Level: E (visual + DOM) | Req: FR-SET-02#1 | Data: DS-CORE  
Expect: with direction LTR the page's reading order, navigation position, table column order (first column on the left), scrollbars, dropdown alignment, pagination controls, drawers/dialog close buttons and the sort/filter popovers mirror; directional icons (back/forward arrows, expand/collapse chevrons, drill-down arrows) flip, while non-directional icons (search, calendar, trash) do not flip; no clipped text or overlapping elements; totals still align with their columns.

**TC-I18N-003** Charts under RTL and LTR  
Pri: P2 | Level: E (visual) | Req: FR-SET-02#1, FR-DASH-09#3 | Data: DS-CORE  
Expect: value axis side, time order of months, legend position and tooltip alignment follow the documented convention for each direction (the design states whether the month axis reads right-to-left in RTL); numbers and labels are not reversed; the text equivalent (table) mirrors with the page.

**TC-I18N-004** Numbers and signs inside RTL text  
Pri: P2 | Level: E | Req: FR-SET-03#1, FR-SET-04#1 | Data: DS-CORE  
Expect: a negative amount (-35.00) and a range (100.00-200.00) display unambiguously in RTL: the minus stays attached to the number, digits keep left-to-right order, currency symbol position is the documented one, and copying a cell yields the plain number text.

**TC-I18N-005** Keyboard and focus order in RTL  
Pri: P2 | Level: E+M | Req: FR-SET-02#1 | Data: -  
Expect: Tab order follows the visual reading order in both directions; arrow-key navigation inside menus, tabs and date pickers moves in the visually expected direction; focus is always visible.

**TC-I18N-006** Date inputs and pickers  
Pri: P2 | Level: E | Req: FR-SET-03#1, FR-DATE-01 | Data: -  
Expect: the date picker and the typed date accept the locale format, reject impossible dates (31/02/2026) with a message, and send the stored ISO date; week/month names are localized; the same input gives the same stored date in RTL and LTR.

**TC-I18N-007** Visual smoke (Chrome, desktop and mobile viewport)  
Pri: P1 | Level: E | Req: NFR-PLAT-01#2, FR-SET-02 | Data: DS-CORE  
Expect: the dashboard, ledger and import preview render without layout breaks in Chrome at the desktop and the mobile viewport (D-094), in both directions.

**TC-SET-009** Opening charity balance entry: non-negative amount plus an explicit direction  
Pri: P1 | Level: E | Req: FR-SET-06#5, FR-CHR-10#5 | Data: DS-CHR-CARRY  
Steps: enter 250.00 with "still owed"; enter 250.00 with "overpaid"; try -250.00.  
Expect: "still owed" raises every running balance by 250.00 (as TC-CHR-018); "overpaid" lowers every running balance by 250.00 (carried in to 2026 = 350.00, closing 350.00); a negative number is refused; the sign convention of FR-CHR-10 (positive = still owed) is shown on the screen.

## Round 4 (D-079)

**TC-MGT-009** An account is created from the first import that carries a new identifier, after the user confirms the mapping  
Pri: P1 | Level: I+E | Req: FR-MGT-07#1, FR-SET-06#3, D-079 | Data: imp-cal-a (card CARD-A, unknown), imp-isracard-real (last four 0001, unknown), then imp-cal-b  
Steps: upload imp-cal-a; read the preview; cancel in one run; in another confirm the mapping with the nickname "Cal main"; open the accounts list; import imp-cal-a's overlap file with the same identifier; import imp-cal-b with a different identifier.  
Expect: the preview shows the new identifier as "unknown card or account" and confirmation is blocked until the user gives it a nickname (TC-IMP-071); cancelling creates no account and no transaction; after confirming, the accounts list shows one account with nickname "Cal main", provider Cal, active, opening balance empty or 0.00 (FR-SET-06); the second import with the same identifier asks nothing; the different identifier asks again and creates a second account; no account is created by any other route.

**TC-MGT-010** The nickname can be changed; accounts are not merged  
Pri: P2 | Level: I+E | Req: FR-MGT-07#2, D-079, NFR-AUD-01#4 | Data: the two accounts of TC-MGT-009  
Steps: rename "Cal main" to "Cal family"; set the account inactive and active again; look for any way to merge the two accounts (UI, direct request).  
Expect: the new nickname shows on every screen that shows the account (ledger, filters, history, accounts list) and old transactions keep pointing to the same account; each change is audited with previous and new value; no merge control or endpoint exists in V1, and a request to merge is refused.

**TC-MGT-011** Account and card numbers are never displayed, in full or in part  
Pri: P0 | Level: E+I | Req: FR-MGT-07#3, FR-IMP-03#6, NFR-SEC-03#3, D-079 | Data: imp-isracard-real (card ending 0001, holder-name canary), imp-max-real (two cards), canary procedure of test-data.md section 6  
Steps: import both and open every screen and list that can show an account (accounts list, ledger rows, filters and their value lists, import preview, import history with the first and last transaction, audit and history views, error messages, settings, the opening-balance table, the print or full-copy view); search each screen's text and its accessible names for the last four digits and for any digit run of four or more.  
Expect: only the nickname is shown, never the number, the last four digits or any part of it, on any screen or in any message; the identifier used for mapping is kept only as the stored account reference (TC-IMP-070) and never returned to the browser for display; the filter value list shows nicknames.

## Changelog

- 2026-12-17: Tested browsers are Chrome only, desktop and mobile viewport (D-094); supported browsers unchanged pending Q-084.
