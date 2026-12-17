# Test cases: categories (TC-CAT)

Status: draft
Date: 2026-12-17
Owner: QA lead

**Lean format (D-089 to D-091).** Consolidated from 22 to 8 case IDs, all at integration level: category operations are about stored structure and how reports roll up. The category screens are proven by the category journey (D-092). Absorbed IDs are listed at the end and are never reused.

**TC-CAT-001** Category structure, names and renames  
Pri: P1 | Level: I | Req: FR-CAT-01, FR-CAT-01#1, FR-CAT-02#5, FR-MGT-01#1 | Data: DS-CORE  
Anchor: FR-CAT-01#1, FR-CAT-02#5.  
New failure: a row points to a missing or parent-level category, a rename changes a total, or a duplicate name is accepted.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | create a sub with no parent or two parents | refused; after loading DS-CORE and after every import no transaction references a missing, deleted or parent-level category; income uses the same parent/sub structure |
| b | add parent "Pets" with sub "Vet"; rename sub "Groceries" to "Supermarket" and parent "Food" to "Meals" | visible at once in every view; totals unchanged (Supermarket 2,396.15; Meals 2,576.15); rows reference categories by identity; each rename audited |
| c | two subs with one name under one parent; the same name under two parents; empty; spaces only; 300 characters | the first refused; the second handled by the documented rule, consistently; empty and spaces refused; a long name stored whole |
| d | rename "Fuel" to "parking" (an active sibling of the same kind, any case); rename to a name used by the other kind or another parent | refused; allowed; no total changes |

**TC-CAT-003** Re-parenting moves every transaction of the sub, approved included, after a preview  
Pri: P0 | Level: I | Req: FR-CAT-02#1, FR-CAT-02#2, FR-CAT-02#3, FR-CAT-02#4, FR-APR-03#2, FR-APR-03#3, FR-DASH-01, D-045 | Data: DS-CORE; C04 (Pharmacy 85.00, 2026-01) approved, C30 unapproved  
Anchor: FR-CAT-02, D-045.  
New failure: re-parenting skips approved rows, rewrites them, or changes a total it should only move.  
Steps: re-parent sub "Pharmacy" from Health to Food; read the preview; cancel; repeat and confirm.  
Expect: the preview gives, per year, old and new parent totals and the number of rows: 2026 Health 110.00 -> 0.00, Food 2,576.15 -> 2,686.15, 3 transactions (C04, C15, C30); cancel changes nothing; a confirm request without the explicit confirmation is refused. After confirming: Health 0.00, Food 2,686.15, grand total unchanged 5,643.15; all Pharmacy rows, including the approved C04, group under Food; no "include approved" option exists; C04 stays approved and its stored row is not rewritten (no per-row audit entry); one audit entry records who, when, old and new parent, optional reason and 3 rows; the sub appears under exactly one parent in every report.

**TC-CAT-005** Reserved categories, and the charity marker  
Pri: P0 | Level: I | Req: FR-CAT-03#1, FR-CAT-03#2, FR-CAT-05#2, FR-CHR-05, D-076 | Data: fresh store; DS-CHR-A (H06 donation 300.00, extra 10)  
Anchor: FR-CAT-03, D-076.  
New failure: a reserved category disappears or becomes a replacement, or the charity category is found by its name.  
Expect: deleting or cancelling "unclassified", "internal transfer" or the charity category, or choosing one as a replacement, is refused with a message (also by direct request); transactions and rules are unaffected. May 2026: donated 300.00, remaining 1,300.00 (required 1,600.00). Renaming the charity category to "Giving" keeps the same figures and its protection; a new sub "Donations" under another parent is ordinary (a 250.00 expense in it is not a donation; donated stays 300.00); renaming back changes nothing; no action points the marker at another category or removes it.

**TC-CAT-006** Internal transfers are excluded from every total but stay in the ledger  
Pri: P0 | Level: I | Req: FR-CAT-04, FR-CAT-04#1, FR-XC-01#1, BR-08, BR-18 | Data: DS-CORE (C08 card bill 1,185.75 vs C02, C03, C04, C07, C09; C21 1,000.00), DS-CHR-A (H07..H09); a matching credit "Transfer from own savings" 1,000.00 on poal-main classified internal transfer (income rule 4)  
Anchor: FR-CAT-04#1, BR-18.  
New failure: a transfer leg is counted, or the exclusion does not come from the classification.  
Expect: no total, chart value, cash-flow figure or charity base includes internal-transfer rows (TC-DASH-001, TC-CHR-001). January expenses 2,085.75 count the itemized card rows once (3,271.50 would be double counting); reclassifying C08 as an expense raises January expenses by exactly 1,185.75. Neither leg of the own-account transfer changes income, expenses, net, charity base or charts. Filter category = Internal transfer returns C08 and C21 with the filtered total 2,185.75 labelled as excluded from income and expense totals.

