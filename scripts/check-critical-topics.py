#!/usr/bin/env python3
"""Critical-topics check for pull requests (docs/guidelines/pr-owner-brief.md section 6).

Rules:
  1. A PR that touches a path of scripts/critical-paths.txt needs a "## Critical topics"
     section in its description, placed BEFORE "## Owner brief".
  2. The section names every touched area (AUTH, RULES, HARNESS) and says what changed,
     why it matters and what the owner should verify (one line per area).
  3. The first line of the brief (its level) may not be "No need to look" while an area is touched.
A PR touching nothing passes with or without the section.

Usage:
  check-critical-topics.py --files FILE_LIST --body BODY_FILE [--paths scripts/critical-paths.txt]
  FILE_LIST: one changed path per line.
Exit code 0 = ok, 1 = problem (the reasons are printed).
"""
import argparse, re, sys

def glob_to_re(g):
    out, i = "", 0
    while i < len(g):
        if g.startswith("**/", i): out += "(?:.*/)?"; i += 3
        elif g.startswith("**", i): out += ".*"; i += 2
        elif g[i] == "*": out += "[^/]*"; i += 1
        elif g[i] == "?": out += "[^/]"; i += 1
        else: out += re.escape(g[i]); i += 1
    return re.compile("^" + out + "$")

def load_patterns(path):
    pats = []
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#"): continue
        area, glob = line.split(None, 1)
        pats.append((area, glob_to_re(glob.strip())))
    return pats

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--files", required=True)
    ap.add_argument("--body", required=True)
    ap.add_argument("--paths", default="scripts/critical-paths.txt")
    a = ap.parse_args()
    files = [l.strip() for l in open(a.files, encoding="utf-8") if l.strip()]
    body = re.sub(r"<!--.*?-->", "", open(a.body, encoding="utf-8").read(), flags=re.S)
    touched = {}
    for f in files:
        for area, rx in load_patterns(a.paths):
            if rx.match(f): touched.setdefault(area, []).append(f)
    if not touched:
        print("Critical-topics check: ok (no critical path touched)."); return 0
    problems = []
    m = re.search(r"^##\s+Critical topics\s*$", body, re.I | re.M)
    if not m:
        problems.append('The PR description has no "## Critical topics" section.')
        section = ""
    else:
        rest = body[m.end():]
        n = re.search(r"^##\s", rest, re.M)
        section = rest[: n.start()] if n else rest
        b = re.search(r"^##\s+Owner brief\s*$", body, re.I | re.M)
        if b and b.start() < m.start():
            problems.append('"## Critical topics" must come before "## Owner brief".')
        for area in touched:
            line = [l for l in section.splitlines() if re.search(r"\b%s\b" % area, l)]
            if not line or not any(len(l.split()) >= 8 for l in line):
                problems.append("Critical topics: no explained line for %s (what changed, why it matters, what the owner should verify)." % area)
    ob = re.search(r"^##\s+Owner brief\s*$", body, re.I | re.M)
    first = ""
    if ob:
        first = next((l.strip() for l in body[ob.end():].splitlines() if l.strip()), "")
    if re.match(r"^\W*(\*\*)?\W*no need to look", first, re.I):
        problems.append('The brief says "No need to look" although critical topics are touched; use "Must look" or "Worth a look".')
    print("Critical areas touched:")
    for area, fs in touched.items():
        print("  %s: %s%s" % (area, ", ".join(fs[:4]), " ..." if len(fs) > 4 else ""))
    if problems:
        print("\nCritical-topics check: FAILED")
        for p in problems: print(" - " + p)
        print("\nHow to fix: docs/guidelines/pr-owner-brief.md section 6.")
        return 1
    print("Critical-topics check: ok."); return 0

if __name__ == "__main__":
    sys.exit(main())
