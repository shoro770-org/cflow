# Test cases: classification rules, manual override, work queue (TC-RUL)

Status: draft
Date: 2026-12-17
Owner: QA lead

Rule set `ds-rules.csv` (14 expense rules, 4 income rules; positions are list order). Description table `ds-rules-descriptions.csv` (M01..M22). "Classify D" means: import or classify a row whose description is D with the matching list, and read category, flag and winning rule.

**Lean format (D-089 to D-091).** Consolidated from 39 to 14 case IDs. Matching is proven at unit level against the rule fixtures; what is stored, protected and audited at integration level; the rules and work-queue screens by the classification journeys (D-092). Until those journeys exist, the screen-only behaviors keep their end-to-end case here (TC-RUL-028). Absorbed IDs are listed at the end and are never reused.

## A. Matching (unit)

**TC-RUL-001** Matching vectors: order, lists, case, substring, no guessing  
Pri: P0 | Level: U | Req: FR-RUL-01#1, FR-RUL-01#2, FR-RUL-02, FR-RUL-02#1, FR-RUL-02#2, FR-RUL-03#1, FR-IMP-07#3, FR-CHR-07#1, BR-04, BR-05, D-004 | Data: ds-rules M01 to M07, M12, M16 to M18, M21, M22; extra rules and descriptions named in the rows (invented)  
Anchor: FR-RUL-02#1 (PRD example), BR-05.  
New failure: a later rule wins, the wrong list is searched, case or special characters change the match, or an unmatched row gets a guessed category.  
Expect (rule position in ds-rules in brackets):

| Row | Description (direction) | Expect | AC |
|---|---|---|---|
| o1 | "SHOP X ltd"; "Shop Y"; "Alpha Market Shop" (debit) | rule 7 Home/Maintenance flag 0 for all three (shop at 7 precedes shop x at 8 and market at 13) | FR-RUL-02#1 |
| o2 | the same after moving "shop x" (8) above "shop" (7) | "SHOP X ltd" -> Work costs/Tools flag 1; "Shop Y" -> Maintenance flag 0 | FR-RUL-03#1 |
| c1 | "Alpha MARKET"; "FUEL STATION", "fUeL 24h"; "תחנת דלק FUEL 24"; "Gamma PHARMACY" | Groceries; Fuel; Fuel; Pharmacy; a keyword typed "MARKET" matches lower-case text | FR-RUL-02 |
| c2 | "FREELANCE Theta" (credit) | income Freelance, flag 1 | FR-RUL-02 |
| s1 | rule "market": "Supermarket Beta", "MARKETING Fee" | both match (plain substring; only whole-word rules differ, TC-RUL-012) | FR-RUL-02 |
| s2 | rules "a.c", "(", "*", "50%", "[x]": "abc", "a.c", "pay (cash)", "50% off", "[x] test" | "a.c" matches only "a.c"; the others match as plain characters; no error; a 200-character keyword of "a" against a 5,000-character description of "a" finishes well under a second | FR-RUL-02 |
| l1 | debit "Employer Payroll Alpha" | not matched by income rule "payroll": Unclassified | FR-RUL-01#1 |
| l2 | debit "Alpha Market" | Groceries | FR-RUL-01#1 |
| l3 | credit "Employer Payroll Alpha" | income Salary (income list first) | FR-RUL-01#2 |
| l4 | credit "Alpha Market refund" (M22) | no income rule, then "market": refund in Groceries | FR-RUL-01#2 |
| l5 | credit "Unknown Credit Source" (M21); debit "Mystery Kiosk Kappa" (M12) | Unclassified/Unclassified, flag 0, source "default"; no suggested category | FR-RUL-02#2, FR-IMP-07#3 |
| u1 | keyword "market" vs "MARKET" with a no-break space, a right-to-left mark, doubled spaces, a combining mark; a Hebrew keyword with and without vowel points | the normalization of TC-ID-020 (rows n1 to n7) applies to keywords and descriptions alike; no crash; the same result at import and at re-apply [QR-13, QR-20] | FR-RUL-02 |
| f1 | rules "market" flag 0 and "organic" flag 1, both to Food/Groceries: "Alpha Market", "Organic Beta" | Groceries flag 0; Groceries flag 1 (flags are per rule, never per category) | FR-CHR-07#1 |

