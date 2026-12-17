#!/usr/bin/env python3
"""English-only check: report Hebrew text that a change adds to the repo.

Scans only what the change ADDS (added diff lines, new untracked files, commit
messages, PR text), never the whole repo. Hebrew words on the allowlist are
ignored; paths in scripts/english-only.config are exempt.

Usage:
  scripts/check-english-only.py [--base REF] [--commits] [--context N]
                                [--text LABEL=FILE ...] [--report FILE]
                                [--outputs FILE] [--approved --previous-fp FP]

Exit codes: 0 clean or approved by the owner, 1 Hebrew needs a decision, 2 usage error.
Rules and how to resolve a finding: docs/guidelines/english-only.md
"""
import argparse
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(ROOT, "scripts", "english-only.config")
ALLOWLIST = os.path.join(ROOT, "docs", "reference", "hebrew-allowlist.txt")
GLOSSARY = os.path.join(ROOT, "docs", "reference", "glossary.md")

# Never scanned: the tool itself and its data (they must contain Hebrew).
ALWAYS_EXEMPT = [
    "scripts/check-english-only.py",
    "scripts/english-only.config",
    "docs/reference/hebrew-allowlist.txt",
]

HEBREW = "\u0590-\u05FF\uFB1D-\uFB4F"
TOKEN_RE = re.compile("[%s]+" % HEBREW)
MARKS_RE = re.compile("[\u0591-\u05C7]")  # cantillation and vowel points
PREFIX_LETTERS = "והבלמכש"  # one-letter Hebrew prefixes (and, the, in, to, from, like, that)
MAX_SHOWN = 40
MAX_LINE = 240


def git(*args):
    r = subprocess.run(["git", "-c", "core.quotepath=false", *args], cwd=ROOT,
                       capture_output=True, text=True, encoding="utf-8")
    return r.returncode, r.stdout


def norm(token):
    return MARKS_RE.sub("", token)


def load_allowed():
    words = set()
    if os.path.exists(ALLOWLIST):
        with open(ALLOWLIST, encoding="utf-8") as f:
            for line in f:
                words.update(norm(t) for t in TOKEN_RE.findall(line.split("#", 1)[0]))
    if os.path.exists(GLOSSARY):  # first column of the glossary table
        with open(GLOSSARY, encoding="utf-8") as f:
            for line in f:
                if line.startswith("|"):
                    cells = line.split("|")
                    if len(cells) > 2:
                        words.update(norm(t) for t in TOKEN_RE.findall(cells[1]))
    return words


def is_allowed(token, allowed):
    t = norm(token)
    if t in allowed:
        return True
    for n in (1, 2):  # strip up to two prefix letters: "lama'aser" -> ma'aser
        if len(t) > n + 1 and all(c in PREFIX_LETTERS for c in t[:n]) and t[n:] in allowed:
            return True
    return False


def glob_to_regex(pattern):
    out, i = "", 0
    while i < len(pattern):
        if pattern.startswith("**/", i):
            out += "(?:.*/)?"
            i += 3
        elif pattern.startswith("**", i):
            out += ".*"
            i += 2
        elif pattern[i] == "*":
            out += "[^/]*"
            i += 1
        elif pattern[i] == "?":
            out += "[^/]"
            i += 1
        else:
            out += re.escape(pattern[i])
            i += 1
    return re.compile("^" + out + "$")


def load_exempt():
    patterns = list(ALWAYS_EXEMPT)
    if os.path.exists(CONFIG):
        with open(CONFIG, encoding="utf-8") as f:
            for line in f:
                line = line.split("#", 1)[0].strip()
                if line.startswith("exempt "):
                    patterns.append(line[len("exempt "):].strip())
    return [glob_to_regex(p) for p in patterns]


def added_lines(base):
    """Return {path: [line numbers]} for lines the change adds, plus untracked files."""
    rc, mb = git("merge-base", base, "HEAD")
    if rc != 0:
        for alt in ("main", "origin/main"):
            rc, mb = git("merge-base", alt, "HEAD")
            if rc == 0:
                break
    if rc != 0:
        sys.exit("error: cannot find the base branch (%s); fetch it or pass --base" % base)
    _, diff = git("diff", "-U0", "--no-color", "--no-ext-diff", "--diff-filter=ACMR", mb.strip())
    result, path = {}, None
    for line in diff.splitlines():
        if line.startswith("+++ "):
            path = None if line.endswith("/dev/null") else line[6:]
        elif line.startswith("@@") and path:
            m = re.match(r"@@ -\S+ \+(\d+)(?:,(\d+))? @@", line)
            if m:
                start, count = int(m.group(1)), int(m.group(2) or 1)
                result.setdefault(path, []).extend(range(start, start + count))
    _, untracked = git("ls-files", "--others", "--exclude-standard")
    for p in untracked.splitlines():
        result[p] = None  # None = every line
    return result


def read_lines(path):
    try:
        with open(os.path.join(ROOT, path), encoding="utf-8") as f:
            return f.read().split("\n")
    except (UnicodeDecodeError, OSError):
        return None  # binary or unreadable: skipped


