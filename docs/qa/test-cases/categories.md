# Test cases: categories (TC-CAT)

Status: draft
Date: 2026-12-15
Owner: QA lead

**TC-CAT-001** A sub category has exactly one parent; every transaction references an existing sub category  
Pri: P0 | Level: I | Req: FR-CAT-01#1 | Data: DS-CORE  
Expect: attempts to create a sub category with no parent or two parents are refused; after loading DS-CORE and after every import, no transaction references a missing, deleted or parent-level category; income categories use the same parent/sub structure.

**TC-CAT-002** Add and rename categories [BLOCKED: category delete/rename redesign, owner 2026-12-16 d; the add part is firm]  
Pri: P1 | Level: E | Req: FR-MGT-01#1, D-032 | Data: DS-CORE  
Steps: add parent "Pets" with sub "Vet"; rename sub "Groceries" to "Supermarket"; rename parent "Food" to "Meals".  
Expect: changes appear in the dashboard, ledger, filters and charts immediately (no restart); totals unchanged (Groceries 2,396.15 under the new name; Food 2,576.15 under "Meals"); stored rows reference categories by identity, not by name (an old name no longer exists anywhere).

**TC-CAT-003** Re-parenting applies to ALL transactions of the sub category  
Pri: P0 | Level: E+I | Req: FR-CAT-02#1, FR-DASH-01 | Data: DS-CORE, none approved  
Steps: re-parent sub "Pharmacy" from Health to Food.  
Expect: for the whole year Health total 0.00 (no rows left), Food 2,576.15 + 110.00 = 2,686.15; each Pharmacy row (C04, C15, C30) groups under Food; grand total unchanged 5,643.15; the matrix and charts follow; a sub category is never shown under two parents.

**TC-CAT-004** Re-parenting also moves approved transactions (owner decision 2026-12-16 c)  
Pri: P0 | Level: E+I | Req: FR-CAT-02#1, FR-APR-03 | Data: DS-CORE with C04 (Pharmacy 85.00, 2026-01) approved, C30 unapproved  
Steps: re-parent Pharmacy from Health to Food (the confirmation states the effect size, FR-MGT-06).  
Expect: ALL Pharmacy rows including the approved C04 now sit under Food; Health 0.00, Food 2,686.15; C04 stays approved with its category unchanged (only its parent grouping changed); no split parent exists; the audit records the re-parent once with the number of rows affected (3). This supersedes the PRD wording of D-032 and FR-APR-03#2 ("approved keep the stored parent"), which must be amended (QR-01 resolved by the owner).

**TC-CAT-005** Reserved categories cannot be deleted  
Pri: P0 | Level: E+I | Req: FR-CAT-03#1 | Data: fresh store  
Steps: try to delete "unclassified", "internal transfer" and the charity category (UI and direct request).  
Expect: each refused with a message; categories still present; transactions and rules unaffected.

**TC-CAT-006** Internal transfers excluded from totals, charity base and charts  
Pri: P0 | Level: E+I | Req: FR-CAT-04#1, BR-08 | Data: DS-CORE, DS-CHR-A  
Expect: no total, chart value, cash-flow figure or charity base includes internal-transfer rows (DS-CORE C08, C21; DS-CHR-A H07..H09); see TC-DASH-004, TC-CHR-004.

**TC-CAT-007** Internal transfers remain visible and filterable in the ledger  
Pri: P1 | Level: E | Req: FR-CAT-04, FR-XC-01#1 | Data: DS-CORE  
Expect: filter category = Internal transfer returns C08 and C21 (total shown for the filtered set: 2,185.75, labelled as excluded from income/expense totals); they are sortable like any row.

**TC-CAT-008** Card-bill debit plus itemized rows: only itemized rows count  
Pri: P0 | Level: E+I | Req: FR-CAT-04#1 | Data: DS-CORE (C08 1,185.75 vs C02, C03, C04, C07, C09)  
Expect: January expenses 2,085.75 include the itemized card rows once; if the bank debit were also counted the total would be 3,271.50. Removing the "internal transfer" classification from C08 (making it an expense) raises January expenses by exactly 1,185.75 (demonstrates the rule is what excludes it).