**TC-RUL-012** Payment-app rules: whole words, first in the list  
Pri: P0 | Level: U | Req: FR-RUL-04#1, FR-RUL-04#2, FR-RUL-04#3, FR-RUL-02#3, FR-RUL-02#4, D-062 | Data: ds-rules M08 to M11, M23 to M37; imp-payapp  
Anchor: FR-RUL-04, D-062 (owner decision OQ-6); the PRD examples are M34 to M37.  
New failure: a payment-app row is classified by a later rule, or a word that merely contains "bit" is caught.  
Expect: matches (Unclassified by rules 1/2): "pay via bit", "bit-123", "PayBox 2026", "bit transfer Lambda", "BIT", "Bit-payment Mu", "תשלום ב bit למשרד", "PAYBOX*Alpha Market" (although "market" would match), "(bit) Lambda". Not matches: "Orbit Cafe" (unclassified by default), "Card bill debit Cal" -> rule 3 Internal transfer, "Bitan Market" -> Groceries, "Rabbit Hole Fuel" -> Fuel, "paybox2 Market" -> Groceries, "bit2go Kiosk" and "תשלוםbit" -> unclassified by default (letters or digits touching the keyword, in any script, remove the boundary); "Alpha Market" -> Groceries. Case-insensitive. Of imp-payapp, 3 rows are left for the work queue ("bit transfer Mu", "PAYBOX Alpha Market", "Orbit Cafe"). The same input gives the same result at import and at re-apply.

**TC-RUL-036** Classification is deterministic (property test)  
Pri: P1 | Level: U | Req: FR-RUL-02, BR-05 | Data: DS-LV1 N=5,000, ds-rules; generated rule lists (recorded seed)  
Anchor: BR-05.  
New failure: the result depends on row order or batch size.  
Expect: classifying the same rows twice, in different order and batch sizes, gives identical categories and flags for every row and equals an independent oracle matcher.

## B. Rules: storage, seeds, switch (integration)

**TC-RUL-002** Rule editing is stored exactly and validated  
Pri: P1 | Level: I | Req: FR-RUL-03, FR-RUL-03#1, FR-RUL-07#1, FR-MGT-02, FR-MGT-02#1 | Data: ds-rules; DS-CORE  
Anchor: FR-RUL-03#1, FR-RUL-07#1.  
New failure: the saved order or content differs from the user's edit, or an empty keyword is stored.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | move "shop x" (8) above "shop" (7); reload and restart | the stored order is exactly the user's (positions 1-6, shop x, shop, tools ...) |
| b | add "kiosk" -> Food/Eating out flag 0 at position 14; remove "parking"; move "fuel" to 3; set "tools" flag 0 | the list shows exactly that; positions contiguous; next run: "Mystery Kiosk Kappa" -> Eating out, "Parking Iota" -> unclassified, "Zeta Tools" -> Tools flag 0 |
| c | keyword "", "   " | refused with a message, no rule created (spaces-only is empty) [QR-20] |
| d | classify C28 manually with "create a rule", keyword "kiosk kappa", position 9 | the rule is at position 9, later rules shift by one; C28 stays manual; a later import of "MYSTERY KIOSK KAPPA 20.00" uses it; no existing row changes |
| e | search "shop"; search category Tools | rules 7 and 8 only; rules 8 and 9; positions shown |
| f | a 500-character keyword; 1,000 rules; about 300 rules (the migrated volume) on 2,000 rows | accepted or refused by a documented limit; classification within the import bound (TC-PERF-002); reordering a 1,000-rule list stays correct and atomic |

