"""Stage published skills outside the checkout and verify Agent Scan's input."""

import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path


def changed_skills(base):
    # Treat moves as deletion + addition so both surviving skills are scanned.
    paths = subprocess.check_output(
        ["git", "diff", "--no-renames", "--name-only", "-z", base, "HEAD", "--", "skills/"]
    )
    return {Path(*os.fsdecode(p).split("/", 3)[:3]) for p in paths.split(b"\0") if p}


def prepare(temp, base=None):
    changed = changed_skills(base) if base else None
    catalog = json.loads(Path("skills.sh.json").read_text())
    names = [name for group in catalog["groupings"] for name in group["skills"]]
    if not names or len(names) != len(set(names)):
        sys.exit("Expected a nonempty catalog of unique skill names")

    root = Path("skills")
    if root.is_symlink():
        sys.exit("Refusing a symlinked skills directory")
    scan = temp / "scan"
    scan.mkdir()
    home = temp / "scan-home"
    home.mkdir()
    published = set()
    expected = {}
    for category in root.iterdir():
        if category.name == "deprecated":
            continue
        if category.is_symlink():
            sys.exit(f"Refusing symlink: {category}")
        if not category.is_dir():
            continue
        for source in category.iterdir():
            if source.is_symlink():
                sys.exit(f"Refusing symlink: {source}")
            if not source.is_dir():
                continue
            name = source.name
            if name not in names or name in published or not re.fullmatch("[a-z0-9-]+", name):
                sys.exit(f"Unexpected skill: {source}")
            published.add(name)
            selected = changed is None or source in changed
            # Agent Scan 0.7.4 keys results by parent, so siblings need distinct parents.
            target = scan / name / name
            files = []
            for path in source.rglob("*"):
                if path.is_symlink() or not (path.is_file() or path.is_dir()):
                    sys.exit(f"Refusing non-regular input: {path}")
                if path.is_file():
                    rel = path.relative_to(source)
                    if selected:
                        (target / rel).parent.mkdir(parents=True, exist_ok=True)
                        shutil.copyfile(path, target / rel)
                    files.append(str(rel))
            if "SKILL.md" not in files:
                sys.exit(f"Missing SKILL.md in {source}")
            if selected:
                expected[name] = sorted(files)

    if published != set(names):
        sys.exit(f"Missing published skills: {sorted(set(names) - published)}")
    if not expected:
        print("No published skills changed. Skipping Agent Scan.")
        return False

    scanner = temp / "scanner/bin/snyk-agent-scan"
    entries = sorted(scan.glob("*/*/SKILL.md"))
    if {entry.parent.name for entry in entries} != set(expected):
        sys.exit("Staged skills did not match the selection")
    result = subprocess.check_output(
        [scanner, "inspect", "--json", *entries], cwd=scan, env={"HOME": str(home)}
    )
    reports = json.loads(result)
    if set(reports) != {str(entry.parent.parent) for entry in entries}:
        sys.exit("Agent Scan discovery did not match the published skill paths")
    for entry in entries:
        report = reports[str(entry.parent.parent)]
        name = entry.parent.name
        if report["error"] or report["servers"] or len(report["skills"]) != 1:
            sys.exit(f"Expected exactly one skill and no MCP servers for {name}")
        skill = report["skills"][0]
        files = sorted(file["path"] for file in skill["files"])
        if skill["name"] != name or files != expected[name]:
            sys.exit(f"Incomplete Agent Scan coverage for {name}")
        print(f"Inspected {name} ({len(files)} files)")
    return True


if __name__ == "__main__":
    scan = prepare(Path(sys.argv[1]).resolve(), os.environ.get("SCAN_BASE"))
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as output:
            print(f"scan={str(scan).lower()}", file=output)
