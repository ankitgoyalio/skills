# Check branch rules

## Select the branch

For branch checks, use the branch the user names or `main`. Report the repository's default branch when it differs. If `main` is absent, report it and offer the default branch for the user to select before applying branch changes.

For a repository-wide merge-method change or PR disablement, inspect the affected branches, including the default branch. Use the repository branch list and applicable ruleset targets and classic protections to establish scope.

## Inspect effective branch rules

1. URL-encode the branch as one path segment. Confirm it exists with `gh api repos/OWNER/REPO/branches/BRANCH` before inspecting its rules.
2. Read `gh api --paginate repos/OWNER/REPO/rules/branches/BRANCH`. Fetch each matching [ruleset](https://docs.github.com/en/rest/repos/rules#get-a-repository-ruleset), including inherited rulesets, to inspect its scope, enforcement, and bypass actors. GitHub can omit `bypass_actors` when the caller lacks write access. Record unknown enforcement where the missing data affects the verdict.
3. Read [classic branch protection](https://docs.github.com/en/rest/branches/branch-protection#get-branch-protection). Check `required_linear_history`, `required_pull_request_reviews`, `enforce_admins`, and `bypass_pull_request_allowances`. Treat an ambiguous or permission-limited response as unknown.

## Evaluate enforcement and merge compatibility

The baseline requires linear history and updates through pull requests. Evaluate protection layers together. A ruleset `always` or `exempt` bypass can permit direct pushes if no other layer requires a PR. A `pull_request` bypass preserves the PR path but can bypass linear history. Check whether classic protection applies to administrators and actors with bypass permissions.

Read [PR enablement](repository-settings.md#check-wiki-issues-and-pull-request-access) and [allowed merge methods](repository-settings.md#check-merge-methods-and-branch-cleanup). Verify that the effective rules and repository settings allow a usable PR merge path. Linear history requires a permitted squash or rebase path. Use the same check for the proposed state when a change affects enforcement or merge compatibility.

For PR disablement, report which branches still require PRs or have unknown enforcement. Hold the change until the proposed settings are verified to preserve an update path for the actors subject to branch enforcement. Treat any prerequisite change to branch policy as a separate approval.

## Check required status checks

Read configured requirements from each effective ruleset's `required_status_checks` rule (`context` and `integration_id`) and classic protection's `required_status_checks` (`checks` with `app_id`, or legacy `contexts`). Report the configured checks and their source independently of run evidence.

Use `gh pr checks` on representative PRs and inspect workflow triggers and filters to verify coverage. Include applicable matrix jobs and `merge_group` runs for branches using a merge queue. When run evidence is unavailable, report coverage as **Unknown** and retain the configured requirements. Propose checks that report for every PR subject to the rule.

For an app-pinned requirement, identify the commit GitHub evaluates for the PR or merge group. List [check runs for that SHA](https://docs.github.com/en/rest/checks/runs#list-check-runs-for-a-git-reference) with `gh api --paginate 'repos/OWNER/REPO/commits/SHA/check-runs?filter=all'`. Count a run as evidence only when both its `name` and `app.id` match the configured context and app ID.

If the commit-level list has no match, page through [check suites for that SHA](https://docs.github.com/en/rest/checks/suites#list-check-suites-for-a-git-reference) with `gh api --paginate repos/OWNER/REPO/commits/SHA/check-suites`. The commit-level runs endpoint covers only the 1,000 most recent suites. Search [runs in each suite](https://docs.github.com/en/rest/checks/runs#list-check-runs-in-a-check-suite) regardless of producer, using `gh api --method GET --paginate repos/OWNER/REPO/check-suites/SUITE_ID/check-runs -f check_name=CONTEXT -f filter=all`. Keep same-name runs from every app as source evidence. Stop when the expected app's matching run is found or the suite scan is complete.

Report a source mismatch only after completing the suite scan and finding same-name results exclusively from verified other apps. If the scan finds no same-name result, report that no matching run was observed. Mark coverage **Unknown** when the evidence is incomplete, such as an unreadable suite or a status-only result without a verifiable app ID.
