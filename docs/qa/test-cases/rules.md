# Test cases: classification rules, manual override, work queue (TC-RUL)

Status: draft
Date: 2026-12-15
Owner: QA lead

Rule set `ds-rules.csv` (14 expense rules, 4 income rules; positions are list order). Description table `ds-rules-descriptions.csv` (M01..M22). "Classify D" means: import or classify a row whose description is D with the matching list, and read category, flag and winning rule.

## A. Matching and order

**TC-RUL-001** First matching rule wins (PRD example)  
Pri: P0 | Level: U+E | Req: FR-RUL-02#1, BR-05 | Data: ds-rules M01, M02, M03  
Expect: "SHOP X ltd" -> rule 7 (Home/Maintenance, flag 0), not rule 8; "Shop Y" -> rule 7; "Alpha Market Shop" -> rule 7 (shop at position 7 precedes market at 13).

**TC-RUL-002** Reordering changes the result  
Pri: P0 | Level: U+E | Req: FR-RUL-02#1, FR-RUL-03#1 | Data: ds-rules M01, M02  
Steps: move rule "shop x" (8) above rule "shop" (7); save; classify the same descriptions.  
Expect: "SHOP X ltd" -> Work costs/Tools, flag 1 (rule now at position 7); "Shop Y" -> Maintenance (flag 0); the saved order is exactly the user's order (list shows positions 1-6, shop x, shop, tools ...) and survives a reload and a restart.

**TC-RUL-003** Case-insensitive substring  
Pri: P0 | Level: U | Req: FR-RUL-02 | Data: ds-rules M04, M05, M06, M07, M16, M18  
Expect: "Alpha MARKET" -> Groceries; "FUEL STATION" and "fUeL 24h" -> Fuel; "תחנת דלק FUEL 24" -> Fuel; "Gamma PHARMACY" -> Pharmacy; "FREELANCE Theta" (income) -> Freelance, flag 1. A keyword typed in upper case ("MARKET") matches lower-case text too.

**TC-RUL-004** Substring may match inside a word  
Pri: P2 | Level: U | Req: FR-RUL-02 | Data: rule "market"; descriptions "Supermarket Beta", "MARKETING Fee"  
Expect: both match "market" (ordinary rules are plain substring rules); only the seeded payment-app rules are whole-word (TC-RUL-012, TC-RUL-037).

**TC-RUL-005** Debits use expense rules only; credits search income rules, then expense rules  
Pri: P0 | Level: U+E | Req: FR-RUL-01#1, FR-RUL-01#2, BR-05 | Data: ds-rules M17, M18, M21, M22  
Expect: an expense debit "Employer Payroll Alpha" does not match the income rule "payroll" (stays Unclassified); a debit "Alpha Market" -> Groceries; a credit "Employer Payroll Alpha" -> income Salary (income list first); a credit "Alpha Market refund" -> no income rule, then expense rule "market" -> refund in Groceries (M22); a credit "Unknown Credit Source" -> Unclassified (M21). The first match wins across the two lists in that order; the kind of the matched category decides income versus refund (TC-IMP-043).

**TC-RUL-006** No match gives unclassified, no guessing  
Pri: P0 | Level: U+E | Req: FR-RUL-02#2, FR-IMP-07#3 | Data: ds-rules M12, M21  
Expect: "Mystery Kiosk Kappa" -> Unclassified/Unclassified, flag 0, source "default"; no suggested category anywhere (UI, API); the same for the income row "Unknown Credit Source".

**TC-RUL-007** Rule editing: add, remove, reorder, change category/flag  
Pri: P1 | Level: E | Req: FR-RUL-03#1, FR-MGT-02 | Data: ds-rules  
Steps: add "kiosk" -> Food/Eating out flag 0 at position 14; remove "parking"; move "fuel" to position 3; change "tools" flag to 0; reload.  
Expect: the list shows exactly that order and content; positions contiguous; the next classification run uses it ("Mystery Kiosk Kappa" -> Eating out; "Parking Iota" -> unclassified; "Zeta Tools" -> Tools flag 0).

**TC-RUL-008** Empty keyword rejected  
Pri: P1 | Level: U+E | Req: FR-RUL-03 | Data: -  
Steps: add a rule with keyword "", then "   " (spaces), then a keyword of one character " ".  
Expect: the first two are rejected with a message and no rule is created; a keyword that is only spaces is treated as empty [QR-20].

