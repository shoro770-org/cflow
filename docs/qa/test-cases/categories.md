# Test cases: categories (TC-CAT)

Status: draft
Date: 2026-12-15
Owner: QA lead

**TC-CAT-001** A sub category has exactly one parent; every transaction references an existing sub category  
Pri: P0 | Level: I | Req: FR-CAT-01#1 | Data: DS-CORE  
Expect: attempts to create a sub category with no parent or two parents are refused; after loading DS-CORE and after every import, no transaction references a missing, deleted or parent-level category; income categories use the same parent/sub structure.

**TC-CAT-002** Add and rename categories  
Pri: P1 | Level: E | Req: FR-MGT-01#1, FR-CAT-02#5 | Data: DS-CORE  
Steps: add parent "Pets" with sub "Vet"; rename sub "Groceries" to "Supermarket"; rename parent "Food" to "Meals".  
Expect: changes appear in the dashboard, ledger, filters and charts immediately (no restart); totals unchanged (Supermarket 2,396.15; Meals 2,576.15); stored rows reference categories by identity, not by name; each rename is audited.

**TC-CAT-003** Re-parenting applies to ALL transactions of the sub category, after a preview  
Pri: P0 | Level: E+I | Req: FR-CAT-02#1, FR-CAT-02#2, FR-CAT-02#3, FR-DASH-01 | Data: DS-CORE, none approved  
Steps: start re-parenting sub "Pharmacy" from Health to Food; read the preview; confirm.  
Expect: the preview shows, per year, the totals of the old and the new parent before and after and the number of transactions affected: 2026 Health 110.00 -> 0.00, Food 2,576.15 -> 2,686.15, 3 transactions (C04, C15, C30); explicit confirmation is required and cancelling changes nothing. After confirming: Health 0.00, Food 2,686.15; each Pharmacy row groups under Food; the grand total is unchanged 5,643.15; the sub category appears under exactly one parent in every view (tables, matrix, charts, filters).

