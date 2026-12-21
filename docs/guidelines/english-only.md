# English-only rule and its check
Status: accepted
Date: 2026-12-17
Owner: coordinator

Every official artifact of the project is written in English: documentation, guidelines, code comments, commit messages, branch names, and the pull request title, description and owner brief. Chat with the owner may use Hebrew; chat is not checked. Decision: D-087.

Hebrew is sometimes the right word (for example ma'aser). The rule therefore does not forbid Hebrew outright: a check finds Hebrew the change adds, shows it with context, and **the owner decides** whether to keep it. Allowed words are kept in a list.

## 1. What is checked

| Source | Checked |
|--------|---------|
| Lines a change adds to any text file (docs, code, comments, scripts, workflows) | yes |
| New files | yes, every line |
| Commit messages of the branch | yes |
| PR title, PR description (including `## Owner brief`), branch name | yes (CI only) |
| Chat with the owner | no |
| Lines that already exist and are not touched | no (the check looks at the change, not the whole repo) |

Exempt paths (`scripts/english-only.config`, owner decision D-087):

- `docs/reference/glossary.md`: the term glossary.
- Hebrew translation files (`**/locales/he.*`, `**/locales/he/**`; provisional until the i18n layout is chosen). **Translation keys are always English**; only the values are Hebrew. Texts are managed as key + translation so they can be translated later.

- Test cases and test data (D-103): `docs/qa/test-cases/**`, `docs/qa/fixtures/**`, `docs/qa/test-data.md`, `e2e/fixtures/**`, `packages/**/test/fixtures/**`, `apps/**/test/fixtures/**`. Real tests compare Israeli text as it appears in imports (for example the payment app name in Hebrew letters, bank and card descriptions), so Hebrew *test strings* are allowed there. Rules: strings are invented or generic merchant and app names, never real transactions, names or account data (`docs/qa/test-data.md` section 1; `scripts/check-docs-sensitive.sh` still runs on these files); the prose around them (descriptions, titles, comments) stays English. Test code files are not exempt: Hebrew in a code comment fails the check, and a test reads its Hebrew strings from a fixture path above.

- Style mockups (D-105): `docs/ux/style-directions/**`, static HTML/CSS with Hebrew UI sample text and invented data only.

There are no other exempt paths (D-087, D-103, D-105). Adding one is an owner decision and goes in the decision log.

## 2. The allowlist

`docs/reference/hebrew-allowlist.txt`: one word or phrase per line, optional `# comment`. Matching is per word, ignores vowel points, and accepts a one-letter prefix (so a prefixed form of ma'aser matches). The Hebrew column of the glossary is allowed automatically. A line passes when every Hebrew word in it is allowed; otherwise the unlisted words are reported.

Adding a word is the owner's decision. A session never adds a word on its own.

## 3. When the check finds Hebrew

**In a session (before you commit).** Run:

```bash
scripts/check-english-only.py
```

It prints each finding with two lines of context before and after. Do not commit yet. Show the owner the findings in chat (in Hebrew, with the context) and ask what to do, per finding:

1. **Translate** (the default): rewrite in English and run the check again.
2. **Allow the term**: it is legitimate and will recur. Add it to the allowlist, and say so in the PR.
3. **Approve once**: keep this specific Hebrew in this PR (CI step below).

Do not decide for the owner and do not keep Hebrew "because it is clearer".

**In a pull request.** The workflow `.github/workflows/english-only.yml` runs on every PR event, posts (and keeps updating) one comment with the findings and context, and fails the check **English-only check** while any finding is open. To let the PR through the owner either:

- asks the session to translate or to add an allowlist word (the check passes on the next push), or
- adds the label **`hebrew-approved`** to the PR. The check then passes for exactly the Hebrew shown in the comment.

The approval is cancelled, and the label removed, when the Hebrew changes (any new or edited Hebrew after the approval), and a label added before a report exists is discarded. A label added by anyone other than the repository owner is ignored and removed. **Sessions never add the label.**

## 4. Making the check mandatory (and how to relax it)

The workflow only reports; GitHub enforces it when it is a required check. One-time setup by the owner:

1. GitHub > the repository > Settings > Branches (or Rulesets) > add a rule for `main`.
2. Turn on "Require status checks to pass before merging".
3. Search for and select **English-only check**.

Ways to allow Hebrew, from narrowest to widest:

| Need | What to do |
|------|------------|
| A recurring term | Add it to `docs/reference/hebrew-allowlist.txt` |
| One PR needs specific Hebrew | The owner adds the `hebrew-approved` label |
| A whole file or folder is legitimately Hebrew | Add `exempt <glob>` to `scripts/english-only.config` and record a decision |
| Stop enforcing (not recommended) | Remove "English-only check" from the required checks in the branch rule; the comment on PRs stays as a warning |

## 5. Hebrew UI text in docs: write the key plus the English (D-135)

Docs never contain the Hebrew text of a screen label, message or button. Write the translation key in code format and the English meaning next to it: `` `nav.rules` (“Classification rules”) ``. Inside a code block or ASCII layout write `{nav.rules} Classification rules`. In an HTML wireframe the text node is `<span data-i18n="nav.rules">Classification rules</span>`; attribute values hold the English only.

- The Hebrew text lives only in the Hebrew locale files: `apps/web/src/i18n/locales/he.json` for keys the app uses, and `he.spec.json` (same folder, with `en.spec.json` for the English) for keys that exist only in a screen spec so far. The spec files are not loaded by the app. When a screen is built, the builder moves the keys it uses into `he.json` and `en.json` (the key may be renamed; update the doc then).
- A new label in a spec: pick a key (`<area>.<name>`, English), add it with its Hebrew and English values to `he.spec.json` and `en.spec.json`, and use `` `key` (“English”) `` in the doc. Reuse an existing key when the Hebrew is already in `he.json`.
- Keys stay English. If a label is gendered or has plural forms, say so in the English text.
- Hebrew still allowed in docs: the glossary and the allowlist (section 2), and the exempt paths in section 1 (including the style mockups).

## 6. Limits

- Only Hebrew letters are detected, not other languages.
- Hebrew that already existed before this check (for example in `docs/ux/`) is reported only when a change adds lines containing it.
- The label is checked against the GitHub user that added it. If sessions act with the owner's own token, that user is the owner, so the "sessions never add the label" rule is a working rule, not a technical block.
- "Translation keys are English" is a convention for now; the check does not read translation files.

## Changelog
- 2026-12-21: Hebrew UI text in docs is written as key plus English; Hebrew only in the locale files (D-135). Existing Hebrew in `docs/ux/**`, the PRD and traceability replaced.
- 2026-12-17: Style mockups path exempt (D-105).
- 2026-12-17: Test cases and test data paths exempt (D-103).
- 2026-12-17: First version (D-087).