def scan(label, lines, numbers, allowed, ctx, findings):
    for n in (range(1, len(lines) + 1) if numbers is None else sorted(set(numbers))):
        if n - 1 >= len(lines):
            continue
        bad = [t for t in TOKEN_RE.findall(lines[n - 1]) if not is_allowed(t, allowed)]
        if bad:
            lo, hi = max(1, n - ctx), min(len(lines), n + ctx)
            findings.append({
                "label": label, "line": n, "text": lines[n - 1], "bad": bad,
                "context": [(i, lines[i - 1]) for i in range(lo, hi + 1)],
            })


def fingerprint(findings):
    def kind(f):  # commit SHAs change on rebase; keep them out of the fingerprint
        return "commit" if f["label"].startswith("commit ") else f["label"]
    keys = sorted("%s\t%s\t%s" % (kind(f), f["text"].strip(), ",".join(f["bad"])) for f in findings)
    return hashlib.sha256("\n".join(keys).encode("utf-8")).hexdigest()[:12]


def clip(s):
    s = s.rstrip()
    return s if len(s) <= MAX_LINE else s[:MAX_LINE] + " ..."


def render(findings, status, fp):
    out = []
    if status == "clean":
        return "English-only check: ok (no Hebrew added).\n\n<!-- english-only-check fp= status=clean -->"
    if status == "approved":
        out.append("English-only check: Hebrew found, **approved by the owner** (fingerprint `%s`).\n" % fp)
    elif status == "stale":
        out.append("English-only check: the owner's approval no longer applies "
                   "(the Hebrew in this change differs from what was approved, or nothing was reported yet). "
                   "The `hebrew-approved` label was removed; the owner must look again.\n")
    else:
        out.append("English-only check: %d line(s) with Hebrew need a decision.\n" % len(findings))
    for f in findings[:MAX_SHOWN]:
        out.append("### %s:%d" % (f["label"], f["line"]))
        out.append("Hebrew not on the allowlist: %s" % " ".join(dict.fromkeys(f["bad"])))
        out.append("~~~~text")
        for i, text in f["context"]:
            out.append("%s %4d | %s" % (">" if i == f["line"] else " ", i, clip(text)))
        out.append("~~~~\n")
    if len(findings) > MAX_SHOWN:
        out.append("... and %d more line(s) not shown.\n" % (len(findings) - MAX_SHOWN))
    out.append("<!-- english-only-check fp=%s status=%s -->" % (fp, status))
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default="origin/main", help="base branch to diff against (default origin/main)")
    ap.add_argument("--commits", action="store_true", help="also scan commit messages since the base")
    ap.add_argument("--context", type=int, default=2, help="context lines before and after (default 2)")
    ap.add_argument("--text", action="append", default=[], metavar="LABEL=FILE",
                    help="scan a whole text file under a label, e.g. 'PR description=body.txt'")
    ap.add_argument("--report", help="also write the report to this file")
    ap.add_argument("--outputs", help="append status/fingerprint/count as key=value lines (GITHUB_OUTPUT format)")
    ap.add_argument("--approved", action="store_true", help="the owner approved (CI: label present)")
    ap.add_argument("--previous-fp", default="", help="fingerprint of the last report the owner saw")
    a = ap.parse_args()

    allowed, exempt, findings = load_allowed(), load_exempt(), []

    for path, numbers in sorted(added_lines(a.base).items()):
        if any(rx.match(path) for rx in exempt):
            continue
        lines = read_lines(path)
        if lines is not None:
            scan(path, lines, numbers, allowed, a.context, findings)

    for spec in a.text:
        label, _, file = spec.partition("=")
        if not file:
            sys.exit("error: --text needs LABEL=FILE")
        with open(file, encoding="utf-8") as f:
            scan(label, f.read().split("\n"), None, allowed, a.context, findings)

    if a.commits:
        _, mb = git("merge-base", a.base, "HEAD")
        _, log = git("log", "--no-merges", "--format=%h%x1f%B%x1e", mb.strip() + "..HEAD")
        for rec in filter(None, log.split("\x1e")):
            sha, _, body = rec.strip("\n").partition("\x1f")
            scan("commit %s" % sha, body.split("\n"), None, allowed, a.context, findings)

    fp = fingerprint(findings) if findings else ""
    if not findings:
        status = "clean"
    elif a.approved and a.previous_fp and a.previous_fp == fp:
        status = "approved"
    elif a.approved:
        status = "stale"
    else:
        status = "findings"

    report = render(findings, status, fp)
    print(report)
    if a.report:
        with open(a.report, "w", encoding="utf-8") as f:
            f.write(report + "\n")
    if a.outputs:
        with open(a.outputs, "a", encoding="utf-8") as f:
            f.write("status=%s\nfingerprint=%s\ncount=%d\n" % (status, fp, len(findings)))
    sys.exit(0 if status in ("clean", "approved") else 1)


if __name__ == "__main__":
    main()
