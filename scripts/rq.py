#!/usr/bin/env python3
"""Tracker tool for open questions and risks (contract: docs/tracker/SCHEMA.md).

Usage: python3 scripts/rq.py [--root DIR] [--date YYYY-MM-DD] <command>
Commands: check | next-id question|risk | build [--check] | summary
          | apply-answers FILE|- | archive Q-NNN [--decision D-NNN]...
The root is the repo root (default: parent of this script's folder), or the
RQ_ROOT environment variable, or --root.
"""
import argparse
import datetime
import json
import os
import re
import sys

import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

DECIDERS = ("owner", "architect", "coordinator")
GROUPS = ("owner-material", "cost-security", "product-default", "architect-owned")
Q_STATUS = ("open", "blocked", "resolved", "withdrawn", "superseded")
R_STATUS = ("open", "mitigated-planned", "mitigated-implemented", "accepted")
VALUES = ("ok", "approve", "reject", "discuss", "other")
BASES = ("explicit", "blanket")
NOTE_REQUIRED = ("other", "discuss")
ARCHIVABLE = ("resolved", "withdrawn", "superseded")
ACTIVE = ("open", "blocked")
GROUP_TITLES = {
    "owner-material": "A. Needs owner material or a check",
    "cost-security": "B. Cost, hosting, security and privacy (never covered by a blanket OK)",
    "product-default": "C. Product definitions with a recommended default (blanket OK allowed unless marked)",
    "architect-owned": "D. Architect-owned (no owner action)",
}
Q_ID = re.compile(r"^Q-\d{3,}$")
R_ID = re.compile(r"^R-\d{3,}$")
D_ID = re.compile(r"^D-\d{3,}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class Paths:
    def __init__(self, root):
        self.root = root
        self.questions = os.path.join(root, "docs/tracker/questions.yaml")
        self.risks = os.path.join(root, "docs/tracker/risks.yaml")
        self.changelog = os.path.join(root, "docs/tracker/CHANGELOG-risks.md")
        self.md = os.path.join(root, "docs/risks-and-questions.md")
        self.html = os.path.join(root, "docs/risks-and-questions.html")
        self.archive = os.path.join(root, "docs/risks-and-questions-archive.md")


# ---------------------------------------------------------------- loading

def _norm(v):
    if isinstance(v, (datetime.date, datetime.datetime)):
        return v.isoformat()[:10]
    if isinstance(v, dict):
        return {k: _norm(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_norm(x) for x in v]
    return v


def load_list(path, key):
    with open(path, encoding="utf-8") as f:
        data = yaml.safe_load(f)
    if not isinstance(data, dict) or not isinstance(data.get(key), list):
        raise ValueError("%s: top-level key '%s' (a list) is missing" % (path, key))
    return [_norm(x) for x in data[key]]


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def ans(q):
    a = q.get("answer")
    return a if isinstance(a, dict) else {}


def unanswered(q):
    return not str(ans(q).get("value") or "").strip()


# ------------------------------------------------------------------ check

def check_data(questions, risks):
    problems = []

    def p(i, msg):
        problems.append("%s: %s" % (i, msg))

    seen = set()
    for n, q in enumerate(questions):
        if not isinstance(q, dict):
            p("questions[%d]" % n, "item is not a mapping")
            continue
        i = str(q.get("id", "questions[%d]" % n))
        if not Q_ID.match(i):
            p(i, "bad ID format (expected Q-NNN)")
        if i in seen:
            p(i, "duplicate ID")
        seen.add(i)
        for k in ("title", "text", "decider", "group", "status"):
            if not str(q.get(k) or "").strip():
                p(i, "missing required field '%s'" % k)
        if "default" not in q:
            p(i, "missing field 'default' (use \"\" if none)")
        if not isinstance(q.get("bulk_ok"), bool):
            p(i, "'bulk_ok' must be true or false")
        if q.get("decider") and q["decider"] not in DECIDERS:
            p(i, "decider '%s' not in %s" % (q["decider"], "|".join(DECIDERS)))
        if q.get("group") and q["group"] not in GROUPS:
            p(i, "group '%s' not in %s" % (q["group"], "|".join(GROUPS)))
        if q.get("status") and q["status"] not in Q_STATUS:
            p(i, "status '%s' not in %s" % (q["status"], "|".join(Q_STATUS)))
        if q.get("group") == "architect-owned" and q.get("decider") != "architect":
            p(i, "group architect-owned requires decider architect")
        if q.get("decider") == "architect" and q.get("group") != "architect-owned":
            p(i, "decider architect requires group architect-owned")
        if q.get("group") in ("owner-material", "cost-security") and q.get("bulk_ok") is True:
            p(i, "bulk_ok must be false for group %s" % q["group"])
        if q.get("status") == "blocked" and not q.get("blocked_by"):
            p(i, "status blocked needs a non-empty blocked_by")
        for k in ("blocked_by", "refs"):
            if q.get(k) is not None and not isinstance(q.get(k), list):
                p(i, "'%s' must be a list" % k)
        for k in ("raised_on",):
            v = q.get(k)
            if v and not DATE_RE.match(str(v)):
                p(i, "'%s' must be YYYY-MM-DD or empty" % k)
        a = q.get("answer")
        if a is not None and not isinstance(a, dict):
            p(i, "'answer' must be a mapping")
            a = {}
        a = a or {}
        val = str(a.get("value") or "")
        if val and val not in VALUES:
            p(i, "answer.value '%s' not in %s" % (val, "|".join(VALUES)))
        if val in NOTE_REQUIRED and not str(a.get("note") or "").strip():
            p(i, "answer.note is required for value '%s'" % val)
        if val:
            b = str(a.get("basis") or "")
            if b not in BASES:
                p(i, "answer.basis must be explicit|blanket when answered")
            if b == "blanket" and q.get("bulk_ok") is not True:
                p(i, "blanket answer on an item with bulk_ok false")
            if not DATE_RE.match(str(a.get("date") or "")):
                p(i, "answer.date must be YYYY-MM-DD when answered")
        elif a.get("basis") or a.get("date"):
            p(i, "answer has basis/date but no value")
    seen = set()
    for n, r in enumerate(risks):
        if not isinstance(r, dict):
            p("risks[%d]" % n, "item is not a mapping")
            continue
        i = str(r.get("id", "risks[%d]" % n))
        if not R_ID.match(i):
            p(i, "bad ID format (expected R-NNN)")
        if i in seen:
            p(i, "duplicate ID")
        seen.add(i)
        for k in ("title", "text", "mitigation", "next_action", "owner_role", "last_reviewed"):
            if not str(r.get(k) or "").strip():
                p(i, "missing required field '%s'" % k)
        if r.get("status") not in R_STATUS:
            p(i, "status '%s' not in %s" % (r.get("status"), "|".join(R_STATUS)))
        if not isinstance(r.get("status_confirmed"), bool):
            p(i, "'status_confirmed' must be true or false")
        if r.get("last_reviewed") and not DATE_RE.match(str(r["last_reviewed"])):
            p(i, "last_reviewed must be YYYY-MM-DD")
        if r.get("raised_on") and not DATE_RE.match(str(r["raised_on"])):
            p(i, "raised_on must be YYYY-MM-DD or empty")
        if r.get("refs") is not None and not isinstance(r.get("refs"), list):
            p(i, "'refs' must be a list")
    return problems


def load_all(paths):
    return load_list(paths.questions, "questions"), load_list(paths.risks, "risks")


def cmd_check(paths):
    try:
        qs, rs = load_all(paths)
    except Exception as e:  # missing file, bad YAML
        print("error: %s" % e)
        return 1
    problems = check_data(qs, rs)
    if problems:
        for pr in problems:
            print(pr)
        print("%d problem(s)" % len(problems))
        return 1
    print("ok")
    return 0


# ----------------------------------------------------------------- archive

ARCH_ENTRY = re.compile(r"^- ((?:Q-\d+(?:, )?)+): (RESOLVED|WITHDRAWN|SUPERSEDED)\b")


def archive_ids(paths):
    """(all Q-/R- ids mentioned anywhere, ids with an archive entry line)."""
    text = read(paths.archive) if os.path.exists(paths.archive) else ""
    allids = set(re.findall(r"\b[QR]-\d{3,}\b", text))
    entries = set()
    for line in text.splitlines():
        m = ARCH_ENTRY.match(line)
        if m:
            entries.update(re.findall(r"Q-\d+", m.group(1)))
    return allids, entries


def num(i):
    return int(i.split("-")[1])


def compress(ids):
    ns = sorted({num(i) for i in ids})
    out, k = [], 0
    while k < len(ns):
        j = k
        while j + 1 < len(ns) and ns[j + 1] == ns[j] + 1:
            j += 1
        out.append("Q-%03d" % ns[k] if j - k < 1 else "Q-%03d..Q-%03d" % (ns[k], ns[j]))
        k = j + 1
    return ", ".join(out)


def cmd_next_id(paths, kind):
    prefix = {"question": "Q", "risk": "R"}[kind]
    qs, rs = load_all(paths)
    items = qs if kind == "question" else rs
    allids, _ = archive_ids(paths)
    used = [num(i) for i in allids if i.startswith(prefix + "-")]
    used += [num(str(x["id"])) for x in items if re.match(r"^%s-\d+$" % prefix, str(x.get("id", "")))]
    print("%s-%03d" % (prefix, max(used, default=0) + 1))
    return 0


# ----------------------------------------------------------------- summary

def summary_line(qs, rs):
    act = [q for q in qs if q.get("status") in ACTIVE]
    blocked = [q for q in act if q["status"] == "blocked"]
    need = [q for q in act if q.get("decider") == "owner" and unanswered(q)
            and q.get("group") in ("owner-material", "cost-security")]
    bulk = [q for q in act if q.get("bulk_ok") is True and unanswered(q)]
    arch = [q for q in act if q.get("group") == "architect-owned"]
    rc = {s: sum(1 for r in rs if r.get("status") == s) for s in R_STATUS}
    return ("%d open questions | %d blocked | %d need owner material or cost/security decision | "
            "%d eligible for bulk OK | %d architect-owned | risks: %d open, %d mitigated-planned, "
            "%d mitigated-implemented, %d accepted") % (
        len(act), len(blocked), len(need), len(bulk), len(arch),
        rc["open"], rc["mitigated-planned"], rc["mitigated-implemented"], rc["accepted"])


def cmd_summary(paths):
    qs, rs = load_all(paths)
    print(summary_line(qs, rs))
    return 0


# ---------------------------------------------------------------- markdown

def cell(s):
    s = "" if s is None else str(s)
    s = s.replace("\r", "").replace("|", "\\|")
    return re.sub(r"\s*\n\s*", "<br>", s.strip())


def answer_cell(q):
    a = ans(q)
    v = str(a.get("value") or "")
    if not v:
        return ""
    out = v
    if a.get("note"):
        out += ": " + str(a["note"])
    if a.get("basis"):
        out += " (%s)" % a["basis"]
    return cell(out)


def status_cell(q):
    s = q.get("status", "")
    if s == "blocked":
        bb = q.get("blocked_by") or []
        s += " by " + ", ".join(str(x) for x in bb)
    return cell(s)


def blocks_cell(q):
    parts = []
    if q.get("blocks"):
        parts.append(str(q["blocks"]))
    if q.get("needed_by"):
        parts.append("needed by " + str(q["needed_by"]))
    return cell("; ".join(parts) if parts else "-")


def question_cell(q):
    t = "**%s**" % str(q.get("title", "")).strip()
    txt = str(q.get("text", "")).strip()
    s = t + (": " + txt if txt else "")
    s = cell(s)
    if str(q.get("details") or "").strip():
        s += " [Details](#%s)" % q["id"].lower()
    return s


def read_changelog(paths):
    if not os.path.exists(paths.changelog):
        return []
    return [l.rstrip() for l in read(paths.changelog).splitlines() if l.startswith("- ")]


def read_header_date(paths):
    if os.path.exists(paths.md):
        m = re.search(r"^Date: (\d{4}-\d{2}-\d{2})$", read(paths.md), re.M)
        if m:
            return m.group(1)
    return None


def render_md(qs, rs, changelog, archived_line, date):
    L = []
    a = L.append
    a("# Open questions and risks")
    a("")
    a("Status: accepted")
    a("Date: %s" % date)
    a("Owner: product owner (household finance)")
    a("")
    a("> **GENERATED FILE. Do not edit.** Edit `docs/tracker/questions.yaml` or `docs/tracker/risks.yaml` "
      "(contract: [tracker/SCHEMA.md](tracker/SCHEMA.md)) and run `python3 scripts/rq.py build`.")
    a("")
    a("**" + summary_line(qs, rs) + "**")
    a("")
    a("## How to answer")
    a("")
    a("Open the single-page form [risks-and-questions.html](risks-and-questions.html), pick an answer per question "
      "(or use the bulk actions), and paste the generated answer block into the chat with the coordinator. "
      "You can also write the answers in the chat as lines such as `Q-026 ok` or `Q-025 other: EU region, ceiling 25 USD`. "
      "Answers are only recorded in `docs/tracker/questions.yaml`; this table is a read-only view.")
    a("")
    a("| Answer | Meaning |")
    a("|--------|---------|")
    a("| `ok` | Accept the recommended default as written |")
    a("| `approve` | Approve the proposal as written |")
    a("| `reject` | Do not approve; the coordinator follows up |")
    a("| `discuss` | Needs a conversation first (note required) |")
    a("| `other` | A different answer, written in the note (note required) |")
    a("")
    a("Blanket approval (\"everything else is OK\") covers only items with a recommended default marked `Bulk OK: yes`, "
      "never questions in section B or without a default, and the coordinator echoes the list before anything is accepted "
      "([guidelines/owner-communication.md](guidelines/owner-communication.md) section B3).")
    a("")
    a("Archived IDs (resolved, withdrawn or superseded; history in [risks-and-questions-archive.md](risks-and-questions-archive.md)): %s."
      % (archived_line or "none"))
    a("")
    details = []
    for g in GROUPS:
        rows = sorted((q for q in qs if q.get("group") == g), key=lambda q: str(q.get("id")))
        a("## %s" % GROUP_TITLES[g])
        a("")
        if not rows:
            a("No questions.")
            a("")
            continue
        a("| ID | Status | Question | Recommended default | Blocks / needed by | Bulk OK | Answer |")
        a("|----|--------|----------|---------------------|--------------------|---------|--------|")
        for q in rows:
            a("| %s | %s | %s | %s | %s | %s | %s |" % (
                q["id"], status_cell(q), question_cell(q), cell(q.get("default") or "-"),
                blocks_cell(q), "yes" if q.get("bulk_ok") is True else "no", answer_cell(q)))
            if str(q.get("details") or "").strip():
                details.append(q)
        a("")
    others = [q for q in qs if q.get("group") not in GROUPS]
    if others:
        a("## Questions with an invalid group")
        a("")
        for q in others:
            a("- %s: %s" % (q.get("id"), q.get("title")))
        a("")
    a("## Risks")
    a("")
    a("| ID | Risk | Status | Mitigation | Next action | Owner role | Last reviewed |")
    a("|----|------|--------|------------|-------------|------------|---------------|")
    for r in sorted(rs, key=lambda r: str(r.get("id"))):
        st = str(r.get("status", ""))
        if r.get("status_confirmed") is not True:
            st += " (proposed)"
        a("| %s | %s | %s | %s | %s | %s | %s |" % (
            r["id"], cell("**%s**: %s" % (str(r.get("title", "")).strip(), str(r.get("text", "")).strip())),
            cell(st), cell(r.get("mitigation")), cell(r.get("next_action")),
            cell(r.get("owner_role")), cell(r.get("last_reviewed"))))
    a("")
    if details:
        a("## Details")
        a("")
        a("Context for questions marked with a Details link. The table row is the short form.")
        a("")
        for q in details:
            a('<a id="%s"></a>' % q["id"].lower())
            a("")
            a("### %s: %s" % (q["id"], str(q.get("title", "")).strip()))
            a("")
            a(str(q["details"]).strip())
            a("")
    a("## Changelog")
    for line in changelog:
        a(line)
    return "\n".join(L).rstrip("\n") + "\n"


def render_all(paths, date):
    qs, rs = load_all(paths)
    _, entries = archive_ids(paths)
    md = render_md(qs, rs, read_changelog(paths), compress(entries), date)
    html = None
    try:
        from rq_html import render_html  # noqa: E402
        html = render_html(qs, rs, date)
    except ImportError:
        html = None
    return md, html


def cmd_build(paths, date, check_only):
    if cmd_check(paths) != 0:
        return 1
    if check_only and not date:
        date = read_header_date(paths)
    date = date or datetime.date.today().isoformat()
    md, html = render_all(paths, date)
    if html is None:
        print("note: scripts/rq_html.py not available yet; HTML skipped")
    if check_only:
        bad = []
        if not os.path.exists(paths.md) or read(paths.md) != md:
            bad.append(os.path.relpath(paths.md, paths.root))
        if html is not None and (not os.path.exists(paths.html) or read(paths.html) != html):
            bad.append(os.path.relpath(paths.html, paths.root))
        if bad:
            print("out of date (run `python3 scripts/rq.py build`): " + ", ".join(bad))
            return 1
        print("build is up to date")
        return 0
    write(paths.md, md)
    print("wrote " + paths.md)
    if html is not None:
        write(paths.html, html)
        print("wrote " + paths.html)
    return 0


# ------------------------------------------------------- targeted YAML edit

def ystr(s):
    return json.dumps(str(s), ensure_ascii=False)


ITEM_RE = re.compile(r"^(\s*)-\s+id:\s*(\S+)\s*(#.*)?$")


def find_block(lines, item_id):
    """Return (start, end, item_indent) of the item block, end exclusive."""
    for s, line in enumerate(lines):
        m = ITEM_RE.match(line)
        if m and m.group(2).strip("\"'") == item_id:
            ind = len(m.group(1))
            e = s + 1
            while e < len(lines):
                l = lines[e]
                if l.strip() and (len(l) - len(l.lstrip())) <= ind:
                    break
                e += 1
            return s, e, ind
    return None


def set_answer(lines, item_id, value, note, basis, date):
    blk = find_block(lines, item_id)
    if not blk:
        raise ValueError("%s not found in questions.yaml text" % item_id)
    s, e, ind = blk
    k = " " * (ind + 2)
    new = [k + "answer:",
           "%s  value: %s" % (k, ystr(value)),
           "%s  note: %s" % (k, ystr(note)),
           "%s  basis: %s" % (k, ystr(basis)),
           "%s  date: %s" % (k, ystr(date))]
    # locate existing answer key
    pos = None
    for j in range(s + 1, e):
        if re.match(r"^%sanswer:" % k, lines[j]):
            pos = j
            break
    if pos is not None:
        end = pos + 1
        while end < e and (not lines[end].strip() or (len(lines[end]) - len(lines[end].lstrip())) > len(k)):
            if not lines[end].strip():
                # blank lines belong after the answer block only if followed by more indented text
                nxt = end
                while nxt < e and not lines[nxt].strip():
                    nxt += 1
                if nxt >= e or (len(lines[nxt]) - len(lines[nxt].lstrip())) <= len(k):
                    break
            end += 1
        lines[pos:end] = new
    else:
        ins = e
        while ins > s + 1 and not lines[ins - 1].strip():
            ins -= 1
        lines[ins:ins] = new
    return lines


def remove_item(lines, item_id):
    blk = find_block(lines, item_id)
    if not blk:
        raise ValueError("%s not found in questions.yaml text" % item_id)
    s, e, _ = blk
    del lines[s:e]
    return lines


# ----------------------------------------------------------- apply-answers

LINE_RE = re.compile(r"^(Q-\d{3,})\s+(\w+)(?::\s*(.*?))?(?:\s+(blanket))?\s*$")


def parse_answers(text, by_id):
    errors, items = [], []
    seen = set()
    for n, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        m = LINE_RE.match(line)
        if not m:
            errors.append("line %d: cannot parse '%s'" % (n, line))
            continue
        qid, verb, note, blanket = m.group(1), m.group(2), (m.group(3) or "").strip(), bool(m.group(4))
        if qid not in by_id:
            errors.append("%s: unknown ID (line %d)" % (qid, n))
            continue
        if verb not in VALUES:
            errors.append("%s: unknown verb '%s'" % (qid, verb))
            continue
        if qid in seen:
            errors.append("%s: answered twice" % qid)
            continue
        seen.add(qid)
        if verb in NOTE_REQUIRED and not note:
            errors.append("%s: note required for '%s'" % (qid, verb))
            continue
        if blanket and by_id[qid].get("bulk_ok") is not True:
            errors.append("%s: blanket not allowed (bulk_ok is false)" % qid)
            continue
        if blanket and verb in NOTE_REQUIRED:
            errors.append("%s: blanket cannot be combined with '%s'" % (qid, verb))
            continue
        items.append((qid, verb, note, "blanket" if blanket else "explicit"))
    return items, errors


def cmd_apply_answers(paths, src, date):
    if cmd_check(paths) != 0:
        return 1
    qs, _ = load_all(paths)
    by_id = {q["id"]: q for q in qs}
    text = sys.stdin.read() if src == "-" else read(src)
    items, errors = parse_answers(text, by_id)
    if errors:
        for e in errors:
            print("error: " + e)
        print("nothing written")
        return 1
    date = date or datetime.date.today().isoformat()
    lines = read(paths.questions).split("\n")
    for qid, verb, note, basis in items:
        set_answer(lines, qid, verb, note, basis, date)
    write(paths.questions, "\n".join(lines))
    # verify the edited file still parses and is valid
    qs2, rs2 = load_all(paths)
    probs = check_data(qs2, rs2)
    if probs:
        print("error: edited file is invalid: " + "; ".join(probs))
        return 1
    blanket = [i for i, v, n, b in items if v in ("ok", "approve") and b == "blanket"]
    explicit = [i for i, v, n, b in items if v in ("ok", "approve") and b == "explicit"]
    follow = ["%s (%s%s)" % (i, v, ": " + n if n else "") for i, v, n, b in items if v in ("reject", "discuss", "other")]
    left = sum(1 for q in qs2 if q.get("status") in ACTIVE and unanswered(q))
    print("Approved by blanket: %s. Approved explicitly: %s. Not approved / needs follow-up (reject, discuss, other): %s. Unanswered: %d"
          % (", ".join(blanket) or "none", ", ".join(explicit) or "none", ", ".join(follow) or "none", left))
    return 0


# ----------------------------------------------------------------- archive

def cmd_archive(paths, qids, decisions, date):
    if cmd_check(paths) != 0:
        return 1
    qs, _ = load_all(paths)
    by_id = {q["id"]: q for q in qs}
    date = date or datetime.date.today().isoformat()
    errors = []
    for d in decisions:
        if not D_ID.match(d):
            errors.append("%s: bad decision ID (expected D-NNN)" % d)
    entries = []
    for qid in qids:
        q = by_id.get(qid)
        if not q:
            errors.append("%s: unknown ID" % qid)
            continue
        st = q.get("status")
        if st not in ARCHIVABLE:
            errors.append("%s: status is '%s'; only resolved|withdrawn|superseded can be archived" % (qid, st))
            continue
        if st == "resolved":
            if not decisions:
                errors.append("%s: resolved needs --decision D-NNN" % qid)
            if unanswered(q):
                errors.append("%s: resolved but answer.value is empty" % qid)
        a = ans(q)
        body = str(a.get("note") or "").strip() or str(q.get("default") or "").strip()
        body = "%s: %s" % (str(q.get("title")).strip(), body) if body else str(q.get("title")).strip()
        body = re.sub(r"\s*\n\s*", " ", body)
        dec = " (%s)" % ", ".join(decisions) if decisions else ""
        entries.append((qid, "- %s: %s %s%s: %s" % (qid, st.upper(), date, dec, body)))
    if errors:
        for e in errors:
            print("error: " + e)
        print("nothing changed")
        return 1
    arch = read(paths.archive).split("\n")
    last = None
    for i, l in enumerate(arch):
        if ARCH_ENTRY.match(l) or re.match(r"^- Q-\d+:", l):
            last = i
    if last is None:
        print("error: no existing archive entry list found in archive file")
        return 1
    for k, (qid, line) in enumerate(entries):
        arch.insert(last + 1 + k, line)
    lines = read(paths.questions).split("\n")
    for qid, _ in entries:
        remove_item(lines, qid)
    write(paths.archive, "\n".join(arch))
    write(paths.questions, "\n".join(lines))
    print("archived: " + ", ".join(q for q, _ in entries))
    return cmd_build(paths, date, False)


# -------------------------------------------------------------------- main

def main(argv=None):
    ap = argparse.ArgumentParser(prog="rq.py", description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=os.environ.get("RQ_ROOT") or os.path.dirname(HERE))
    ap.add_argument("--date", default=None, help="YYYY-MM-DD (default today)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("check")
    s = sub.add_parser("next-id")
    s.add_argument("kind", choices=["question", "risk"])
    s = sub.add_parser("build")
    s.add_argument("--check", action="store_true")
    sub.add_parser("summary")
    s = sub.add_parser("apply-answers")
    s.add_argument("file")
    s = sub.add_parser("archive")
    s.add_argument("ids", nargs="+")
    s.add_argument("--decision", action="append", default=[])
    argv = list(sys.argv[1:] if argv is None else argv)
    glob = []  # allow --root/--date after the command too
    for opt in ("--root", "--date"):
        while opt in argv:
            k = argv.index(opt)
            glob += argv[k:k + 2]
            del argv[k:k + 2]
    args = ap.parse_args(glob + argv)
    if args.date and not DATE_RE.match(args.date):
        ap.error("--date must be YYYY-MM-DD")
    paths = Paths(os.path.abspath(args.root))
    try:
        if args.cmd == "check":
            return cmd_check(paths)
        if args.cmd == "next-id":
            return cmd_next_id(paths, args.kind)
        if args.cmd == "build":
            return cmd_build(paths, args.date, args.check)
        if args.cmd == "summary":
            return cmd_summary(paths)
        if args.cmd == "apply-answers":
            return cmd_apply_answers(paths, args.file, args.date)
        if args.cmd == "archive":
            return cmd_archive(paths, args.ids, args.decision, args.date)
    except (OSError, ValueError, yaml.YAMLError) as e:
        print("error: %s" % e)
        return 1
    return 2


if __name__ == "__main__":
    sys.exit(main())
