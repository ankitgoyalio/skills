# Skill security

## Run the gate locally

Install [uv](https://docs.astral.sh/uv/getting-started/installation/) with `uvx` and the Node.js version specified in [package.json](package.json). Run these commands from the repository root. The first scan provisions Python 3.13 and the pinned scanner in an isolated environment. No global scanner installation or API key is needed.

```fish
npm run scan:skills -- write-git-message
npm run scan:skills
```

The first command accepts a published skill name. The second reproduces the CI audit. It recursively checks the full active catalog, including references, scripts and resources. Both enable static analysis and behavioral dataflow analysis. The scanner reads skill code as data. Never run a skill's scripts to investigate a finding.

To require cached dependencies after the initial installation, run `env UV_OFFLINE=1 npm run scan:skills`. A missing cached dependency blocks the run. The default analyzers operate locally without a remote model, analysis account or quota.

Each run writes a Markdown summary, JSON details and SARIF to `skill-reports/`. Review the current command's exit status first. Installation failures can occur before previous reports are replaced. Keep reports private where necessary because findings can contain excerpts.

## Decide what blocks a change

| Severity | Decision |
| --- | --- |
| Critical or high | Block and investigate |
| Medium | Warn and review |
| Low or informational | Record for review |

Exit 0 means the requested audit completed below the threshold. Exit 1 from the gate indicates blocking findings. Incomplete analysis exits 2. Treat any other failure, including an installer error, as blocking. A missing directory, mismatched catalog, skipped skill, failed analyzer, scanner warning about incomplete analysis, or invalid report requires investigation before approval.

Read the rule ID, affected file and evidence in `results.json`. Trace the instruction or data flow, correct the cause, then repeat the full scan. For a suspected false positive, document the exact rule, skill, path, evidence, impact, owner and review expiry in the PR. Seek explicit maintainer review. The gate accepts no automatic suppressions. Any exception requires a separate reviewed change narrowly scoped to that finding, with a regression test. Keep the threshold and unrelated rules intact.

Review functionality, completeness, instruction clarity, architecture, specification compliance, maintainability and documentation independently. A passing audit covers only the scanner's detections.

## Automation

The [workflow](.github/workflows/skill-security.yml) checks PRs, merge groups and pushes to main for changes to skills, catalogs, scanner code, tests, package configuration, the hook or the workflow. It compares both trees with rename detection disabled to catch additions and removals on either side of a move. Unrelated changes retain a completed status check with an explicit no-audit summary. A manual dispatch or the Monday 04:17 UTC schedule scans everything published.

Each relevant change scans the entire collection so unchanged skills participate in cross-skill checks. The gate checks the active directories against [the catalog](skills.sh.json). Deprecated entries use `DEPRECATED-SKILL.md` and stay outside discovery. Current policy rejects symlinks, oversized resources, dropped files and empty catalogs.

The review job has read-only repository access and uses no repository secrets. Check the job summary and download **skill-security-reports** within 14 days, including on blocked scans. JSON and SARIF remain available for completed scans with findings. A separate job with security event write access publishes validated SARIF to GitHub Code Scanning when available. Fork PRs use artifacts only. When the API denies access or reports the feature unavailable, use the same artifact. Unexpected publication errors remain visible separately.

Require **skill-security** from GitHub Actions and retain **validate** on main. Replace the previous scanner requirement in the active ruleset once the new check is registered. Leave **publish-sarif** optional because forks and repositories without Code Scanning rely on artifacts.

## Optional local checks

Run the hook once with `uvx pre-commit run skill-security --all-files`. To opt into running it before commits, use `uvx pre-commit install`. Cisco's [published hook](https://github.com/cisco-ai-defense/skill-scanner/blob/2.3.3/.pre-commit-hooks.yaml) selects affected packages and has separate defaults. The repository hook runs the same full audit as CI to retain cross-skill checks. CI remains mandatory.

## Advisory Astra review

The required audit stays local even when credentials exist. With authorization to send skill instructions, references and code to OpenAI, provide `OPENAI_API_KEY` through a secure environment. Use a dedicated project key with a budget alert. These commands incur API charges.

```fish
npm run scan:skills -- --astra write-git-message
npm run scan:skills -- --astra
```

The Astra profile uses GPT-6.3 Astra with medium reasoning and the same local checks. It leaves automatic severity demotion disabled. Review `skill-reports/astra/` for the reports, including token usage when returned by the provider. Review model findings against the source before acting.

To enable the [advisory workflow](.github/workflows/skill-security-llm.yml) after merging, create a GitHub environment named `skill-security-llm`. Restrict its deployment branches to `main` **before** adding `OPENAI_API_KEY` as an environment secret. Keep this key out of repository-wide secrets. The workflow runs only on the default branch and never on PR events.

- **On demand.** In Actions, select Advisory Astra skill review, choose the default branch and confirm the paid review.
- **Weekly.** Set the repository variable `ENABLE_WEEKLY_ASTRA` to `true` for Mondays at 04:47 UTC. Remove it to disable scheduled reviews.
- **Results.** Inspect the job summary and the `astra-skill-reports` artifact within 14 days. Reports can contain source excerpts. High or critical findings and incomplete reviews fail this separate run. Keep it outside required merge checks so provider outages cannot block PRs.

For a different provider, with explicit authorization, configure `SKILL_SCANNER_LLM_MODEL` and `SKILL_SCANNER_LLM_API_KEY` through a secure environment and run `npm run scan:skills -- --llm`. This supplemental run may incur provider costs and limits. Missing configuration or analyzer failure blocks it. The advisory workflow uses the Astra profile only. Other cloud analyzers remain disabled.

## Implementation and upgrades

[package.json](package.json) pins Cisco's package. [The gate](scripts/scan-skills.py) uses the same analyzer factory as the CLI with the balanced preset, behavioral analysis and, for bulk scans, cross-skill analysis and description overlap. It checks the loaded files, analyzer results and report totals. The [official reusable workflow](https://github.com/cisco-ai-defense/skill-scanner/blob/2.3.3/docs/github-actions.md) selects one format and does not reconcile the repository catalog with scan results. The Python integration keeps both reports from one analysis.

Detection rules and severity scales differ from the previous service. There is no one-to-one mapping for its hosted risk scores or findings. Local analysis can miss novel prompt attacks, runtime behavior, dependencies and unsupported file formats. Behavioral analysis focuses on Python and shell code. Cross-skill checks require at least two skills. The optional LLM cannot guarantee coverage.

For upgrades, verify a stable [release](https://github.com/cisco-ai-defense/skill-scanner/releases) against [PyPI](https://pypi.org/project/cisco-ai-skill-scanner/). Change the package pin once, review the SDK's analyzer names, policy, failure reporting and output schema, then run the commands below. Compare rule IDs and severity changes before approval. The scanner version is pinned, while transitive dependencies resolve through uv.

```fish
npm run scan:skills
python3 -I tests/test_skill_security.py
npm run validate
npm test
```
