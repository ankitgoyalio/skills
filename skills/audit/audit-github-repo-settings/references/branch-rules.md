# Check branch rules

## Select the branch

For branch checks, use the branch the user names or `main`. Report the repository's default branch when it differs. If `main` is absent and the user named no branch, report the fallback and audit the default branch.

For a repository-wide merge-method change or PR disablement, inspect the affected branches, including the default branch. Use the repository branch list and applicable ruleset targets and classic protections to establish scope.

## Inspect effective branch rules

1. URL-encode the branch as one path segment. Confirm it exists with `gh api repos/OWNER/REPO/branches/BRANCH` before inspecting its rules.
2. Read `gh api --paginate repos/OWNER/REPO/rules/branches/BRANCH`. Fetch each matching [ruleset](https://docs.github.com/en/rest/repos/rules#get-a-repository-ruleset), including inherited rulesets, to inspect its scope, enforcement, and bypass actors. GitHub can omit `bypass_actors` when the caller lacks write access. Record unknown enforcement where the missing data affects the verdict.
3. Read [classic branch protection](https://docs.github.com/en/rest/branches/branch-protection#get-branch-protection). Check `required_linear_history`, `required_pull_request_reviews`, `enforce_admins`, and `bypass_pull_request_allowances`. Treat an ambiguous or permission-limited response as unknown.

## Evaluate enforcement and merge compatibility

The baseline requires linear history and updates through pull requests. Evaluate protection layers together. A ruleset `always` or `exempt` bypass can permit direct pushes if no other layer requires a PR. A `pull_request` bypass preserves the PR path but can bypass linear history. Check whether classic protection applies to administrators and actors with bypass permissions.

Read [PR enablement](repository-settings.md#check-wiki-issues-and-pull-request-access) and [allowed merge methods](repository-settings.md#check-merge-methods-and-branch-cleanup). Verify that the effective rules and repository settings allow a usable PR merge path. Linear history requires a permitted squash or rebase path. Use the same check for the proposed state when a change affects enforcement or merge compatibility.

For PR disablement, report which branches still require PRs or have unknown enforcement. Identify affected actors who would lose their only update path. Flag unresolved enforcement as a blocker to a recommendation.
