# Skill security

## Run the offline gate locally

Install [uv](https://docs.astral.sh/uv/getting-started/installation/) with `uvx`, [pnpm](https://pnpm.io/installation) and Node.js. Use the versions in [package.json](package.json). Run these commands from the repository root. The first scan provisions Python 3.13 and the pinned scanner in an isolated environment. No global scanner installation or API key is needed.

```fish
pnpm run scan:skills write-git-message
pnpm run scan:skills
```

The first command accepts a published skill name. The second reproduces the offline CI audit. It recursively checks the full active catalog, including references, scripts and resources. Both enable static analysis and behavioral dataflow analysis. The scanner reads skill code as data. Never run a skill's scripts to investigate a finding.

To require cached dependencies after the initial installation, run `env UV_OFFLINE=1 pnpm run scan:skills`. A missing cached dependency blocks the run. The default analyzers operate locally without a remote model, analysis account or quota.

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

The offline review job has read-only repository access and uses no repository secrets. Check the job summary and download **skill-security-reports** within 14 days, including on blocked scans. JSON and SARIF remain available for completed scans with findings. A separate job uploads validated SARIF directly to GitHub Code Scanning, including the first analysis. Fork PRs use artifacts only. If publication fails, the optional **publish-sarif** job shows the upload error. Check Code Scanning availability and `security-events: write` for access errors. The artifact remains available independently of publication.

Require **skill-security** from GitHub Actions and retain **validate** on main. Replace the previous scanner requirement in the active ruleset once the new check is registered. Leave **publish-sarif** optional because forks and repositories without Code Scanning rely on artifacts.

## Optional local checks

Run the hook once with `uvx pre-commit run skill-security --all-files`. To opt into running it before commits, use `uvx pre-commit install`. Cisco's [published hook](https://github.com/cisco-ai-defense/skill-scanner/blob/2.3.3/.pre-commit-hooks.yaml) selects affected packages and has separate defaults. The repository hook runs the same full audit as CI to retain cross-skill checks. CI remains mandatory.

## Required Astra review for pull requests

Local checks stay offline by default. A separate paid Astra review is mandatory for relevant PRs, including forks, and merge groups. With authorization to send skill instructions, references and code to OpenAI, provide `OPENAI_API_KEY` through a secure environment. Use a dedicated project key with a budget alert. These commands incur API charges.

```fish
pnpm run scan:skills --astra write-git-message
pnpm run scan:skills --astra
```

The Astra profile uses GPT-6.3 Astra with medium reasoning and the same local checks. It leaves automatic severity demotion disabled. Review `skill-reports/astra/` for the reports, including token usage when returned by the provider. Review model findings against the source before acting.

The [Astra workflow](.github/workflows/skill-security-llm.yml) follows the offline workflow through `workflow_run`. After a successful run, trusted default-branch code checks the exact candidate SHA against the same [path rules](scripts/skill-scope.py). When the base is unavailable, including some fork and merge queue events, it scans the full candidate. It reads only Git blobs under `skills/` and the catalog into a fresh directory. It never checks out candidate code, runs candidate package scripts or downloads PR artifacts. Only the scan step gets the OpenAI key. Separate jobs publish the `skill-security-llm` commit status on the candidate SHA.

### Maintainer setup

**Before merging the migration**

1. In [Settings → Environments](https://github.com/ankitgoyalio/skills/settings/environments), choose **New environment**. Enter `skill-security-llm` and select **Configure environment**.
2. Under **Deployment branches and tags**, choose **Selected branches and tags**. Add one **Branch** rule for `main`. Verify the restriction before adding the key. The trusted workflow runs on `main` even for fork PRs. Leave required reviewers and the wait timer off for automatic runs.
3. Under **Environment secrets**, select **Add environment secret**. Name it `OPENAI_API_KEY` and paste a dedicated OpenAI project key with billing and access to `gpt-6.3-astra`. Set a usage alert. This is the only required secret. Keep it out of repository secrets and variables. GitHub supplies the workflow token automatically.
4. Once **skill-security** passes on the migration PR, edit the [main ruleset](https://github.com/ankitgoyalio/skills/settings/rules/23695123). Under **Require status checks to pass**, replace the previous scanner check with **skill-security** from GitHub Actions and keep **validate**. Save and merge the migration. GitHub loads the new listener only after it reaches the default branch.

**After merging, before merging other PRs**

5. In **Actions → Astra skill review → Run workflow**, select `main` and confirm the paid review. Check the summary and `astra-skill-reports` artifact. This tests the environment and provider.
6. Update a PR containing a skill change against the new main branch. Confirm **Skill security** succeeds, **Astra skill review** scans the expected skills and the PR head receives **skill-security-llm**. Add that exact GitHub Actions status to the same ruleset and save. Keep **publish-sarif** optional. Protect workflow and scanner changes with review.

Once required, an absent or pending status blocks merging. A failed prerequisite, missing key, provider error, incomplete report or high/critical finding blocks approval. Fix the cause and rerun the workflow for the affected SHA. A manual main-branch scan cannot approve a PR. Unrelated changes get an explicit no-audit status when the comparison confirms no relevant diff.

- **On demand.** In Actions, select Astra skill review, choose the default branch and confirm the paid review.
- **Weekly.** Set the repository variable `ENABLE_WEEKLY_ASTRA` to `true` for Mondays at 04:47 UTC. Remove it to disable scheduled reviews.
- **Results.** Inspect the job summary and the `astra-skill-reports` artifact within 14 days. Reports can contain source excerpts. The weekly setting has no effect on PR enforcement.

For a different provider, with explicit authorization, configure `SKILL_SCANNER_LLM_MODEL` and `SKILL_SCANNER_LLM_API_KEY` through a secure environment and run `pnpm run scan:skills --llm`. This supplemental run may incur provider costs and limits. Missing configuration or analyzer failure blocks it. The automated Astra workflow uses the Astra profile only. Other cloud analyzers remain disabled.

## Implementation and upgrades

[package.json](package.json) pins Cisco's package. [The gate](scripts/scan-skills.py) uses the same analyzer factory as the CLI with the balanced preset, behavioral analysis and, for bulk scans, cross-skill analysis and description overlap. It checks the loaded files, analyzer results and report totals. The [official reusable workflow](https://github.com/cisco-ai-defense/skill-scanner/blob/2.3.3/docs/github-actions.md) selects one format and does not reconcile the repository catalog with scan results. The Python integration keeps both reports from one analysis.

Detection rules and severity scales differ from the previous service. There is no one-to-one mapping for its hosted risk scores or findings. Local analysis can miss novel prompt attacks, runtime behavior, dependencies and unsupported file formats. Behavioral analysis focuses on Python and shell code. Cross-skill checks require at least two skills. The optional LLM cannot guarantee coverage.

For upgrades, verify a stable [release](https://github.com/cisco-ai-defense/skill-scanner/releases) against [PyPI](https://pypi.org/project/cisco-ai-skill-scanner/). Change the package pin once, review the SDK's analyzer names, policy, failure reporting and output schema, then run the commands below. Compare rule IDs and severity changes before approval. The scanner version is pinned, while transitive dependencies resolve through uv.

```fish
pnpm run scan:skills
python3 -I tests/test_skill_security.py
pnpm run validate
pnpm test
```
