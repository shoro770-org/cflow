import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
RQ = os.path.join(HERE, "rq.py")

QUESTIONS = """\
questions:
  # a comment that must survive
  - id: Q-007
    title: Samples
    text: "Provider samples"
    default: "Owner supplies"
    decider: owner
    group: owner-material
    bulk_ok: false
    blocks: ""
    needed_by: ""
    status: open
    blocked_by: []
    refs: []
    details: ""
    raised_by: architect
    raised_on: 2026-12-15
    answer:
      value: ""
      note: ""
      basis: ""
      date: ""

  - id: Q-026
    title: Staging copy
    text: "Staging with invented data"
    default: "Yes"
    decider: owner
    group: product-default
    bulk_ok: true
    status: open
    answer:
      value: ""
      note: ""
      basis: ""
      date: ""
  # between items
  - id: Q-027
    title: Authenticator
    text: "Authenticator code at login"
    default: "Yes"
    decider: owner
    group: product-default
    bulk_ok: true
    status: open
    details: |
      Longer context
      on two lines | with a pipe
  - id: Q-039
    title: Display
    text: "Display of amounts"
    default: "Exact"
    decider: architect
    group: architect-owned
    bulk_ok: false
    status: resolved
    answer:
      value: ok
      note: ""
      basis: explicit
      date: 2026-12-16
"""

RISKS = """\
risks:
  - id: R-001
    title: Rule order
    text: "Order matters"
    status: mitigated-planned
    status_confirmed: false
    mitigation: "Spec"
    next_action: "none"
    owner_role: architect
    refs: []
    raised_on: ""
    last_reviewed: 2026-12-16
"""

ARCHIVE = """\
# Questions archive

## Resolved, withdrawn and superseded questions
- Q-001, Q-002: RESOLVED 2026-12-15 (D-002).
- Q-004: RESOLVED 2026-12-15 (D-020): text.

Partly resolved questions stay: Q-012 and R-050 mention.

## Changelog
- 2026-12-16: Created.
"""

CHANGELOG = "# Changelog\n\n- 2026-12-16: first line\n"


def run(root, *args, stdin=None):
    p = subprocess.run([sys.executable, RQ, "--root", root] + list(args),
                       capture_output=True, text=True, input=stdin)
    return p.returncode, p.stdout + p.stderr


class Base(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.root, "docs/tracker"))
        self.q = os.path.join(self.root, "docs/tracker/questions.yaml")
        self.r = os.path.join(self.root, "docs/tracker/risks.yaml")
        self.arch = os.path.join(self.root, "docs/risks-and-questions-archive.md")
        for path, text in ((self.q, QUESTIONS), (self.r, RISKS), (self.arch, ARCHIVE),
                           (os.path.join(self.root, "docs/tracker/CHANGELOG-risks.md"), CHANGELOG)):
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)

    def tearDown(self):
        shutil.rmtree(self.root)

    def rd(self, path):
        with open(path, encoding="utf-8") as f:
            return f.read()

    def edit(self, old, new):
        self.write(self.q, self.rd(self.q).replace(old, new, 1))

    def write(self, path, text):
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)