**TC-RUL-009** Keywords are literal text  
Pri: P1 | Level: U | Req: FR-RUL-02 | Data: rules "a.c", "(", "*", "50%", "[x]"; descriptions "abc", "a.c", "pay (cash)", "50% off", "[x] test"  
Expect: "a.c" matches only "a.c" (not "abc"); "(" and "*" and "[x]" and "50%" match as plain characters; no error and no catastrophic slowness (a 200-character keyword of repeated "a" against a 5,000-character description of "a" characters finishes in well under a second).

**TC-RUL-010** The payment-app rules are seeded first  
Pri: P0 | Level: I+E | Req: FR-RUL-04#1, FR-RUL-04#4, BR-06 | Data: fresh install  
Expect: a fresh store has the expense rules "bit" and "paybox" at positions 1 and 2, both targeting Unclassified, both in whole-word mode, both carrying the visible "system rule" label (TC-RUL-013); otherwise they appear in the rules list like any rule (editable per FR-RUL-03).

**TC-RUL-011** The payment-app rule beats later rules  
Pri: P0 | Level: U+E | Req: FR-RUL-04#3 | Data: ds-rules M08, M09; imp-payapp  
Expect: "bit transfer Lambda" -> Unclassified (rule 1); "PAYBOX Alpha Market" -> Unclassified (rule 2) although rule "market" would match; "Alpha Market" -> Groceries. Of the imp-payapp rows: "bit transfer Mu" and "PAYBOX Alpha Market" are classified by the payment-app rules, "Orbit Cafe" is unclassified by default (no rule), "Alpha Market" and "Bitan Market" and "paybox2 Market" -> Groceries; the work queue holds 3 rows.

**TC-RUL-012** Payment-app rules match whole words only (owner decision OQ-6)  
Pri: P0 | Level: U | Req: FR-RUL-04#1, FR-RUL-04#2, FR-RUL-02#3, FR-RUL-02#4, D-062 | Data: ds-rules M08, M10, M11, M23 to M37  
Expect (the PRD examples are M34 to M37): matches (Unclassified by rules 1/2): "pay via bit", "bit-123", "PayBox 2026", "bit transfer Lambda", "BIT", "Bit-payment Mu", "תשלום ב bit למשרד", "PAYBOX*Alpha Market", "(bit) Lambda". Not matches: "Orbit Cafe" (unclassified by default), "Card bill debit Cal" -> rule 3 Internal transfer (debit contains bit inside a word), "Bitan Market" -> Groceries, "Rabbit Hole Fuel" -> Fuel, "paybox2 Market" -> Groceries, "bit2go Kiosk" and "תשלוםbit" -> unclassified by default (letters or digits touching the keyword, in any script, remove the boundary). Case-insensitive. The same input classified at import and by re-apply gives the same result.

**TC-RUL-013** The seeded payment-app rules: system label, confirmation to move or delete, otherwise a normal rule  
Pri: P1 | Level: E+I | Req: FR-RUL-03#2, FR-RUL-04#4, D-074 | Data: ds-rules, DS-CORE  
Steps: (1) open the rules list and read the rows "bit" and "paybox"; (2) try to move "bit" to position 14 and read the confirmation; cancel; (3) move it again and confirm; (4) try to delete "paybox", read the confirmation, confirm; (5) classify "PAYBOX Alpha Market"; (6) change the category of the moved "bit" rule to Food/Eating out and its flag, with no confirmation expected; (7) send the move and the delete directly to the server without the confirmation.  
Expect: both seeded rules show a visible "system rule" label, in text and not only by colour (TC-PLAT-004). Moving or deleting one first shows a confirmation that restates its purpose (payment-app rows are left unclassified for manual classification, ahead of all other rules); cancelling leaves the order and the rules unchanged and writes no audit entry. After confirming, the move and the delete are applied exactly and audited (who, when, previous position or rule); "PAYBOX Alpha Market" is then classified by rule "market" (Groceries) because "paybox" no longer exists; no existing transaction changes (TC-RUL-033). Editing the category, flag or keyword of a system rule needs no confirmation and the label stays (otherwise it is a normal editable rule). The direct requests without the confirmation are refused with a clear error and change nothing.

