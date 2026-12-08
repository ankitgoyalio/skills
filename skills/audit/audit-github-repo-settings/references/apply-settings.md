# Apply settings

Re-read each approved setting and its prerequisites. Skip settings that already match. If the current state requires a different change or a broader scope, update the proposal and obtain approval for the revised change.

Apply the approved fields in prerequisite order. A failed prerequisite blocks its dependent changes. Repeat the relevant checks and report each approved change as **Updated**, **Already matching**, **Blocked**, or **Unverified**, with the observed result or reason.

## Apply repository settings

- For Wiki enablement, merge methods, or automatic branch deletion, use `gh api --method PATCH repos/OWNER/REPO` with the relevant typed Boolean fields (`has_wiki`, `allow_merge_commit`, `allow_squash_merge`, `allow_rebase_merge`, `delete_branch_on_merge`). Direct the user to [GitHub repository settings](https://docs.github.com/en/communities/documenting-your-project-with-wikis/changing-access-permissions-for-wikis) for the Wiki editing restriction.
- For Issues or PR settings, query the repository's GraphQL `id` and pass it as `repositoryId` to [`updateRepository`](https://docs.github.com/en/graphql/reference/repos#updaterepository) with the approved fields. Before setting `hasPullRequestsEnabled` to false, recheck the [branch compatibility prerequisite](branch-rules.md#evaluate-enforcement-and-merge-compatibility).
- For removal of a repository-owned interaction limit, use the [repository interactions API](https://docs.github.com/en/rest/interactions/repos#remove-interaction-restrictions-for-a-repository). An inherited limit must be addressed at its source.

## Apply branch rules

Use the [repository rulesets API](https://docs.github.com/en/rest/repos/rules#create-a-repository-ruleset). Update an active repository ruleset when its targets and bypasses fit the approved change. Otherwise create an active ruleset scoped to `refs/heads/BRANCH` with an empty bypass list. Preserve unrelated rules, targets, and bypasses when updating an existing ruleset. Identify inherited policy that blocks the intended result.

Use `required_linear_history` for linear history and `pull_request` for PR-only updates. For a new PR rule, use the approved review settings. Zero approvals suffices when the only requirement is a PR. Evaluate the proposed state with [Check branch rules](branch-rules.md) before writing to confirm a usable merge path.

For explicitly approved classic protection changes, identify the actual rule and its pattern before choosing the endpoint. Use the [classic REST API](https://docs.github.com/en/rest/branches/branch-protection#update-branch-protection) for a rule that targets one exact branch. Preserve existing protections when the endpoint replaces the policy object.

For a classic wildcard rule, page through [`repository.branchProtectionRules`](https://docs.github.com/en/graphql/reference/repos#repository) with `gh api graphql`. Match the exact approved `pattern` and confirm the rule's `id` and scope. Apply approved fields via [`updateBranchProtectionRule`](https://docs.github.com/en/graphql/reference/branches#updatebranchprotectionrule) with `branchProtectionRuleId`. Use `node(id: …) { ... on BranchProtectionRule { … } }` to read the same rule back. If approval covers only one branch, obtain approval for the broader pattern before editing that rule.

Read back the edited policy directly using its ruleset ID, classic GraphQL ID, or exact-branch REST endpoint, as applicable. Verify its enforcement, targets, bypasses, and the approved rule values against the intended policy, including any unrelated settings the edit had to preserve. Then repeat the effective branch checks. Mark readback gaps **Unverified** and report any mismatch even when an overlapping policy supplies the desired effective rule.

## Apply optional settings

- Create approved missing release labels with `gh label create --repo HOST/OWNER/REPO`.
- For Pages, use the [Pages API](https://docs.github.com/en/rest/pages/pages) to create or update the site according to the observed state.
- For `security_and_analysis` fields, use [Update a repository](https://docs.github.com/en/rest/repos/repos#update-a-repository) with the approved fields. For other [security features](optional-settings.md#check-security-features) and [Actions permissions](optional-settings.md#check-actions-permissions), follow the API reference for the specific approved control.
