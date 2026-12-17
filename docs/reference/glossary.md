# Proposed glossary rows

Status: accepted
Date: 2026-12-16
Owner: product owner (household finance)

| Hebrew term | Transliteration | English meaning | Where used |
|---|---|---|---|
| מעשר | ma'aser | Charity obligation of 10% of the base | PRD 4.5, 5 |
| חומש | chomesh | Extra charity percentage, additional to the 10% ma'aser (configurable; currently 10, so total required is 20% of the base) | PRD 4.5 |
| דגל מעשר | degel ma'aser | The ma'aser flag on a transaction (chargeable income or deductible expense) | PRD 4.5 |
| בסיס מעשר | basis ma'aser | Base: flagged income minus flagged expenses | PRD 4.5 |
| צדקה | tzedaka | Charity; also the charity category | PRD 4.5 |
| קטגוריית אב / תת קטגוריה | kategoriyat av / tat-kategoriya | Parent category / sub category | PRD 4.3 |
| כלל סיווג | klal sivug | Classification rule: keyword to category and flag | PRD 4.4 |
| לא מסווג | lo mesuvag | "unclassified" default category | PRD 4.4 |
| העברה פנימית | haavara pnimit | Internal transfer: a transfer between the household's own accounts (e.g. from one bank account to another) is neither income nor expense, just money moving within the household's money. The bank-side debit that pays a credit-card bill is likewise not an expense, because the card's itemized statement already lists the real expenses; counting both would double count. Marked "internal transfer" and excluded from totals so cash flow stays correct. | PRD 4.3, FR-CAT-04 |
| בנק / כרטיס אשראי | bank / kartis ashrai | Bank account / credit card (provider type) | PRD 4.2 |
| דיסקונט | Discount | Bank provider | PRD 4.2 |
| פועלי אגודת ישראל | Poalei Agudat Israel | Bank provider | PRD 4.2 |
| כאל / ישראכרט / מקס | Cal / Isracard / Max | Card providers | PRD 4.2 |
| ביט / פייבוקס | bit / paybox | Payment apps; their transfers are deliberately left unclassified | PRD 4.4 |
| טביעת אצבע | tvi'at etzba | Retired term (formerly "fingerprint = date + amount + description"). Duplicates are now recognized by the deterministic transaction ID of FR-IMP-12 (D-049) | PRD FR-IMP-12 |
| יתרת מעשר מצטברת | yitrat ma'aser mitztaberet | Cumulative charity balance: over/under-donation carried forward across periods and years | PRD FR-CHR-10 |
| נותר לתרומה | notar letrumah | Remaining to donate = total required (ma'aser + extra) minus total donated | PRD FR-CHR-04 |
| זיכוי / החזר | zikui / hachzer | Credit or refund on the expense side: negative expense (net expense), not income | PRD FR-IMP-08, BR-19 |
| אצווה / ייבוא | tzavta (import batch) | The set of transactions created by one import; referenced by each transaction | PRD FR-IMP-10 |
| מספר הופעה | mispar hofaa (occurrence number) | Sequence number distinguishing otherwise identical rows when building a transaction ID | PRD FR-IMP-12 |
| זיכוי | zikui | Credit/refund wording on a bank line: a refund, i.e. negative expense (e.g. a fee refund), never income | PRD FR-IMP-14, BR-24 |
| זכות | zchut | Plain credit/deposit line with no refund wording: income | PRD FR-IMP-14 |
| יתרת פתיחה | yitrat ptichah | Opening balance: optional manual starting balance per bank account/card (and charity balance); default zero | PRD FR-SET-06, FR-CHR-10 |
| ביטול ייבוא | bitul yibu | Undo of an import: removes the whole import batch after warning and confirmation | PRD FR-IMP-13 |
| מאושר | meushar (approved) | Transaction state meaning the user reviewed and confirmed its classification; protected from rule/category/settings changes unless the user explicitly chooses | PRD FR-APR |
| תאריך אפקטיבי / תאריך תזרים | taarich efektivi / taarich tazrim (effective date) | Optional user override of a transaction's date for cash-flow views; the original date is always kept | PRD FR-DATE |
| בסיס תאריך | basis taarich (date basis) | Selector for filters, sorting and grouping: original date or effective date | PRD FR-DATE-04 |
| תזרים מזומנים | tazrim mezumanim (cash flow) | Money coming in and going out per period, viewed on the effective date | PRD FR-DASH-10 |
| רשות | reshut (optional) | Marks a field that may be left empty, such as the reason for overriding an automatic category | PRD FR-RUL-11 |
| סיבה / סיבת ביטול | siba / sibat bitul (reason) | Free-text reason recorded with an undone import, an effective-date change or a category override | PRD FR-IMP-13, FR-DATE-01, FR-RUL-11 |
| תאריך רכישה / תאריך חיוב | taarich rechisha / taarich chiyuv | Purchase date / billing date of a card transaction; the transaction date is the purchase date | PRD FR-IMP-03, D-047 |
| תשלומים | tashlumim (installments) | Installment payments of one card deal; each installment is its own transaction with its own number n of N, dated by the purchase date, with the billing date as its automatic effective date | PRD FR-IMP-03, FR-DATE-08, D-059 |
| מילה שלמה | milah shlema (whole word) | A rule matching mode: the keyword matches only when it is not part of a longer word (used by the payment-app rule: "orbit" does not match "bit") | PRD FR-RUL-02, FR-RUL-04, D-062 |

## PR owner brief levels (used in chat only; the PR itself is English)

| Hebrew term | Transliteration | English meaning | Where used |
|---|---|---|---|
| אין צורך להסתכל | ein tzorech lehistakel | Attention level: nothing critical or important in the PR | guidelines/pr-owner-brief.md section 4 |
| כדאי להסתכל | kedai lehistakel | Attention level: important items, none blocking | guidelines/pr-owner-brief.md section 4 |
| חובה להסתכל | chova lehistakel | Attention level: the owner's decision or approval is needed, or the risk is high | guidelines/pr-owner-brief.md section 4 |
