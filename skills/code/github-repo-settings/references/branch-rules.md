# Branch rules

## Inspect branch rules

1. Verify that the branch exists with `gh api repos/OWNER/REPO/branches/BRANCH`. URL-encode the branch as a path segment. The rules endpoint can return rules for a branch that does not exist.
2. Read active rules with `gh api --paginate repos/OWNER/REPO/rules/branches/BRANCH`. Fetch the details for the matching ruleset IDs through the [rulesets API](https://docs.github.com/en/rest/repos/rules#get-a-repository-ruleset), including inherited rulesets and bypass actors. The API can omit `bypass_actors` when the caller lacks write access to the ruleset. Treat missing enforcement evidence as unknown wherever it affects the verdict.
3. Read [classic branch protection](https://docs.github.com/en/rest/branches/branch-protection#get-branch-protection) with `gh api`. Check `required_linear_history`, `required_pull_request_reviews`, `enforce_admins`, and any `bypass_pull_request_allowances`. Report a failed read as unknown unless the response establishes that classic protection is absent.

Evaluate the layers together. A bypass in one layer leaves other layers in force. An `always` or `exempt` bypass can allow direct pushes when no other layer requires a PR. A `pull_request` bypass still goes through a PR but can bypass other rules, so check its effect on linear history. Classic protection can exempt administrators and roles with bypass permissions unless it applies to them. [Ruleset layering](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets#about-rule-layering) · [Classic protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

## Apply branch rules

Use `gh api` and the [repository rulesets API](https://docs.github.com/en/rest/repos/rules#create-a-repository-ruleset). Update an active repository-owned ruleset only if its targets and bypasses preserve the approved scope. Otherwise create an active branch ruleset scoped to the exact `refs/heads/BRANCH`, with an empty bypass list. Preserve unrelated rules, targets, and bypasses when editing an existing rule. If inherited policy prevents the approved outcome, report the blocker at its source.

Add `required_linear_history` for approved linear history and `pull_request` for approved PR-only updates. For a new PR rule, zero required approvals is sufficient unless the user approved review requirements. Use merge methods compatible with the repository settings and all active rules. If an approved rule would leave no usable PR merge path, hold it until the user approves the necessary prerequisite.

Use the separate classic protection endpoints for explicitly approved classic changes. Preserve the current protections when an endpoint replaces a policy object. Read back the edited rule's targets, enforcement, and bypasses, then repeat the effective branch checks above.