class CheckTests(Base):
    def test_clean(self):
        code, out = run(self.root, "check")
        self.assertEqual((code, out.strip()), (0, "ok"), out)

    def test_duplicate_and_bad_id(self):
        self.edit("id: Q-026", "id: Q-007")
        self.edit("id: Q-027", "id: Q-27")
        code, out = run(self.root, "check")
        self.assertEqual(code, 1)
        self.assertIn("Q-007: duplicate ID", out)
        self.assertIn("Q-27: bad ID format", out)

    def test_enum_and_consistency(self):
        self.edit("decider: architect\n", "decider: owner\n")
        self.edit("bulk_ok: true\n    status: open\n    answer", "bulk_ok: true\n    status: bogus\n    answer")
        code, out = run(self.root, "check")
        self.assertEqual(code, 1)
        self.assertIn("Q-039: group architect-owned requires decider architect", out)
        self.assertIn("Q-026: status 'bogus'", out)

    def test_bulk_ok_on_protected_group(self):
        self.edit("group: owner-material\n    bulk_ok: false", "group: owner-material\n    bulk_ok: true")
        code, out = run(self.root, "check")
        self.assertEqual(code, 1)
        self.assertIn("Q-007: bulk_ok must be false for group owner-material", out)

    def test_blocked_needs_blocked_by(self):
        self.edit("status: open\n    blocked_by: []", "status: blocked\n    blocked_by: []")
        code, out = run(self.root, "check")
        self.assertIn("Q-007: status blocked needs", out)
        self.assertEqual(code, 1)

    def test_answer_rules(self):
        self.edit('value: ""\n      note: ""\n      basis: ""\n      date: ""\n\n  - id: Q-026',
                  'value: other\n      note: ""\n      basis: explicit\n      date: 2026-12-16\n\n  - id: Q-026')
        self.edit("value: ok", "value: maybe")
        code, out = run(self.root, "check")
        self.assertIn("Q-007: answer.note is required for value 'other'", out)
        self.assertIn("Q-039: answer.value 'maybe'", out)
        self.assertEqual(code, 1)

    def test_risk_status(self):
        self.write(self.r, RISKS.replace("mitigated-planned", "done"))
        code, out = run(self.root, "check")
        self.assertIn("R-001: status 'done'", out)
        self.assertEqual(code, 1)


class NextIdTests(Base):
    def test_uses_archive_and_yaml(self):
        code, out = run(self.root, "next-id", "question")
        self.assertEqual(out.strip(), "Q-040")  # Q-039 in yaml
        self.edit("id: Q-039", "id: Q-010")
        self.write(self.arch, self.rd(self.arch) + "\n- Q-099: WITHDRAWN 2026-12-16: x\n")
        code, out = run(self.root, "next-id", "question")
        self.assertEqual(out.strip(), "Q-100")  # archive id never reused

    def test_risk_considers_archive_mentions(self):
        code, out = run(self.root, "next-id", "risk")
        self.assertEqual(out.strip(), "R-051")


class ApplyTests(Base):
    def apply(self, block, *extra):
        return run(self.root, "--date", "2026-12-17", "apply-answers", "-", *extra, stdin=block)

    def test_valid(self):
        code, out = self.apply("# rq-answers v1\nQ-026 ok blanket\nQ-007 other: EU, 25 USD\nQ-027 approve\n")
        self.assertEqual(code, 0, out)
        self.assertIn("Approved by blanket: Q-026.", out)
        self.assertIn("Approved explicitly: Q-027.", out)
        self.assertIn("(reject, discuss, other): Q-007 (other: EU, 25 USD).", out)
        self.assertIn("Unanswered: 0", out)
        text = self.rd(self.q)
        self.assertIn("# a comment that must survive", text)
        self.assertIn("# between items", text)
        self.assertIn('    answer:\n      value: "ok"\n      note: ""\n      basis: "blanket"\n      date: "2026-12-17"', text)
        self.assertIn("Longer context", text)
        code, out = run(self.root, "check")
        self.assertEqual(out.strip(), "ok")

    def test_overwrite_existing(self):
        self.apply("Q-007 discuss: later\n")
        code, out = self.apply("Q-007 reject\n")
        self.assertEqual(code, 0, out)
        self.assertEqual(self.rd(self.q).count("value: \"reject\""), 1)
        self.assertNotIn("discuss", self.rd(self.q))

    def test_blanket_on_non_bulk(self):
        before = self.rd(self.q)
        code, out = self.apply("Q-007 ok blanket\n")
        self.assertEqual(code, 1)
        self.assertIn("Q-007: blanket not allowed", out)
        self.assertEqual(self.rd(self.q), before)

    def test_unknown_id_and_verb_and_note(self):
        before = self.rd(self.q)
        code, out = self.apply("Q-026 ok\nQ-999 ok\nQ-027 maybe\nQ-007 discuss\n")
        self.assertEqual(code, 1)
        self.assertIn("Q-999: unknown ID", out)
        self.assertIn("Q-027: unknown verb 'maybe'", out)
        self.assertIn("Q-007: note required", out)
        self.assertEqual(self.rd(self.q), before)  # all or nothing


