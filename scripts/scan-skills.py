"""Run Cisco's scanner and reject partial coverage before accepting a verdict."""

import argparse
import json
import logging
import os
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path("skills")
LEVELS = {"CRITICAL": "error", "HIGH": "error", "MEDIUM": "warning", "LOW": "note", "INFO": "note"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def discover():
    catalog = json.loads(Path("skills.sh.json").read_text())
    names = [name for group in catalog["groupings"] for name in group["skills"]]
    require(names and len(names) == len(set(names)), "Expected a nonempty, unique skill catalog")
    require(not ROOT.is_symlink(), "Refusing symlinked skills root")
    skills = {}
    for category in ROOT.iterdir():
        require(not category.is_symlink(), f"Refusing symlink: {category}")
        if category.name == "deprecated":
            require(not any(category.rglob("SKILL.md")), "Active manifest in deprecated skills")
            continue
        if not category.is_dir():
            continue
        for path in category.iterdir():
            require(not path.is_symlink(), f"Refusing symlink: {path}")
            if not path.is_dir():
                continue
            require(
                path.name not in skills and re.fullmatch("[a-z0-9-]+", path.name),
                f"Invalid or duplicate skill: {path}",
            )
            require((path / "SKILL.md").is_file(), f"Missing SKILL.md in {path}")
            skills[path.name] = path.resolve()
    require(set(skills) == set(names), f"Catalog mismatch: {sorted(set(skills) ^ set(names))}")
    return skills


def verify_files(scanner, path):
    # Cisco can skip unreadable or oversized resources. Compare with an independent walk.
    files = set()
    for directory, dirs, names in path.walk(on_error=raise_error):
        for name in dirs + names:
            entry = directory / name
            require(not entry.is_symlink(), f"Refusing symlink: {entry}")
        for name in names:
            entry = directory / name
            require(
                entry.is_file() and entry.stat().st_size <= scanner.loader.max_file_size_bytes,
                f"Non-regular or oversized file: {entry}",
            )
            files.add(entry)
    skill = scanner.loader.load_skill(path)
    require(skill.name == path.name and skill.manifest_complete, f"Invalid manifest: {path}")
    require(files == {file.path for file in skill.files}, f"Incomplete file discovery: {path}")


def raise_error(error):
    raise error


class Diagnostics(logging.Handler):
    # Cisco logs some behavioral and cross-skill errors instead of raising.
    def __init__(self):
        super().__init__(logging.WARNING)
        self.errors = []

    def emit(self, record):
        self.errors.append(record.getMessage())


def verify(report, sarif, expected, required):
    summary = report["summary"]
    results = report["results"]
    require(expected and not summary.get("skills_skipped"), "Scanner skipped a skill")
    require(
        len(results) == summary["total_skills_scanned"] == len(expected)
        and {r["skill_name"]: Path(r["skill_path"]).resolve() for r in results} == expected,
        "Incomplete skill coverage",
    )
    findings = list(report.get("cross_skill_findings", []))
    for result in results:
        name = result["skill_name"]
        require(
            not result.get("analyzers_failed") and required <= set(result["analyzers_used"]),
            f"Incomplete analysis: {name}",
        )
        meta = result["scan_metadata"]
        require(
            meta["rule_contract"]["status"] == "passed"
            and not meta["cel"]["errors"]
            and not meta["cel"]["fallbacks"]
            and not meta["cel"]["projection_incomplete"],
            f"Incomplete rule evaluation: {name}",
        )
        require(not result.get("suppressed_findings"), f"Unexpected suppression: {name}")
        require(len(result["findings"]) == result["findings_count"], f"Missing findings: {name}")
        findings.extend(result["findings"])
    counts = Counter(f["severity"] for f in findings)
    require(
        len(findings) == summary["total_findings"]
        and summary["findings_by_severity"] == {k.lower(): counts[k] for k in LEVELS},
        "Inconsistent finding totals",
    )
    (run,) = sarif["runs"]
    require(
        run["tool"]["driver"]["name"]
        and all(r["message"]["text"] and r["locations"] for r in run["results"]),
        "Invalid SARIF results",
    )
    require(
        sarif["version"] == "2.1.0"
        and run["invocations"][0]["executionSuccessful"]
        and Counter((r["ruleId"], r["level"]) for r in run["results"])
        == Counter((f["rule_id"], LEVELS[f["severity"]]) for f in findings),
        "Invalid or incomplete SARIF",
    )
    return counts, any(LEVELS[level] == "error" for level in counts)


def llm_options(args):
    if args.astra:
        key = os.getenv("OPENAI_API_KEY")
        require(key, "Set OPENAI_API_KEY for Astra review")
        # The pinned scanner only auto-omits temperature for earlier reasoning models.
        os.environ["SKILL_SCANNER_LLM_TEMPERATURE"] = "omit"
        os.environ["LITELLM_LOCAL_MODEL_COST_MAP"] = "True"
        return {
            "use_llm": True,
            "llm_model": "openai/gpt-6.3-astra",
            "llm_provider": "openai",
            "llm_base_url": "https://api.openai.com/v1",
            "llm_reasoning_effort": "medium",
            "llm_api_key": key,
        }
    if args.llm:
        require(
            os.getenv("SKILL_SCANNER_LLM_MODEL") and os.getenv("SKILL_SCANNER_LLM_API_KEY"),
            "Explicit LLM model and API key required",
        )
    return {"use_llm": args.llm}


def audit(args, output):
    from skill_scanner import Report, SkillScanner, __version__
    from skill_scanner.core.analyzer_factory import build_analyzers

    # Cisco tolerates an absent cross-skill module. Require it before starting a scan.
    from skill_scanner.core.analyzers.cross_skill_scanner import CrossSkillScanner  # noqa: F401
    from skill_scanner.core.reporters.sarif_reporter import SARIFReporter
    from skill_scanner.core.scan_policy import ScanPolicy

    if args.astra and os.getenv("SKILL_INPUT_DIR"):
        # Keep package resolution, the launcher and scanner on the trusted checkout.
        os.chdir(os.environ["SKILL_INPUT_DIR"])
    expected = discover()
    if args.skill is not None:
        require(args.skill in expected, "Specify a published skill name")
        expected = {args.skill: expected[args.skill]}
    diagnostics = Diagnostics()
    logging.getLogger("skill_scanner").addHandler(diagnostics)
    policy = ScanPolicy.from_preset("balanced")
    options = llm_options(args)
    analyzers = build_analyzers(policy, use_behavioral=True, **options)
    required = {a.get_name() for a in analyzers}
    require(
        {"static_analyzer", "behavioral_analyzer"} <= required
        and (not options["use_llm"] or "llm_analyzer" in required),
        "Required analyzer unavailable",
    )
    with SkillScanner(analyzers=analyzers, policy=policy) as scanner:
        for path in expected.values():
            verify_files(scanner, path)
        if args.skill is not None:
            report = Report()
            report.add_scan_result(scanner.scan_skill(expected[args.skill]))
        else:
            report = scanner.scan_directory(ROOT.resolve(), recursive=True, check_overlap=True)

    data = output / "results.json"
    sarif = output / "results.sarif"
    data.write_text(json.dumps(report.to_dict(), indent=2, default=str))
    # The native reporter emits synthetic paths for cross-skill findings.
    for finding in report.cross_skill_findings:
        owner = (finding.metadata or {}).get("skill_a")
        finding.file_path = (
            str(expected[owner].relative_to(Path.cwd()) / "SKILL.md")
            if owner in expected
            else "skills.sh.json"
        )
    sarif.write_text(SARIFReporter(tool_version=__version__).generate_report(report))
    require(not diagnostics.errors, f"Scanner diagnostics: {diagnostics.errors}")
    counts, blocked = verify(
        json.loads(data.read_text()), json.loads(sarif.read_text()), expected, required
    )
    summary = [
        f"## Cisco Skill Scanner {__version__}",
        "",
        f"Skills scanned: {len(expected)}.",
        "",
        "| Severity | Findings | Action |",
        "| --- | ---: | --- |",
    ]
    if args.astra:
        usage = [result.llm_usage for result in report.scan_results]
        summary.insert(2, f"Security review with {options['llm_model']} (medium reasoning).")
        if all(usage):
            inputs = sum(u["input_tokens"] for u in usage)
            outputs = sum(u["output_tokens"] for u in usage)
            summary.insert(3, f"Reported tokens: {inputs:,} input and {outputs:,} output.")
        else:
            summary.insert(3, "Token usage unavailable for one or more skills.")
    for level, action in LEVELS.items():
        summary.append(f"| {level} | {counts[level]} | {action} |")
        if counts[level] and os.getenv("GITHUB_ACTIONS"):
            annotation = "notice" if action == "note" else action
            print(f"::{annotation}::{counts[level]} {level} findings in skill security reports")
    summary.extend(["", "**Blocked**" if blocked else "**Passed**"])
    (output / "summary.md").write_text("\n".join(summary) + "\n")
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as stream:
            print("sarif=true", file=stream)
    print("\n".join(summary), f"\nReports: {output}")
    return int(blocked)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("skill", nargs="?", help="Published skill name. Default: the full catalog.")
    remote = parser.add_mutually_exclusive_group()
    remote.add_argument(
        "--astra", action="store_true", help="Send skill content to OpenAI for Astra review"
    )
    remote.add_argument("--llm", action="store_true", help="Also send content to a configured LLM")
    args = parser.parse_args()
    default_dir = "skill-reports/astra" if args.astra else "skill-reports"
    output = Path(os.getenv("SKILL_REPORT_DIR", default_dir))
    require(not Path("skill-reports").is_symlink(), "Refusing symlinked report root")
    require(not output.is_symlink(), "Refusing symlinked report directory")
    require(not output.resolve().is_relative_to(ROOT.resolve()), "Keep reports outside skills")
    output.mkdir(parents=True, exist_ok=True)
    output = output.resolve()
    for filename in ("summary.md", "results.json", "results.sarif"):
        (output / filename).unlink(missing_ok=True)
    try:
        sys.exit(audit(args, output))
    except Exception as error:  # noqa: BLE001 - every scanner failure is fatal at the CLI boundary
        (output / "summary.md").write_text("## Skill security audit incomplete\n\nSee the job log.\n")
        print(f"Audit failed: {error}", file=sys.stderr)
        sys.exit(2)