**TC-CAT-004** Re-parenting includes approved transactions and needs no "include approved" option  
Pri: P0 | Level: E+I | Req: FR-CAT-02#1, FR-CAT-02#4, FR-APR-03#2, FR-APR-03#3, D-045 | Data: DS-CORE with C04 (Pharmacy 85.00, 2026-01) approved, C30 unapproved  
Steps: re-parent Pharmacy from Health to Food (preview and confirm as TC-CAT-003).  
Expect: ALL Pharmacy rows including the approved C04 are under Food; Health 0.00, Food 2,686.15; no "include approved" option is offered or needed; C04 stays approved and its category is unchanged (only the sub's parent changed; the stored row is not rewritten, no row-level audit entry per transaction); one audit entry records who, when, old parent, new parent, optional reason and the number of transactions affected (3).

**TC-CAT-005** Reserved categories cannot be deleted  
Pri: P0 | Level: E+I | Req: FR-CAT-03#1 | Data: fresh store  
Steps: try to delete "unclassified", "internal transfer" and the charity category (UI and direct request).  
Expect: each refused with a message; categories still present; transactions and rules unaffected.

**TC-CAT-006** Internal transfers excluded from totals, charity base and charts  
Pri: P0 | Level: E+I | Req: FR-CAT-04#1, BR-08 | Data: DS-CORE, DS-CHR-A  
Expect: no total, chart value, cash-flow figure or charity base includes internal-transfer rows (DS-CORE C08, C21; DS-CHR-A H07..H09); see TC-DASH-001, TC-CHR-001.

**TC-CAT-007** Internal transfers remain visible and filterable in the ledger  
Pri: P1 | Level: E | Req: FR-CAT-04, FR-XC-01#1 | Data: DS-CORE  
Expect: filter category = Internal transfer returns C08 and C21 (total shown for the filtered set: 2,185.75, labelled as excluded from income/expense totals); they are sortable like any row.

**TC-CAT-008** Card-bill debit plus itemized rows: only itemized rows count  
Pri: P0 | Level: E+I | Req: FR-CAT-04#1 | Data: DS-CORE (C08 1,185.75 vs C02, C03, C04, C07, C09)  
Expect: January expenses 2,085.75 include the itemized card rows once; if the bank debit were also counted the total would be 3,271.50. Removing the "internal transfer" classification from C08 (making it an expense) raises January expenses by exactly 1,185.75 (demonstrates the rule is what excludes it).

**TC-CAT-009** Transfer between own accounts: both legs excluded  
Pri: P1 | Level: I | Req: FR-CAT-04, BR-18 | Data: DS-CORE C21 (debit 1,000.00 from disc-main) plus a matching credit "Transfer from own savings" 1,000.00 on poal-main classified internal transfer (income list rule 4)  
Expect: neither leg changes income, expenses, net, charity base or charts; both are visible in the ledger.

**TC-CAT-010** Cancel a sub category with a replacement (reports roll up, history untouched)  
Pri: P0 | Level: E+I | Req: FR-CAT-05#1, FR-CAT-05#3, FR-CAT-05#4, FR-CAT-05#5, FR-CAT-05#6, FR-CAT-05#7, FR-APR-03#4 | Data: DS-CORE + ds-rules, C03 (Fuel 250.00) approved, C14 unapproved  
Steps: cancel sub "Fuel" with replacement "Parking" (same kind, active, not reserved); read the confirmation; confirm.  
Expect: the confirmation lists the rules targeting Fuel (1: rule 10 "fuel", with its row) and a per-year preview: 2026 Fuel 490.00 -> 0.00, Parking 40.00 -> 530.00 (parent Transport unchanged at 530.00); explicit confirmation is required. After confirming: C03 (approved) and C14 keep stored category Fuel and their IDs, type, flag and charity period are unchanged; dashboards, charts, matrix, group-by-category, cash-flow and the default category filter show them under Parking (Parking 530.00, Fuel 0.00); the ledger shows both the stored category (Fuel) and the roll-up (Parking); rule 10 now targets Parking (audited, shared operation id); a new import of "Beta Fuel" is classified into Parking.

**TC-CAT-011** A cancelled category cannot be used for anything new; delete only if never used  
Pri: P0 | Level: E+I | Req: FR-CAT-05#3, FR-CAT-05#9 | Data: TC-CAT-010 state; a new unused sub "Pets/Vet"  
Steps: try to assign Fuel manually, from the work queue, in bulk, by re-apply, in create-rule, by import classification, as the target of a new or edited rule; try to delete Fuel; delete Vet.  
Expect: every attempt to use Fuel is refused or not offered (also by direct request); deleting Fuel is refused ("used: cancel instead"); deleting the never-used Vet succeeds after confirmation and is audited; a category that is a replacement of another cannot be deleted.

**TC-CAT-012** Reserved categories cannot be cancelled or be a replacement  
Pri: P1 | Level: E+I | Req: FR-CAT-03#1, FR-CAT-03#2, FR-CAT-05#2 | Data: fresh store  
Steps: try to cancel "unclassified", "internal transfer" and the charity category; try to choose each as a replacement.  
Expect: each refused with a message (UI and direct request); the charity category is still recognized by its marker after a rename of its label (DS-CHR-A donated stays 300.00).

**TC-CAT-013** Transaction type versus category kind  
Pri: P0 | Level: I | Req: FR-CAT-01, FR-CAT-03#3, FR-IMP-14#3 | Data: DS-CORE  
Steps: classify an income-type row (C01 salary) into an expense category via the UI and API; classify an expense row (C02) into an income category.  
Expect: the documented rule: income row into an expense category -> becomes a refund (type expense) only for credit rows (FR-IMP-14); an expense (debit) row into an income category is refused with a message; no row ever has type income and an expense-side category, or type expense (non-refund) and an income-side category.

**TC-CAT-014** Duplicate names and empty names  
Pri: P2 | Level: E | Req: FR-CAT-01 | Data: -  
Steps: create two sub categories with the same name under one parent; same name under different parents; empty name; name of 300 characters; name with only spaces.  
Expect: the documented rule applies (duplicates under one parent refused; same name under different parents allowed or refused consistently); empty/space-only refused; long names handled without breaking layout.

**TC-CAT-015** No separate merge feature: cancel with replacement is the non-destructive merge  
Pri: P2 | Level: E | Req: FR-CAT-05#10, FR-APR-04 | Data: DS-CORE  
Expect: there is no "merge" action; cancelling A with replacement B rolls A into B in reports without rewriting rows; physically moving A's transactions to B is an ordinary bulk classification, and approved rows move only through the explicit "include approved" option with its preview (FR-APR-04).

**TC-CAT-016** (retired 2026-12-16) Re-parent preview with explicit apply to approved  
Pri: P3 | Level: M | Req: FR-APR-04#2 | Data: -  
Expect: retired: re-parenting always applies to all transactions (TC-CAT-004), so there is no separate "apply to approved" step. The id is kept and not reused. FR-APR-04 still governs rule re-apply with "include approved" (TC-APR-010..012).

**TC-CAT-017** Replacement rules and chains  
Pri: P1 | Level: E+I | Req: FR-CAT-05#1 | Data: DS-CORE  
Steps: cancel Fuel with replacement Parking; then cancel Parking with replacement Fuel (cycle), with replacement Fuel's own self, with an income sub category (Salary), with a cancelled category, with "internal transfer", with "unclassified"; then cancel Parking with replacement Groceries.  
Expect: every invalid choice is refused (cycle, self, other kind, cancelled, reserved); the last cancellation is accepted and reports follow the chain Fuel -> Parking -> Groceries to the first active category (Fuel and Parking rows show under Groceries); the ledger shows stored and roll-up categories.

**TC-CAT-018** Reactivation  
Pri: P1 | Level: E | Req: FR-CAT-05#8, FR-CAT-05#7, FR-CAT-05#6 | Data: TC-CAT-010 state  
Steps: reactivate Fuel (preview, confirm); repeat after creating an active sibling named "fuel" under the same parent kind.  
Expect: first: replacement cleared, Fuel rows report under Fuel again (preview before/after per year shown, confirmation needed), the retargeted rule is NOT retargeted back automatically and the dialog offers "restore these rules" (1 rule); second: refused because an active sibling of the same kind has the same name (case-insensitive).

**TC-CAT-019** Rename uniqueness  
Pri: P2 | Level: E | Req: FR-CAT-02#5 | Data: DS-CORE  
Expect: renaming "Fuel" to "parking" (existing sibling of the same kind, case-insensitive) is refused; renaming to a name used by a category of the other kind or a different parent is allowed; no total changes in any case.

**TC-CAT-020** Category changes are audited  
Pri: P1 | Level: I | Req: FR-CAT-05#11, FR-CAT-02#4, NFR-AUD-01 | Data: DS-CORE  
Expect: cancellation (with replacement), replacement change, reactivation, rename, re-parent and deletion each leave an audit entry with who, when, old and new values, optional reason and the number of rows affected where relevant.

## Round 4 (D-076)

**TC-CAT-021** The charity category is identified by a fixed marker, not by its name  
Pri: P0 | Level: I+E | Req: FR-CAT-03#2, FR-CHR-05, D-076 | Data: DS-CHR-A (donation H06 300.00 in Charity / Donations), extra 10  
Steps: read the donated amount for May 2026; rename the charity category to "Giving" (UI and direct request); read donated and remaining again; create a new sub category named "Donations" under another parent and classify a 250.00 expense into it; try to delete the renamed charity category; rename it back.  
Expect: before: donated 300.00, remaining 1,300.00 (required 1,600.00); after the rename: the same figures, the category is still the charity category and still protected (deletion refused, TC-CAT-005); the new "Donations" sub category elsewhere is an ordinary category: donated stays 300.00 and the 250.00 expense is not counted as a donation; renaming back changes nothing; no way exists to point the marker at another category or to remove it.

**TC-CAT-022** The charity category carries no ma'aser flag; a debit never goes to an income-side category; a credit follows the credit rules  
Pri: P0 | Level: I+E | Req: FR-CAT-03#3, FR-IMP-14#3, D-076, D-043 | Data: DS-CHR-A, DS-CHR-B (H11, a 100.00 credit in the charity category)  
Steps: set the ma'aser flag to 1 on the donation H06 (UI and direct request); create or edit a rule targeting the charity category with flag 1; classify a debit (H05 Alpha Market 800.00) into an income-side category (Salary); classify a credit row into the charity category.  
Expect: the flag on a charity-category transaction and on a rule targeting it is refused with a clear message and nothing changes; the debit into an income-side category is refused (TC-CAT-013); the credit into the charity category is accepted and becomes a refund (type expense, refund indicator set) that lowers donated: donated 300.00 - 100.00 = 200.00 with DS-CHR-B (TC-CHR-007).