**TC-CAT-009** Transfer between own accounts: both legs excluded  
Pri: P1 | Level: I | Req: FR-CAT-04, BR-18 | Data: DS-CORE C21 (debit 1,000.00 from disc-main) plus a matching credit "Transfer from own savings" 1,000.00 on poal-main classified internal transfer (income list rule 4)  
Expect: neither leg changes income, expenses, net, charity base or charts; both are visible in the ledger.

**TC-CAT-010** Safe delete: usage counts and one-step reassign [BLOCKED: category delete/rename redesign, owner 2026-12-16 d]  
Pri: P0 | Level: E+I | Req: FR-CAT-05#1 | Data: DS-CORE + ds-rules  
Steps: try to delete sub "Fuel" (used by C03, C14 and rule 10).  
Expect: refused; the dialog says 2 transactions and 1 rule use it; choosing "reassign to Transport/Parking" and confirming reassigns both rows and the rule in one step and deletes "Fuel"; totals: Parking 40.00 + 250.00 + 240.00 = 530.00 for the year (Transport parent unchanged at 530.00); rows become manual or keep their source according to the design (assert the documented behavior); audit entries exist. Approved rows among them: see TC-APR-021.

**TC-CAT-011** Deleting an unused category [BLOCKED: category delete/rename redesign, owner 2026-12-16 d]  
Pri: P2 | Level: E | Req: FR-CAT-05, FR-MGT-06#1 | Data: a new category "Pets/Vet" with no usage  
Expect: deletion succeeds after a confirmation that states 0 transactions and 0 rules affected.

**TC-CAT-012** Reserved categories cannot be renamed into collision or changed in kind [BLOCKED: category delete/rename redesign, owner 2026-12-16 d]  
Pri: P1 | Level: E+I | Req: FR-CAT-03 [QR-11] | Data: fresh store  
Steps: rename the charity category; re-parent "internal transfer"; change the kind of "unclassified".  
Expect: the behavior is the documented one (rename allowed with identity kept, or refused); in every case the system still recognizes the charity category by identity: after renaming it to "Giving", donated is still computed from it (DS-CHR-A donated 300.00) and no other category named "Charity" is mistaken for it.

**TC-CAT-013** Transaction type versus category kind  
Pri: P0 | Level: I | Req: FR-CAT-01, FR-IMP-14#3 [QR-11] | Data: DS-CORE  
Steps: classify an income-type row (C01 salary) into an expense category via the UI and API; classify an expense row (C02) into an income category.  
Expect: the documented rule: income row into an expense category -> becomes a refund (type expense) only for credit rows (FR-IMP-14); an expense (debit) row into an income category is refused with a message; no row ever has type income and an expense-side category, or type expense (non-refund) and an income-side category.

**TC-CAT-014** Duplicate names and empty names  
Pri: P2 | Level: E | Req: FR-CAT-01 | Data: -  
Steps: create two sub categories with the same name under one parent; same name under different parents; empty name; name of 300 characters; name with only spaces.  
Expect: the documented rule applies (duplicates under one parent refused; same name under different parents allowed or refused consistently); empty/space-only refused; long names handled without breaking layout.

**TC-CAT-015** Merge categories (referenced by FR-APR-03) [BLOCKED: category delete/rename redesign, owner 2026-12-16 d]  
Pri: P2 | Level: E | Req: FR-APR-03 [QR-27] | Data: DS-CORE  
Expect: FR-APR-03 mentions "merge", FR-CAT/FR-MGT define no merge feature. If merge exists it follows the delete-with-reassign and approved-row rules (TC-CAT-010, TC-APR-021); if it does not exist the case is closed as "not applicable" by an owner decision.

**TC-CAT-016** (retired 2026-12-16) Re-parent preview with explicit apply to approved  
Pri: P3 | Level: M | Req: FR-APR-04#2 | Data: -  
Expect: retired: re-parenting always applies to all transactions (TC-CAT-004), so there is no separate "apply to approved" step. The id is kept and not reused. FR-APR-04 still governs rule re-apply with "include approved" (TC-APR-010..012).
