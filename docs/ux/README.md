# cflow UX documents

Status: draft
Date: 2026-12-16
Owner: UX designer

Index of the UX design for V1 (all drafts; the PRD stays the source of truth).

Screen text is written as a translation key plus the English meaning, for example `nav.rules` (“Classification rules”); the Hebrew text lives only in the locale files (`apps/web/src/i18n/locales/he.json`, `he.spec.json`). Rules: `../guidelines/english-only.md` section 5 (D-135).

| Doc | Purpose |
|---|---|
| [ux-overview.md](ux-overview.md) | Users and jobs, design principles as rules, tone of voice, accessibility, RTL rules, personality slots, key UX decisions (UXD-nn) |
| [information-architecture.md](information-architecture.md) | Navigation map, area names (Hebrew + English), end-to-end user journeys |
| [screens/](screens/) | One spec per screen or flow: [dashboard](screens/dashboard.md), [transactions](screens/transactions.md), [work-queue](screens/work-queue.md), [import](screens/import.md), [import-history-undo](screens/import-history-undo.md), [rules](screens/rules.md), [categories](screens/categories.md), [settings](screens/settings.md), [cash-flow](screens/cash-flow.md), [charity](screens/charity.md), [approval](screens/approval.md), [migration](screens/migration.md), [provider-templates](screens/provider-templates.md), [global-patterns](screens/global-patterns.md) |
| [visual-direction.md](visual-direction.md) | Three style directions, recommendation, design tokens (light and dark), typography, charts |
| [style-direction-review.md](style-direction-review.md) | Visual-direction choice: first component set, four style directions compared, questions for the owner |
| [style-directions/index.html](style-directions/index.html) | Static mockups of four style directions (A-D), five pages each; A (chosen, D-106) also has rules, categories, settings, charity, cash flow, approval, migration and import history, invented data, Hebrew UI text (D-105), light/dark |
| [wireframes/index.html](wireframes/index.html) | Static low-fidelity wireframes (open in a browser; RTL/LTR and light/dark toggles; fake data) |
| [open-questions.md](open-questions.md) | UX open questions for the owner (Q-UX-nn and shared Q-nnn; one question, one file) |

Interactive prototype of the dashboard and transactions list (private link, owner access only): https://claude.ai/artifact/PpwGE752gKkpikZdtYUnk8

## Changelog
- 2026-12-17: Direction A mockups extended to the remaining screens (style-direction-review.md section 5).
- 2026-12-17: Added style-direction-review.md and style-directions/ mockups (four directions).
- 2026-12-15: Initial index (UX designer).
- 2026-12-16: open-questions.md row updated (decentralized questions model).
