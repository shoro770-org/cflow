#!/usr/bin/env python3
"""Lean-testing check for the QA case files (D-089 to D-093, docs/qa/lean-testing-research.md).

Reads docs/qa/test-cases/*.md and docs/qa/id-algorithm-test-vectors.md, checks the case rules and
prints the bloat metrics of lean-testing-research.md section 4.5 as a Markdown report.
Standard library only. Run from anywhere:

    python3 -I docs/qa/tools/check-qa-cases.py                 # report; warn only (exit 0)
    python3 -I docs/qa/tools/check-qa-cases.py --base origin/main --strict
                                                               # errors on cases new since base fail (exit 1)
    python3 -I docs/qa/tools/check-qa-cases.py --report out.md # also write the report to a file

Rules (errors):
  E1 a case has exactly one level (U, I, E or M; D-090)
  E2 a case new since --base has an Anchor line and a New failure line (D-089)
  E3 an absorbed (retired) ID is never defined again as a case (D-091: IDs are never reused)
  E4 every absorbed ID points to a case that exists, directly or through another absorbed ID
  E5 end-to-end journeys (TC-E2E) stay at or under the hard cap of 30 (D-092)
  E6 a case ID is defined once
Warnings:
  W1 an area is above its soft cap (lean-testing-research.md section 3.2)
  W2 an end-to-end (E) case outside journeys.md and outside the non-functional allow-list
  W3 a case without Anchor or New failure (existing cases; new cases are E2)
  W4 P0 share above about 30% (section 3.5)
  W5 an acceptance criterion cited by more than 4 case IDs (section 4.5)
"""
import argparse, collections, glob, os, re, statistics, subprocess, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
QA = os.path.join(ROOT, 'docs', 'qa')
CASE_RE = re.compile(r'(?m)^\*\*(TC-[A-Z0-9]+-\d{3})\*\* ')
HEAD_RE = re.compile(r'^Pri: (P\d) \| Level: ([^|]+?) \| Req: ([^|\n]+?)(?: \| Data: [^\n]*)?\s*$', re.M)
TOKEN_RE = re.compile(r'(?:NFR|FR)-[A-Z0-9]+(?:-\d+)?#\d+')

# Soft caps per area (lean-testing-research.md section 3.2). Areas not listed: no cap.
CAPS = {'IMP': 35, 'CHR': 15, 'RUL': 20, 'MIG': 18, 'ID': 8, 'DASH': 15, 'DATE': 12, 'APR': 12,
        'HIST': 10, 'CAT': 10, 'NEG': 0, 'XC': 4, 'AUD': 5}
E2E_CAP = 30
P0_TARGET = 0.30
AC_MAX = 4
# End-to-end cases allowed outside journeys.md: non-functional jobs (visual, accessibility,
# performance, platform) and conditional cases waiting for a decision.
E_ALLOWED_AREAS = {'I18N', 'PERF', 'PLAT'}
E_ALLOWED_IDS = {'TC-SET-005', 'TC-CHR-035'}


def case_files():
    files = sorted(glob.glob(os.path.join(QA, 'test-cases', '*.md')))
    files.append(os.path.join(QA, 'id-algorithm-test-vectors.md'))
    return [f for f in files if os.path.basename(f) not in ('README.md', 'tag-index.md')]


def parse(texts):
    """texts: {path: content}. Returns (cases, absorbed, duplicates)."""
    cases, absorbed, dup = {}, {}, []
    for path, txt in texts.items():
        parts = CASE_RE.split(txt)
        for i in range(1, len(parts), 2):
            cid, body = parts[i], parts[i + 1]
            m = HEAD_RE.search(body)
            if cid in cases:
                dup.append(cid)
            cases[cid] = {
                'file': os.path.basename(path),
                'pri': m.group(1) if m else '?',
                'level': m.group(2).strip() if m else '?',
                'acs': sorted(set(TOKEN_RE.findall(m.group(3)))) if m else [],
                'anchor': bool(re.search(r'(?m)^Anchor: \S', body)),
                'newfail': bool(re.search(r'(?m)^New failure: \S', body)),
            }
        sec = re.search(r'(?ms)^## Absorbed IDs.*?(?=^## |\Z)', txt)
        if sec:
            for line in sec.group(0).splitlines():
                if not line.startswith('| TC-'):
                    continue
                cols = [c.strip() for c in line.strip().strip('|').split('|')]
                targets = re.findall(r'TC-[A-Z0-9]+-\d{3}', cols[1]) if len(cols) > 1 else []
                for old in re.findall(r'TC-[A-Z0-9]+-\d{3}', cols[0]):
                    absorbed[old] = (targets, os.path.basename(path))
    return cases, absorbed, dup


def base_case_ids(base):
    """Case IDs that exist on the base ref (for 'new since base')."""
    ids = set()
    try:
        out = subprocess.run(['git', '-C', ROOT, 'ls-tree', '-r', '--name-only', base, 'docs/qa'],
                             capture_output=True, text=True, check=True).stdout.split()
    except (subprocess.CalledProcessError, FileNotFoundError):
        return None
    for name in out:
        if name.endswith('.md') and ('test-cases/' in name or name.endswith('id-algorithm-test-vectors.md')):
            txt = subprocess.run(['git', '-C', ROOT, 'show', f'{base}:{name}'],
                                 capture_output=True, text=True).stdout
            ids.update(CASE_RE.findall(txt))
    return ids


