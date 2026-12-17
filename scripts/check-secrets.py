#!/usr/bin/env python3
"""Secret scan (F-01): fails when a tracked file contains something that looks like a credential.

Scans the files tracked by git (or the files changed against --base). Placeholders in
`.env.example` and lines marked `secret-scan-ok` are allowed. Prints file and line, never the value.
"""
import argparse
import re
import subprocess
import sys

PATTERNS = {
    "age secret key": re.compile(r"\bAGE-SECRET-KEY-1[A-Z0-9]{20,}\b"),
    "private key block": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    "AWS access key id": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "GitHub token": re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b"),
    "Google OAuth client secret": re.compile(r"\bGOCSPX-[A-Za-z0-9_-]{20,}\b"),
    "Slack token": re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}\b"),
    "Anthropic or OpenAI style key": re.compile(r"\bsk-[A-Za-z0-9_-]{32,}\b"),
    "database URL with a password": re.compile(
        r"\bpostgres(?:ql)?://[^:/\s]+:(?!cflow@|cflow\b|password\b|\$|<|\{)[^@\s]{6,}@(?!localhost|127\.0\.0\.1|postgres\b|db\b)"
    ),
}
SKIP_SUFFIXES = (".png", ".jpg", ".jpeg", ".gif", ".ico", ".woff", ".woff2", ".lock", ".yaml.lock")
SKIP_FILES = {"pnpm-lock.yaml", "scripts/check-secrets.py"}


def tracked_files(base):
    if base:
        cmd = ["git", "diff", "--name-only", "--diff-filter=d", f"{base}...HEAD"]
    else:
        cmd = ["git", "ls-files"]
    out = subprocess.run(cmd, check=True, capture_output=True, text=True).stdout
    return [f for f in out.splitlines() if f]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", help="only scan files changed against this ref")
    args = parser.parse_args()
    findings = []
    for path in tracked_files(args.base):
        if path in SKIP_FILES or path.lower().endswith(SKIP_SUFFIXES):
            continue
        try:
            with open(path, encoding="utf-8") as handle:
                lines = handle.read().splitlines()
        except (OSError, UnicodeDecodeError):
            continue
        for number, line in enumerate(lines, 1):
            if "secret-scan-ok" in line:
                continue
            for name, pattern in PATTERNS.items():
                if pattern.search(line):
                    findings.append(f"{path}:{number}: looks like a {name}")
    if findings:
        print("Possible secrets found (values not shown):")
        print("\n".join(f"  {f}" for f in findings))
        return 1
    print("secrets: ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
