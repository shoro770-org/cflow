# Tracker schema: open questions and risks
Status: draft
Date: 2026-12-16
Owner: coordinator

The contract for the structured source of truth behind `docs/risks-and-questions.md` and `docs/risks-and-questions.html`. Those two files are **generated**; do not edit them by hand. Edit the YAML files in this folder and run `python3 scripts/rq.py build`.

## Files

| File | Content |
|------|---------|
| `docs/tracker/questions.yaml` | Open questions (`Q-NNN`). Top-level key `questions:` = list of items. |
| `docs/tracker/risks.yaml` | Risks (`R-NNN`). Top-level key `risks:` = list of items. |
| `docs/risks-and-questions.md` | Generated Markdown view (read-only). |
| `docs/risks-and-questions.html` | Generated single-file answer page (read-only, English). |
| `docs/risks-and-questions-archive.md` | Append-only history. Legacy entries are hand-written and never edited; new ones are appended by `rq.py archive`. |

Resolved, withdrawn and superseded questions leave `questions.yaml` (moved by `rq.py archive`); their IDs are never reused. Risks stay in `risks.yaml` for good (status changes instead).

## Question item

```yaml
- id: Q-026                      # required; next free number via `rq.py next-id question`
  title: Staging copy             # required; 2-6 words
  text: "..."                     # required; the question, as written (legacy text kept verbatim)
  default: "..."                  # recommended default; "" if none
  decider: owner                  # owner | architect | coordinator
  group: cost-security            # owner-material | cost-security | product-default | architect-owned
  bulk_ok: false                  # true only if a blanket "OK" may cover it (default exists, cheap to reverse)
  blocks: ""                      # what it blocks (milestone, task, doc, other Q); "" if nothing
  needed_by: ""                   # milestone id such as M8, or ""
  status: open                    # open | blocked | resolved | withdrawn | superseded
  blocked_by: []                  # list of IDs or short phrases, when status is blocked
  refs: [ADR 0014]                # free list of related ADR / D- / FR- / QA / UX ids
  details: ""                     # optional longer context (was the "Details" entry); multi-line allowed
  raised_by: architect            # role, never a personal name
  raised_on: 2026-12-15           # date, or "" if unknown
  answer:                         # filled only from an owner answer
    value: ""                     # ok | approve | reject | discuss | other | "" (empty = unanswered)
    note: ""                      # required when value is other or discuss
    basis: ""                     # explicit | blanket (see guidelines/owner-communication.md B3)
    date: ""
```

### Groups (the category is a field, never a section)

| group | Meaning | Default for `bulk_ok` |
|-------|---------|-----------------------|
| `owner-material` | Needs samples or a check only the owner can do | false |
| `cost-security` | Money, hosting, security, privacy, data policy; costly or hard to reverse | false |
| `product-default` | Product definition with a recommended default, cheap to reverse | true |
| `architect-owned` | The architect decides; no owner action | n/a (`decider: architect`) |

### Answer vocabulary

| value | Meaning | Becomes |
|-------|---------|---------|
| `ok` | Accept the recommended default as written | resolved with the default |
| `approve` | Approve the proposal as written | resolved |
| `reject` | Do not approve | coordinator follows up; not resolved |
| `discuss` | Needs a conversation first | stays open |
| `other` | Different answer, in `note` | resolved with the note after the coordinator confirms wording |

Only the owner sets `answer`. The coordinator sets `status` to `resolved` and moves the item to the archive together with the decision-log entry (`D-NNN`).

## Risk item

```yaml
- id: R-003
  title: Rule order sensitivity
  text: "..."                      # legacy text verbatim
  status: mitigated-planned        # open | mitigated-planned | mitigated-implemented | accepted
  status_confirmed: false          # true once the owner or coordinator confirmed the status (legacy statuses start false, except ones the text already says are ACCEPTED)
  mitigation: "..."                # what reduces it (from the legacy text)
  next_action: "..."               # the next concrete step, or "none"
  owner_role: architect            # role responsible
  refs: [FR-RUL-10, NFR-AUD-01]
  raised_on: ""                    # date or ""
  last_reviewed: 2026-12-16        # date of the last review
```

Status meaning: `open` = no mitigation yet; `mitigated-planned` = mitigation is written in a requirement or ADR but not built; `mitigated-implemented` = built and tested; `accepted` = the owner accepted the risk.

## Quick-answer block (what the HTML page produces)

Plain text, one item per line, pasted into the chat with the coordinator:

```
# rq-answers v1
Q-026 ok
Q-027 ok blanket
Q-025 other: EU region, ceiling 25 USD per month
Q-040 discuss: want to see Max samples first
```

`blanket` means the answer came from a bulk action. `rq.py apply-answers <file>` parses the block and writes `answer` fields (basis `explicit` unless `blanket`). The coordinator echoes "Approved by blanket: ... Exceptions: ..." (guidelines B3) before anything is accepted.

## Language and data rules

All content is English. No real data (see `docs/CONVENTIONS.md`, sensitive data rule); run `scripts/check-docs-sensitive.sh` before committing. IDs are never changed or reused.