def resolves(cid, cases, absorbed, seen=()):
    if cid in cases:
        return True
    if cid in absorbed and cid not in seen:
        return all(resolves(t, cases, absorbed, seen + (cid,)) for t in absorbed[cid][0]) and absorbed[cid][0]
    return False


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--base', help='git ref; cases not present there are "new" (rule E2)')
    ap.add_argument('--strict', action='store_true', help='exit 1 when an error is found')
    ap.add_argument('--report', help='also write the Markdown report to this file')
    a = ap.parse_args()

    texts = {f: open(f, encoding='utf-8').read() for f in case_files()}
    cases, absorbed, dup = parse(texts)
    base_ids = base_case_ids(a.base) if a.base else None
    errors, warns = [], []

    for cid in sorted(set(dup)):
        errors.append(f'E6 {cid} is defined more than once')
    for cid, c in sorted(cases.items()):
        if not re.fullmatch(r'[UIEM]', c['level']):
            errors.append(f'E1 {cid} ({c["file"]}) has level "{c["level"]}"; exactly one of U, I, E, M (D-090)')
        is_new = base_ids is not None and cid not in base_ids
        if not (c['anchor'] and c['newfail']):
            missing = ' and '.join(x for x, ok in (('Anchor', c['anchor']), ('New failure', c['newfail'])) if not ok)
            (errors if is_new else warns).append(
                f'{"E2" if is_new else "W3"} {cid} ({c["file"]}) has no {missing} line (D-089)')
        area = cid.split('-')[1]
        if c['level'] == 'E' and c['file'] != 'journeys.md' and area not in E_ALLOWED_AREAS and cid not in E_ALLOWED_IDS:
            warns.append(f'W2 {cid} ({c["file"]}) is end to end outside the journeys (D-092)')
    for old, (targets, f) in sorted(absorbed.items()):
        if old in cases:
            errors.append(f'E3 {old} is listed as absorbed in {f} but is defined as a case in {cases[old]["file"]}')
        elif not resolves(old, cases, absorbed):
            errors.append(f'E4 {old} (absorbed in {f}) points to {", ".join(targets) or "nothing"}, which is not a case')

    area = collections.Counter(cid.split('-')[1] for cid in cases)
    e2e = area.get('E2E', 0)
    if e2e > E2E_CAP:
        errors.append(f'E5 {e2e} end-to-end journeys; the hard cap is {E2E_CAP} (D-092)')
    for ar, cap in sorted(CAPS.items()):
        if area.get(ar, 0) > cap:
            warns.append(f'W1 area {ar}: {area[ar]} case IDs, soft cap {cap}; justify in the case file or merge')
    p0 = sum(1 for c in cases.values() if c['pri'] == 'P0')
    share = p0 / len(cases) if cases else 0
    if share > P0_TARGET + 0.05:
        warns.append(f'W4 P0 share {share:.0%} ({p0} of {len(cases)}); target about {P0_TARGET:.0%} (section 3.5)')
    per_ac = collections.Counter(t for c in cases.values() for t in c['acs'])
    for ac, n in sorted(per_ac.items(), key=lambda x: -x[1]):
        if n > AC_MAX:
            warns.append(f'W5 {ac} is cited by {n} case IDs (max {AC_MAX}); merge cases that check it at the same level')
    levels = collections.Counter(c['level'] for c in cases.values())
    multi = sum(1 for c in cases.values() if not re.fullmatch(r'[UIEM]', c['level']))

    out = ['## QA case metrics (lean testing, D-089 to D-093)', '']
    out.append('| Metric | Value | Healthy |')
    out.append('|---|---|---|')
    out.append(f'| Case IDs | {len(cases)} | about 240 or fewer |')
    vals = list(per_ac.values()) or [0]
    out.append(f'| Case IDs per cited AC (median / max) | {statistics.median(vals):g} / {max(vals)} | 1 / {AC_MAX} |')
    out.append(f'| P0 share | {share:.0%} ({p0}) | at most about {P0_TARGET:.0%} |')
    out.append(f'| Multi-level cases | {multi} | 0 |')
    out.append(f'| End-to-end journeys | {e2e} | about 20, cap {E2E_CAP} |')
    out.append(f'| Levels | ' + ', '.join(f'{k} {v}' for k, v in sorted(levels.items())) + ' | - |')
    out.append(f'| Absorbed (retired) IDs | {len(absorbed)} | never reused |')
    out.append('')
    out.append('Cases per area (soft cap in brackets): ' + ', '.join(
        f'{k} {v}' + (f' [{CAPS[k]}]' if k in CAPS else '') for k, v in sorted(area.items())) + '.')
    out.append('')
    if errors:
        out.append(f'**Errors ({len(errors)})**')
        out += [f'- {e}' for e in errors]
        out.append('')
    if warns:
        out.append(f'**Warnings ({len(warns)})**')
        out += [f'- {w}' for w in warns]
        out.append('')
    if not errors and not warns:
        out.append('No errors and no warnings.')
    report = '\n'.join(out) + '\n'
    print(report)
    if a.report:
        open(a.report, 'w', encoding='utf-8').write(report)
    return 1 if (a.strict and errors) else 0


if __name__ == '__main__':
    sys.exit(main())