class BuildTests(Base):
    def test_deterministic_and_check(self):
        code, out = run(self.root, "--date", "2026-12-16", "build")
        self.assertEqual(code, 0, out)
        md1 = self.rd(os.path.join(self.root, "docs/risks-and-questions.md"))
        run(self.root, "--date", "2026-12-16", "build")
        self.assertEqual(md1, self.rd(os.path.join(self.root, "docs/risks-and-questions.md")))
        self.assertIn("Date: 2026-12-16", md1)
        self.assertIn("GENERATED FILE", md1)
        self.assertIn("Q-001..Q-002, Q-004", md1)
        self.assertIn("(proposed)", md1)
        self.assertIn("on two lines | with a pipe", md1)
        self.assertIn("[Details](#q-027)", md1)
        self.assertIn("- 2026-12-16: first line", md1)
        self.assertLess(md1.index("## A."), md1.index("## B."))
        self.assertLess(md1.index("## D."), md1.index("## Risks"))
        code, out = run(self.root, "build", "--check")
        self.assertEqual(code, 0, out)
        self.edit('default: "Yes"', 'default: "No"')
        code, out = run(self.root, "build", "--check")
        self.assertEqual(code, 1)
        self.assertIn("out of date", out)

    def test_build_refuses_invalid(self):
        self.edit("id: Q-026", "id: Q-007")
        code, out = run(self.root, "build")
        self.assertEqual(code, 1)
        self.assertFalse(os.path.exists(os.path.join(self.root, "docs/risks-and-questions.md")))

    def test_summary(self):
        code, out = run(self.root, "summary")
        self.assertEqual(code, 0)
        self.assertTrue(out.startswith("3 open questions | 0 blocked | 1 need owner material"), out)
        self.assertIn("risks: 0 open, 1 mitigated-planned", out)


class ArchiveTests(Base):
    def test_archive_resolved(self):
        code, out = run(self.root, "--date", "2026-12-17", "archive", "Q-039", "--decision", "D-050")
        self.assertEqual(code, 0, out)
        arch = self.rd(self.arch)
        self.assertIn("- Q-039: RESOLVED 2026-12-17 (D-050): Display: Exact", arch)
        self.assertLess(arch.index("- Q-039:"), arch.index("Partly resolved"))
        self.assertNotIn("Q-039", self.rd(self.q))
        self.assertIn("# a comment that must survive", self.rd(self.q))
        self.assertIn("Q-001..Q-002, Q-004, Q-039", self.rd(os.path.join(self.root, "docs/risks-and-questions.md")))
        self.assertEqual(run(self.root, "check")[1].strip(), "ok")
        code, out = run(self.root, "next-id", "question")
        self.assertEqual(out.strip(), "Q-040")

    def test_refusals(self):
        before = self.rd(self.q)
        code, out = run(self.root, "archive", "Q-039")
        self.assertEqual(code, 1)
        self.assertIn("needs --decision", out)
        code, out = run(self.root, "archive", "Q-026", "--decision", "D-050")
        self.assertIn("only resolved|withdrawn|superseded", out)
        self.edit("value: ok", 'value: ""')
        self.edit("basis: explicit\n      date: 2026-12-16", 'basis: ""\n      date: ""')
        code, out = run(self.root, "archive", "Q-039", "--decision", "D-050")
        self.assertIn("answer.value is empty", out)
        self.assertEqual(code, 1)
        self.assertIn("Q-039", self.rd(self.q))


if __name__ == "__main__":
    unittest.main()
