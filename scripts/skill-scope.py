"""Select security inputs and stage PR data without checking out contributor code."""

import os
import re
import subprocess
from pathlib import Path

INPUTS = (
    "skills",
    "skills.sh.json",
    ".claude-plugin/marketplace.json",
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    ".npmrc",
    ".pnpmfile.cjs",
    "scripts/scan-skills.py",
    "scripts/skill-scope.py",
    "tests/test_skill_security.py",
    ".github/workflows/skill-security.yml",
    ".github/workflows/skill-security-llm.yml",
    ".pre-commit-config.yaml",
)


def needs_scan(base, head):
    # Fork and merge-group events can omit the base. Scan everything in that case.
    if not base or base == "0" * 40:
        return True
    if not re.fullmatch("[0-9a-f]{40}", base):
        raise ValueError("Invalid base commit")
    diff = subprocess.run(
        ["git", "diff", "--quiet", "--no-ext-diff", "--no-renames", base, head, "--", *INPUTS],
        check=False,
    )
    if diff.returncode not in (0, 1):
        diff.check_returncode()
    return diff.returncode == 1


def stage(head, destination):
    # Read raw blobs. Checkout filters and archive attributes must never transform
    # or omit files. Reject links and submodules before reading any skill data.
    tree = subprocess.check_output(["git", "ls-tree", "-rz", head, "--", "skills", "skills.sh.json"])
    destination.mkdir()
    for entry in tree.split(b"\0"):
        if not entry:
            continue
        info, raw_path = entry.split(b"\t", 1)
        mode, kind, oid = info.split()
        path = Path(os.fsdecode(raw_path))
        if (
            mode not in (b"100644", b"100755")
            or kind != b"blob"
            or path.is_absolute()
            or ".." in path.parts
            or path.parts[0] not in ("skills", "skills.sh.json")
        ):
            raise ValueError("Invalid skill tree entry")
        target = destination / path
        target.parent.mkdir(exist_ok=True, parents=True)
        with target.open("xb") as output:
            subprocess.run(["git", "cat-file", "blob", oid], stdout=output, check=True)


if __name__ == "__main__":
    head = os.getenv("REVIEW_SHA") or "HEAD"
    if head != "HEAD" and not re.fullmatch("[0-9a-f]{40}", head):
        raise ValueError("Invalid review commit")
    needed = needs_scan(os.getenv("BASE"), head)
    if needed and head != "HEAD":
        stage(head, Path(os.environ["RUNNER_TEMP"]) / "skill-input")
    if not needed:
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            print("No security inputs changed. No audit performed.", file=summary)
    with open(os.environ["GITHUB_OUTPUT"], "a") as output:
        print(f"needed={str(needed).lower()}", file=output)