**TC-RUL-010** The seeded payment-app rules: label, guarded move and delete  
Pri: P1 | Level: I | Req: FR-RUL-04#1, FR-RUL-04#4, FR-RUL-03#2, BR-06, D-074 | Data: fresh install; ds-rules, DS-CORE  
Anchor: FR-RUL-04#4, D-074.  
New failure: the seeds are missing or misplaced, or a move or delete happens without the confirmation.  
Expect: a fresh store has expense rules "bit" and "paybox" at positions 1 and 2, target Unclassified, whole-word on, label "system rule". A move or delete request without the confirmation is refused with a clear error and changes nothing (no audit entry); with the confirmation it is applied exactly and audited (who, when, previous position or rule). After "paybox" is deleted, "PAYBOX Alpha Market" is classified by "market" (Groceries) and no existing transaction changes. Editing a seeded rule's category, flag or keyword needs no confirmation and keeps the label and the switch. The label and the confirmation text on screen are proven by the rules journey (D-092).

**TC-RUL-037** The whole-word switch: per rule, from the next run only  
Pri: P1 | Level: I | Req: FR-RUL-03#2, FR-RUL-03#3, FR-RUL-02#3, FR-RUL-02#4, FR-RUL-04, D-081 | Data: ds-rules; DS-CORE plus user rule "market" (switch off); descriptions "Kiosk Nu", "Mini-kiosk Nu", "Minikiosk Nu", "Orbit Market", "Alpha Market", "Supermarket Beta"  
Anchor: FR-RUL-03#3, D-081.  
New failure: the switch is ignored, changes position, category or flag, or rewrites stored rows by itself.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | read the switches | on for "bit" and "paybox", off for "market"; a new rule starts off |
| b | user rule "kiosk" -> Eating out, switch off | all three kiosk descriptions -> Eating out |
| c | switch "kiosk" on | "Kiosk Nu" and "Mini-kiosk Nu" match (hyphen and space are not letters or digits); "Minikiosk Nu" no longer does |
| d | switch seeded "bit" off; classify "Orbit Market"; on again | off: Unclassified (caught inside the word); on: Groceries by "market" |
| e | switch "kiosk" with the rule at position 1 | position, category and flag unchanged; editing a seeded rule's category keeps its switch |
| f | switch user rule "market" on; compare every stored row; import the three market descriptions as new rows; re-apply to the old unapproved non-manual rows | no stored row changes at the switch; new rows: "Alpha Market" and "Orbit Market" match, "Supermarket Beta" does not; the re-apply moves "Supermarket Beta" and reports it changed |

Each switch change is audited with its previous value (TC-AUD-014). The whole-word test uses the same normalized text as the ID and the search (TC-ID-020).