**TC-CAT-010** Cancelling a sub with a replacement rolls reports up without touching history  
Pri: P0 | Level: I | Req: FR-CAT-05#1, FR-CAT-05#3, FR-CAT-05#4, FR-CAT-05#5, FR-CAT-05#6, FR-CAT-05#7, FR-CAT-05#10, FR-APR-03#4, FR-APR-04 | Data: DS-CORE + ds-rules; C03 (Fuel 250.00) approved, C14 unapproved  
Anchor: FR-CAT-05.  
New failure: cancelling rewrites stored rows, or reports and rules do not follow the replacement.  
Steps: cancel sub "Fuel" with replacement "Parking" (same kind, active, not reserved); read the confirmation; confirm.  
Expect: the confirmation lists the rules targeting Fuel (rule 10 "fuel") and a per-year preview: 2026 Fuel 490.00 -> 0.00, Parking 40.00 -> 530.00 (Transport unchanged 530.00); explicit confirmation required. After confirming: C03 (approved) and C14 keep stored category Fuel, their IDs, type, flag and charity period; every report and the default category filter show them under Parking (Parking 530.00, Fuel 0.00); the ledger shows both stored (Fuel) and roll-up (Parking); rule 10 targets Parking (audited, shared operation id); a new "Beta Fuel" import goes to Parking. There is no separate merge action: moving rows physically is an ordinary bulk classification, and approved rows move only through "include approved" with its preview (FR-APR-04).

**TC-CAT-017** Cancelled categories: no new use, valid replacements, chains, reactivation, delete  
Pri: P1 | Level: I | Req: FR-CAT-05#1, FR-CAT-05#3, FR-CAT-05#6, FR-CAT-05#7, FR-CAT-05#8, FR-CAT-05#9, FR-RUL-03 | Data: TC-CAT-010 state; a new unused sub "Pets/Vet"  
Anchor: FR-CAT-05#8, FR-CAT-05#9.  
New failure: a cancelled category gets new rows, a replacement forms a cycle, or a used category is deleted.  
Expect:

| Row | Action | Expect |
|---|---|---|
| a | assign Fuel manually, in bulk, from the queue, by re-apply, in create-rule, by import, as a rule target (direct requests too) | refused or not offered |
| b | delete Fuel; delete the unused Vet; delete a category that replaces another; delete a rule that classified existing rows | refused ("used: cancel instead"); succeeds after confirmation, audited; refused; the rows keep their category and provenance (a category is data, not a live link) |
| c | cancel Parking with replacement Fuel (cycle), itself, Salary (other kind), a cancelled category, "internal transfer", "unclassified" | each refused |
| d | cancel Parking with replacement Groceries | accepted; Fuel and Parking rows report under Groceries (first active in the chain); the ledger shows stored and roll-up |
| e | reactivate Fuel (preview, confirm) | replacement cleared; Fuel rows report under Fuel again; the retargeted rule is not changed back automatically and "restore these rules" (1 rule) is offered |
| f | reactivate after an active sibling "fuel" of the same kind exists | refused (same name, any case) |

**TC-CAT-013** Transaction type and category kind stay consistent  
Pri: P1 | Level: I | Req: FR-CAT-01, FR-CAT-03#3, FR-IMP-14#3, D-043, D-076 | Data: DS-CORE; DS-CHR-A, DS-CHR-B (H11, a 100.00 credit in the charity category)  
Anchor: FR-CAT-03#3, D-076.  
New failure: a debit lands in an income-side category, or the charity category gets a ma'aser flag.  
Expect: a debit (C02; H05 Alpha Market 800.00) into an income-side category (Salary) is refused with a message; a credit into an expense-side category becomes a refund (FR-IMP-14); no row has type income with an expense-side category, or a non-refund expense with an income-side one. Flag 1 on a charity-category row (H06) or on a rule targeting the charity category is refused (also by direct request) and nothing changes. A credit classified into the charity category is a refund and lowers donated: DS-CHR-B 300.00 - 100.00 = 200.00 (TC-CHR-007).