**TC-RUL-014** Payment-app rules also apply to credits  
Pri: P2 | Level: U | Req: FR-RUL-04, FR-IMP-14#3 | Data: a bank credit "bit transfer from Nu" 50.00 [PROPOSED: QR-19]  
Expect: credits are searched in the income list then the expense list (FR-RUL-01#2); the seeded rules sit in the expense list, so the credit matches rule 1 and is Unclassified (a payment-app credit is classified manually); the owner confirms whether the rule also exists in the income list.

**TC-RUL-037** Every rule has a whole-word switch: off for a new rule, on for the seeded rules (D-081)  
Pri: P1 | Level: E+I | Req: FR-RUL-03#3, FR-RUL-02#3, FR-RUL-02#4, FR-RUL-04 | Data: ds-rules; descriptions "Kiosk Nu", "Mini-kiosk Nu", "Minikiosk Nu", "Orbit Market", "Alpha Market"  
Steps: (1) open the rules list and read the whole-word switch of rules 1 and 2 and of rule "market"; (2) add a user rule "kiosk" -> Food/Eating out and read its switch; classify the three kiosk descriptions; (3) switch it on and classify again; (4) switch the seeded rule "bit" off and classify "Orbit Market"; switch it on again and classify the same text; (5) switch the user rule "kiosk" on a rule list reordered with the rule at position 1.  
Expect: (1) the switch is visible text (not hidden) and is on for "bit" and "paybox", off for "market"; (2) a new rule has the switch off; with it off all three kiosk descriptions are Eating out (plain substring); (3) with it on only "Kiosk Nu" and "Mini-kiosk Nu" match (a hyphen or space is not a letter or digit); "Minikiosk Nu" no longer does and falls to the other rules or to unclassified; (4) with the seeded switch off "Orbit Market" is caught inside the word and is Unclassified; with it on it is Groceries by rule "market"; (5) the switch can be changed on any rule regardless of its position and never changes the position, category or flag; editing a seeded rule's category does not remove its switch. Each switch change is audited (TC-AUD-006). The switch decides only the matching of the rule itself; the whole-word test uses the same normalized text as the ID and search (TC-ID-036).

**TC-RUL-038** Migrated legacy "bit"/"paybox" rules are replaced by the seeded whole-word rules (D-082)  
Pri: P1 | Level: I | Req: FR-MIG-03#2, FR-RUL-04, FR-RUL-02#3, FR-RUL-02#4, D-082 | Data: legacy-rules.csv (expense positions 1 and 2: bit, paybox, plain substrings in the legacy sheet), DS-LEGACY  
Steps: run the migration; read the stored rules and the clean-up report; classify "Orbit Cafe", "bit transfer Lambda" and "PAYBOX Alpha Market" with the stored rules; compare the reconciliation with TC-MIG-005.  
Expect: exactly one active "bit" rule and one active "paybox" rule exist, the seeded whole-word ones at positions 1 and 2 (system label, switch on); the two legacy substring versions are not stored; the clean-up report lists the two replacements as their own lines (legacy expense position 1 "bit" replaced by the seeded whole-word rule; position 2 "paybox" likewise), apart from the two removals of TC-MIG-008; every other legacy rule is stored as it was; "Orbit Cafe" is not caught by a payment-app rule (it would have been by the legacy substring rule), "bit transfer Lambda" and "PAYBOX Alpha Market" are Unclassified by the seeded rules; the reconciliation is unaffected (migrated rows keep the classification of the sheet and are not re-classified).

## B. Manual classification, notes, work queue

**TC-RUL-015** Manual change survives re-import and re-apply  
Pri: P0 | Level: E+I | Req: FR-RUL-05#1, FR-RUL-11#2 | Data: imp-ovl-1, imp-ovl-2  
Steps: import ovl-1; set "Alpha Market 120.00 (03-05)" to Food/Eating out manually; import ovl-2 (overlapping); re-apply all rules to all rows (preview, confirm).  
Expect: the row is still Eating out/manual; the re-apply summary lists it as skipped (manual); every other unapproved non-manual row follows the rules.

**TC-RUL-016** Manual category, flag and notes survive a duplicate import  
Pri: P0 | Level: E+I | Req: FR-RUL-05#2 | Data: imp-cal-a  
Steps: set category, flag and a note on a row; re-import the same file.  
Expect: all three fields exactly as set; the row reported as a skipped duplicate (see TC-IMP-021).

**TC-RUL-017** Notes are never overwritten  
Pri: P0 | Level: I | Req: FR-RUL-05#4 | Data: imp-cal-a, DS-APR  
Steps: write notes on 3 rows; re-import, re-apply rules (also with "include approved"), edit rules, run migration re-run (if M8 exists).  
Expect: notes unchanged after each; also unchanged when the category of the row changes by rule re-apply.

**TC-RUL-018** Work queue lists unclassified rows, most recent first  
Pri: P1 | Level: E | Req: FR-RUL-06 | Data: DS-CORE  
Expect: the queue lists C29 (2026-03-19) then C28 (2026-03-18); C33 (manual Groceries) is not in the queue; rows approved cannot exist here (unclassified cannot be approved); the queue is filterable and sortable on every field (FR-XC-01).

**TC-RUL-019** Assigning from the queue: row leaves immediately, counts match  
Pri: P0 | Level: E | Req: FR-RUL-06#1, FR-DASH-06#1 | Data: DS-CORE  
Steps: in the queue assign C28 to Food/Groceries flag 0.  
Expect: the row leaves the queue at once (no reload needed); queue count 1 = dashboard indicator for any period containing it (2026-03: 1 / 150.00); C28 source manual.

**TC-RUL-020** Bulk assignment from the queue  
Pri: P1 | Level: E | Req: FR-RUL-06 | Data: DS-CORE + extra unclassified rows  
Steps: select 3 queue rows; assign Food/Groceries with flag 0 in one action.  
Expect: all 3 leave the queue and are classified manual with that category; one audit entry per row plus one summary entry; totals move by exactly the three amounts.

**TC-RUL-021** Queue never asks for a reason  
Pri: P1 | Level: E | Req: FR-RUL-06#2, FR-RUL-11#6, D-039 | Data: DS-CORE  
Expect: single and bulk assignment from the queue show no reason field and complete without any reason prompt; the audit entry has an empty reason.

**TC-RUL-022** Create a rule from a manual fix  
Pri: P1 | Level: E | Req: FR-RUL-07#1 | Data: DS-CORE  
Steps: classify C28 manually; tick "create a rule", keyword "kiosk kappa", position 9 in the expense list.  
Expect: the rules list shows the new rule at position 9 (later rules shift down by one); the row stays manual; a later import of "MYSTERY KIOSK KAPPA 20.00" is classified by the new rule (case-insensitive); existing rows are not changed by creating the rule (TC-RUL-033).

**TC-RUL-023** Retroactive correction of a single transaction  
Pri: P0 | Level: E+I | Req: FR-RUL-08#1, FR-CHR-05#1 | Data: DS-CORE  
Steps: change C02 (Alpha Market 420.50) category to Charity/Donations; then change C06 (donation 300.00 in January) to Food/Groceries.  
Expect: both saved and marked manual. January: Groceries = 310.25 (C07) + 300.00 (C06) = 610.25; Charity = 420.50 (C02 only); January expense total unchanged (2,085.75). Charity donated for January = 420.50 (was 300.00); required unchanged 1,456.00; remaining 1,456.00 - 420.50 = 1,035.50.

**TC-RUL-024** Re-apply rules to a selection  
Pri: P0 | Level: E+I | Req: FR-RUL-09#1, FR-RUL-09#2, FR-RUL-10#1 | Data: DS-APR  
Pre: ds-apr-ledger, rule "market" retargeted to Home/Maintenance.  
Steps: select all six rows; open the preview; confirm.  
Expect: preview: 1 would change (P3); on confirm P3 -> Maintenance; the summary: changed 1, unchanged 2 (P5, P6), skipped 3 (P1 approved; P2 manual and approved; P4 manual). The three counts add up to 6; P2 is counted once; no manual or approved row changed. (Fixtures/README section 4; precedence for a row both manual and approved: manual, then approved, then unchanged, so P2 is counted once, as manual: FR-RUL-09#2, D-074.)

**TC-RUL-025** Re-apply by filter selection  
Pri: P1 | Level: E | Req: FR-RUL-09 | Data: DS-CORE with rule changes  
Steps: filter category = Unclassified (rows C28, C29), re-apply all rules to the filtered set after adding rule "kiosk" -> Eating out.  
Expect: C28 -> Eating out (changed); C29 unchanged ("bit" rule first); count in the summary 1 changed, 1 unchanged, 0 skipped.

**TC-RUL-026** Preview equals result  
Pri: P0 | Level: I | Req: FR-RUL-10#1 | Data: DS-LV1 N=5,000, 12 random rule edits  
Expect: for each edit the preview count (and the listed rows) equals the set actually changed on confirm; zero differences over 100 randomized runs.

**TC-RUL-027** Override any automatic category, from any source  
Pri: P0 | Level: E | Req: FR-RUL-11#1, FR-RUL-11#4, FR-RUL-05#5 | Data: DS-CORE (rule-classified C02), a re-applied row, a migrated row (DS-LEGACY)  
Steps: override category and flag of each.  
Expect: each change is accepted (including on approved rows per FR-APR-06), the row becomes manual, and the dashboard and charity figures follow.

**TC-RUL-028** Reason is offered and optional when overriding an automatic category  
Pri: P1 | Level: E | Req: FR-RUL-11#5, D-042 | Data: DS-CORE  
Steps: override C02 from Groceries to Eating out: (a) with a reason "this was a restaurant bill", (b) on C07 with the reason left empty.  
Expect: a reason field is shown in both cases; (b) saves without it; no error.

**TC-RUL-029** No reason field when the previous category is unclassified  
Pri: P1 | Level: E | Req: FR-RUL-11#6, D-039 | Data: DS-CORE  
Steps: assign a category to C28 from the ledger edit form (not the queue).  
Expect: no reason field is shown; compare with TC-RUL-028 where it is.

**TC-RUL-030** Reason stored with the audit entry and shown in the history  
Pri: P1 | Level: E+I | Req: FR-RUL-11#7, NFR-AUD-01#3 | Data: TC-RUL-028 (a)  
Expect: the transaction's classification history shows: user, time, previous category Groceries, new category Eating out, reason "this was a restaurant bill"; the audit entry holds the reason.

**TC-RUL-031** Clear the manual mark  
Pri: P1 | Level: E+I | Req: FR-RUL-11#3, FR-RUL-11#8 | Data: DS-CORE (C33 manual Groceries, description "bit payment Mu")  
Steps: clear the manual mark of C33; observe; run re-apply on C33.  
Expect: audited (who, when, previous state manual, previous category); the row is no longer protected; the clearing re-classifies the transaction at once by the current rules (D-074): C33 becomes Unclassified (rule "bit") at the moment of clearing, before any re-apply; a later re-apply leaves it Unclassified; the clearing and the resulting change are in the audit trail (two facts in one entry or two linked entries).

**TC-RUL-032** Flag changes alone mark the row manual  
Pri: P1 | Level: E | Req: FR-RUL-11#1, FR-RUL-05#6 | Data: DS-CORE  
Steps: change only the flag of C04 (Pharmacy 85.00) from 0 to 1.  
Expect: the row is marked manual; re-apply does not revert the flag; charity base for January changes by the flagged expense (net flagged expenses 805.00; base 7,195.00); the category of C04 is unchanged and only the flag marks it manual (D-074).

**TC-RUL-033** Rule edits do not rewrite existing rows by themselves  
Pri: P0 | Level: I | Req: FR-APR-03#1, FR-RUL-03#2 | Data: DS-CORE  
Steps: edit a rule's target, reorder rules, delete a rule, add a rule, switch a rule's whole-word mode; do not run re-apply.  
Expect: no existing transaction changes (compare every row before/after, approved and unapproved, manual and automatic); only a new import or an explicit re-apply (FR-RUL-09) uses the edited rules (D-074).

**TC-RUL-034** Flags are rule-level, never propagated across a category  
Pri: P0 | Level: U+E | Req: FR-CHR-07#1, BR-04, D-004 | Data: two rules in category Food/Groceries: "market" flag 0 and "organic" flag 1 (invented)  
Expect: "Alpha Market" -> Groceries flag 0; "Organic Beta" -> Groceries flag 1; changing the flag of one row manually does not change the flag of any other row of the same category; no setting or action changes flags by category.

**TC-RUL-035** Rule search by keyword and category  
Pri: P2 | Level: E | Req: FR-MGT-02#1 | Data: ds-rules  
Steps: search "shop"; search by category Tools.  
Expect: "shop" returns rules 7 and 8 (both contain "shop") and nothing else; category Tools returns rules 8 and 9; the result keeps list positions visible.

**TC-RUL-036** Classification result is deterministic  
Pri: P1 | Level: U | Req: FR-RUL-02, BR-05 | Data: DS-LV1 N=5,000, ds-rules  
Expect: classifying the same rows twice, in different order and in different batch sizes, gives identical categories and flags for every row; matches an independent oracle matcher.

## F. Round 4 (D-074, D-081, D-082)

**TC-RUL-039** Switching the whole-word mode applies from the next classification run only  
Pri: P1 | Level: I | Req: FR-RUL-03#2, FR-RUL-03#3, FR-RUL-02#3, FR-RUL-02#4 | Data: DS-CORE plus user rule "market" (switch off) and rows "Alpha Market", "Supermarket Beta", "Orbit Market" classified by it  
Steps: record every row; switch the rule "market" on; compare every row; import a file with the same three descriptions as new rows; re-apply the rules to the first three rows (unapproved, not manual).  
Expect: right after the switch no stored transaction changes; the new rows are classified in whole-word mode ("Alpha Market" and "Orbit Market" match, "Supermarket Beta" does not and is Unclassified or falls to a later rule); the re-apply moves "Supermarket Beta" accordingly and reports it as changed; the switch change is audited with its previous value.