**TC-RUL-038** Migrated legacy "bit"/"paybox" rules are replaced by the seeded whole-word rules  
Pri: P1 | Level: I | Req: FR-MIG-03#2, FR-RUL-04, FR-RUL-02#3, FR-RUL-02#4, D-082 | Data: legacy-rules.csv (expense positions 1 and 2: bit, paybox, plain substrings), DS-LEGACY  
Anchor: D-082.  
New failure: migration keeps the legacy substring rules, which then catch words like "Orbit".  
Steps: run the migration; read the stored rules and the clean-up report; classify "Orbit Cafe", "bit transfer Lambda", "PAYBOX Alpha Market"; compare the reconciliation with TC-MIG-005.  
Expect: exactly one active "bit" and one "paybox" rule exist, the seeded whole-word ones at positions 1 and 2 (system label, switch on); the legacy substring versions are not stored; the clean-up report lists the two replacements as their own lines, apart from the two removals of TC-MIG-008; every other legacy rule is stored as it was; "Orbit Cafe" is not caught; the other two are Unclassified; the reconciliation is unaffected (migrated rows keep the sheet's classification).

**TC-RUL-033** Rule edits never rewrite existing rows by themselves  
Pri: P0 | Level: I | Req: FR-APR-03#1, FR-RUL-03#2, D-074 | Data: DS-CORE  
Anchor: FR-APR-03#1, D-074.  
New failure: a rule edit silently reclassifies stored transactions.  
Steps: edit a rule's target, reorder, delete, add, switch a rule's whole-word mode; do not run re-apply.  
Expect: every row (approved and unapproved, manual and automatic) is unchanged; only a new import or an explicit re-apply uses the edited rules.

## C. Manual work and re-apply (integration)

**TC-RUL-015** Manual work survives every automatic path  
Pri: P0 | Level: I | Req: FR-RUL-05#1, FR-RUL-05#2, FR-RUL-05#4, FR-RUL-05#5, FR-RUL-05#6, FR-RUL-11#1, FR-RUL-11#2, FR-RUL-11#4, D-074 | Data: imp-ovl-1, imp-ovl-2, imp-cal-a, DS-APR, DS-CORE, DS-LEGACY  
Anchor: FR-RUL-05.  
New failure: a re-import, re-apply, rule edit or migration re-run overwrites a manual category, flag or note.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | import ovl-1; set "Alpha Market 120.00 (03-05)" to Food/Eating out; import ovl-2; re-apply all rules (confirm) | still Eating out/manual; the summary lists it as skipped (manual); every other unapproved non-manual row follows the rules |
| b | set category, flag and a note on an imp-cal-a row; re-import the file | the three fields exactly as set; reported as a skipped duplicate |
| c | notes on 3 rows; re-import, re-apply (also with "include approved"), edit rules, migration re-run (if M8 exists) | notes unchanged after each, also when the category changes by re-apply |
| d | override category and flag of a rule-classified row (C02), a re-applied row, a migrated row and an approved row (per FR-APR-06) | each accepted and the row becomes manual |
| e | change only the flag of C04 (Pharmacy 85.00) from 0 to 1 | the row is manual, its category unchanged; re-apply does not revert the flag; January net flagged expenses 805.00, base 7,195.00 |

**TC-RUL-031** Clearing the manual mark re-classifies at once  
Pri: P1 | Level: I | Req: FR-RUL-11#3, FR-RUL-11#8, FR-RUL-11#9, FR-APR-06, D-074 | Data: DS-CORE (C33 manual Groceries, description "bit payment Mu"); C33 approved; C02 manual Eating out, approved (rule "market" matches)  
Anchor: FR-RUL-11#3, D-074.  
New failure: a cleared row keeps its old manual category until a re-apply, or the clearing is not audited.  
Expect: clearing is audited (who, when, previous state manual, previous category); C33 becomes Unclassified (rule "bit") at the moment of clearing; a later re-apply leaves it Unclassified; the clearing and the resulting change are in the audit trail (one entry with both facts or two linked entries). With C33 approved, clearing is refused because the rules would make it Unclassified (message to unapprove first; mark and category unchanged); clearing on the approved C02 is a direct edit: it becomes Groceries by rule "market", stays approved and is audited.

**TC-RUL-024** Re-apply: preview equals result, protected rows skipped  
Pri: P0 | Level: I | Req: FR-RUL-09, FR-RUL-09#1, FR-RUL-09#2, FR-RUL-10#1, D-074 | Data: DS-APR (rule "market" retargeted to Home/Maintenance); DS-CORE with rule "kiosk" -> Eating out added; DS-LV1 N=5,000 with 12 random rule edits  
Anchor: FR-RUL-09, FR-RUL-10#1.  
New failure: the preview differs from what the confirm changes, or a manual or approved row changes.  
Expect:

| Row | Selection | Expect |
|---|---|---|
| a | all six DS-APR rows | preview: 1 would change (P3); confirm: P3 -> Maintenance; summary changed 1, unchanged 2 (P5, P6), skipped 3 (P1 approved; P2 manual and approved, counted once as manual; P4 manual); the counts add up to 6 (fixtures/README section 4) |
| b | filter category = Unclassified (C28, C29) | C28 -> Eating out (changed); C29 unchanged ("bit" first); summary 1 / 1 / 0 |
| c | property: 100 randomized runs on DS-LV1 | for each edit the preview's listed rows equal the set actually changed on confirm; zero differences |

**TC-RUL-018** The work queue  
Pri: P1 | Level: I | Req: FR-RUL-06, FR-RUL-06#1, FR-RUL-06#2, FR-RUL-11#6, FR-DASH-06#1, D-039 | Data: DS-CORE plus extra unclassified rows  
Anchor: FR-RUL-06.  
New failure: the queue misses or keeps a row, disagrees with the indicator, or demands a reason.  
Expect: the queue lists C29 (2026-03-19) then C28 (2026-03-18); C33 (manual) is not listed; an unclassified row cannot be approved. Assigning C28 to Food/Groceries flag 0 removes it at once: queue count 1 = indicator (2026-03: 1 / 150.00), C28 manual. Bulk-assigning 3 rows to Groceries flag 0 classifies all three manual, writes one audit entry per row plus one summary entry, and moves totals by exactly the three amounts. Neither path needs a reason; the audit reason is empty. Sorting and filtering every queue column is the column-registry test (TC-XC).

## D. Screens and conditional

**TC-RUL-028** Override reasons on screen  
Pri: P1 | Level: E | Req: FR-RUL-11#5, FR-RUL-11#6, FR-RUL-11#7, NFR-AUD-01#3, D-039, D-042 | Data: DS-CORE  
Anchor: FR-RUL-11#5, D-042.  
New failure: the reason field is missing, mandatory, or shown when the row was unclassified; or the reason is not kept.  
Steps: (a) override C02 from Groceries to Eating out with reason "this was a restaurant bill"; (b) override C07 with the reason empty; (c) assign a category to C28 from the ledger edit form.  
Expect: (a) and (b) show a reason field; (b) saves without it; (c) shows no reason field. The classification history of C02 shows user, time, previous Groceries, new Eating out and the reason; the audit entry holds it.

**TC-RUL-014** Payment-app rules and credits  
Pri: P2 | Level: U | Req: FR-RUL-04, FR-IMP-14#3 | Data: a bank credit "bit transfer from Nu" 50.00 [PROPOSED: QR-19]  
Anchor: QR-19.  
New failure: a payment-app credit is classified by an income rule.  
Expect: credits are searched in the income list then the expense list (FR-RUL-01#2); the seeded rules sit in the expense list, so the credit matches rule 1 and is Unclassified; the owner confirms whether the rule also exists in the income list.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the row named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-RUL-003 | TC-RUL-001 | rows c1, c2 |
| TC-RUL-004 | TC-RUL-001 | row s1 |
| TC-RUL-005 | TC-RUL-001 | rows l1 to l4 |
| TC-RUL-006 | TC-RUL-001 | row l5 |
| TC-RUL-007 | TC-RUL-002 | row b |
| TC-RUL-008 | TC-RUL-002 | row c |
| TC-RUL-009 | TC-RUL-001 | row s2 |
| TC-RUL-011 | TC-RUL-012 | |
| TC-RUL-013 | TC-RUL-010 | |
| TC-RUL-016 | TC-RUL-015 | row b |
| TC-RUL-017 | TC-RUL-015 | row c |
| TC-RUL-019 | TC-RUL-018 | single assignment |
| TC-RUL-020 | TC-RUL-018 | bulk assignment |
| TC-RUL-021 | TC-RUL-018 | no reason |
| TC-RUL-022 | TC-RUL-002 | row d |
| TC-RUL-023 | TC-CHR-030 | rows e, f |
| TC-RUL-025 | TC-RUL-024 | row b |
| TC-RUL-026 | TC-RUL-024 | row c |
| TC-RUL-027 | TC-RUL-015 | row d |
| TC-RUL-029 | TC-RUL-028 | step c |
| TC-RUL-030 | TC-RUL-028 | history and audit |
| TC-RUL-032 | TC-RUL-015 | row e |
| TC-RUL-034 | TC-RUL-001 | row f1 |
| TC-RUL-035 | TC-RUL-002 | row e |
| TC-RUL-039 | TC-RUL-037 | row f |

## Changelog

- 2026-12-15: Initial draft (QA lead).
- 2026-12-17: Round 4: TC-RUL-037 to TC-RUL-039 (D-074, D-081, D-082).
- 2026-12-17: Consolidation pass (D-089 to D-091): 39 case IDs to 14; vector tables, one level per case, priorities re-rated; absorbed IDs listed above.