**TC-CAT-020** Category changes are audited  
Pri: P1 | Level: I | Req: FR-CAT-05#11, FR-CAT-02#4, NFR-AUD-01 | Data: DS-CORE  
Anchor: FR-CAT-05#11.  
New failure: a category operation leaves no trace.  
Expect: cancellation with replacement, replacement change, reactivation, rename, re-parent and deletion each leave an audit entry with who, when, old and new values, optional reason and the number of rows affected where relevant. (To be absorbed into the action-registry audit test when the audit area is consolidated.)

**TC-CAT-024** The database refuses invalid rows even when the service is bypassed (M1-01 guards)  
Pri: P1 | Level: I | Req: FR-IMP-08#1, FR-CAT-03#1 | Data: fresh store; DS-CORE loaded through the seed loader  
Anchor: FR-IMP-08#1, FR-CAT-03#1, data-model section 3 invariants 1, 2, 5, 7, 8 and ADR 0018 (replacement-chain trigger).  
New failure: a seed script, a migration step or a later feature writes a row that the service-level cases never try (a negative amount, a refund typed as income, a replacement cycle), and every total built on it is silently wrong. The service cases (TC-CAT-013, TC-CAT-017) cannot see this because they go through the service.  
Steps: for each row, send the statement straight to the database as the application role, not through the service, then count rows and read the audit trail.  

| Row | Statement | Expect |
|---|---|---|
| a | insert a transaction with amount -1 agorot; with 10,000,000,000 agorot (one above the maximum); with a missing category, account or batch | each refused; row count unchanged |
| b | insert a transaction with amount 0 | stored with the type from its direction (D-088); no total changes |
| c | insert a debit typed income; a refund typed income | each refused |
| d | update the amount, the original date or the direction of a stored row (C02) | refused; the row is unchanged |
| e | insert a transaction whose batch is not committed; read the schema of the transaction table | refused; there is no stored parent column (the parent is read through `category_resolved`) |
| f | with Parking cancelled and replaced by Fuel, set Fuel's replacement to Parking (cycle); build a chain of 11 replacements | each refused by the trigger; the chain of 10 is accepted |
| g | delete or cancel "unclassified", "internal transfer" and the charity category by direct statement | each refused; transactions unchanged |

Expect: every refused row leaves the data exactly as before; the totals of TC-DASH-001 are unchanged after the whole table. Approved-row guards (data-model invariants 3 and 4) belong to TC-APR and arrive with M3.

## Absorbed IDs (D-091)

Retired IDs are never reused. A reference to an old ID means the row named here.

| Old | Absorbed into | Note |
|---|---|---|
| TC-CAT-002 | TC-CAT-001 | row b |
| TC-CAT-004 | TC-CAT-003 | approved rows |
| TC-CAT-007 | TC-CAT-006 | ledger filter |
| TC-CAT-008 | TC-CAT-006 | card bill |
| TC-CAT-009 | TC-CAT-006 | own-account transfer |
| TC-CAT-011 | TC-CAT-017 | rows a, b |
| TC-CAT-012 | TC-CAT-005 | |
| TC-CAT-014 | TC-CAT-001 | row c |
| TC-CAT-015 | TC-CAT-010 | no merge action |
| TC-CAT-016 | TC-CAT-003 | retired 2026-12-16: re-parenting always applies to all rows |
| TC-CAT-018 | TC-CAT-017 | rows e, f |
| TC-CAT-019 | TC-CAT-001 | row d |
| TC-CAT-021 | TC-CAT-005 | charity marker |
| TC-CAT-022 | TC-CAT-013 | |

## Changelog

- 2026-12-17: TC-CAT-024 added for M1-01 (database guards when the service is bypassed; QA).
- 2026-12-15: Initial draft (QA lead).
- 2026-12-16: Re-parenting applies to all rows (QR-01); TC-CAT-016 retired.
- 2026-12-17: Round 4: TC-CAT-021, TC-CAT-022 (D-076).
- 2026-12-17: Consolidation pass (D-089 to D-091): 22 case IDs to 8; absorbed IDs listed above.
