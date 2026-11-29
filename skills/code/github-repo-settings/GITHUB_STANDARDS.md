# GitHub repository standards

## Audit

Resolve the repository from the user's target or, if omitted, the checkout's GitHub remote. Use `gh repo view` to resolve a local checkout and confirm the canonical repository with `gh api repos/OWNER/REPO`. Carry that exact host and `OWNER/REPO` into subsequent calls. Report the repository's visibility and default branch. If an authorization failure blocks the audit, give the user the missing permission or authentication step.

Use REST GETs and GraphQL queries. Read `has_wiki`, `default_branch`, `visibility`, and repository state from the [repository REST API](https://docs.github.com/en/rest/repos/repos#get-a-repository). Read the following [repository fields](https://docs.github.com/en/graphql/reference/repos#repository) with `gh api graphql` and explicit owner and repository variables.

```graphql
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    id
    nameWithOwner
    hasIssuesEnabled
    issueCreationPolicy
    hasPullRequestsEnabled
    pullRequestCreationPolicy
    interactionAbility { limit origin expiresAt }
    mergeCommitAllowed
    squashMergeAllowed
    rebaseMergeAllowed
    deleteBranchOnMerge
  }
}
```

Collect evidence for all six rows. If a field fails, keep successful reads and retry the affected query with only the relevant fields. Record an unreadable value as **Unknown** with the reason. On public repositories, check [effective interaction limits](https://docs.github.com/en/rest/interactions/repos#get-interaction-restrictions-for-a-repository) when GraphQL does not conclusively establish them. Report confirmed limits with their source and expiry.

For both branch rows, inspect literal `main`, or the branch the user names. Say if it differs from the default branch. If `main` is absent, report that and identify the actual default branch for the user's decision. Read [Inspect branch rules](references/branch-rules.md#inspect-branch-rules) for effective enforcement and bypass evidence.

| ID | Desired setting | Compare against |
| --- | --- | --- |
| 1 | Wiki enabled with editing restricted to collaborators | `has_wiki` establishes enablement. The documented CLI-accessible API exposes enablement only. Report editing permissions as unknown and the edit restriction as blocked through `gh`. Keep the enablement and editing restriction together in the baseline recommendation. [Wiki editing permissions](https://docs.github.com/en/communities/documenting-your-project-with-wikis/changing-access-permissions-for-wikis) |
| 2 | Issues enabled and open to all GitHub users on a public repository | `hasIssuesEnabled: true`, `issueCreationPolicy: ALL`, and effective interaction limits. On private or internal repositories, `ALL` is scoped by repository access. Keep visibility changes outside this recommendation. |
| 3 | Pull requests enabled and creation restricted to collaborators | `hasPullRequestsEnabled: true` and `pullRequestCreationPolicy: COLLABORATORS_ONLY`. Use the repository's creation policy. |
| 4 | Enforced linear history | An effective `required_linear_history` rule or classic equivalent, applicable bypasses, and a usable squash or rebase method. Consider both repository merge options and branch restrictions on merge methods. |
| 5 | Automatically delete head branches after merge | `deleteBranchOnMerge: true`. Branch protection, rulesets, and head-fork settings can affect whether an individual branch is deleted. [Automatic branch deletion](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-the-automatic-deletion-of-branches) |
| 6 | Require pull requests and block direct pushes to `main` | An effective `pull_request` rule or classic PR requirement, with no applicable direct-push bypass. Check that PRs are enabled and a usable PR merge path exists. |

## Recommendations

Show one overview for the verified repository and branch with all six IDs, their current values or evidence gaps, and their desired settings. Mark each row **Matches**, **Recommend**, **Unknown**, or **Blocked**. List known differences and the exact changes needed. If a confirmed difference cannot be changed with `gh`, report the desired change and blocker in the row. Offer only verified, actionable differences for approval. If a row contains both a confirmed difference and an evidence gap, identify the specific change the user can approve and report the gap separately.

Name any prerequisite in the relevant proposal. For linear history, disclose any necessary repository-wide merge-method edit. For PR-only updates, disclose any necessary PR enablement or bypass changes and their effects. If an interaction limit blocks all-user issue creation, explain its scope and expiry. Removing a limit also affects other interactions and needs its own explicit approval.

Offer approval by ID or approval of all actionable recommendations in the overview. An earlier explicit authorization for the same target and exact change counts. With no actionable differences, end after the overview.

## Apply and verify

1. Re-read the approved settings and dependencies. Skip matches. If drift changes the proposed transition or requires an undisclosed edit, update the recommendation before writing that change.
2. Send only approved fields to the verified target. Apply any approved prerequisite before enforcing branch rules. If a prerequisite fails, skip dependent writes and report the blocker.
   - Use [`updateRepository`](https://docs.github.com/en/graphql/reference/repos#updaterepository) through `gh api graphql` with the verified `repositoryId` and only the approved Issues and PR fields from the audit. Use `ALL` and `COLLABORATORS_ONLY` as GraphQL enum values.
   - Use `gh api --method PATCH repos/OWNER/REPO` with typed fields for approved `delete_branch_on_merge`, `allow_squash_merge`, or `allow_rebase_merge` changes. Consult the [repository update API](https://docs.github.com/en/rest/repos/repos#update-a-repository) for other explicitly approved general settings.
   - For an explicitly approved removal of a repository-owned interaction limit, use the [repository interactions API](https://docs.github.com/en/rest/interactions/repos#remove-interaction-restrictions-for-a-repository) through `gh`. Report inherited limits as blockers at their source.
   - For approved branch settings, follow [Apply branch rules](references/branch-rules.md#apply-branch-rules).
3. Re-run the relevant audit reads. Report each approved ID as **Updated**, **Already matching**, **Blocked**, or **Unverified**, with its observed value or the reason. Verify the final effective branch rules and merge compatibility together. The automatic deletion check is a settings readback.

## Additional settings

For explicitly requested repository settings outside the baseline, use the same audit, recommendation, approval, and readback workflow. Limit writes to repository settings. Use the corresponding `gh api` controls for [repository security](https://docs.github.com/en/rest/repos/repos#update-a-repository), [Dependabot alerts](https://docs.github.com/en/rest/repos/repos#check-if-vulnerability-alerts-are-enabled-for-a-repository), [private vulnerability reporting](https://docs.github.com/en/rest/repos/repos#check-if-private-vulnerability-reporting-is-enabled-for-a-repository), [CodeQL default setup](https://docs.github.com/en/rest/code-scanning/code-scanning#get-a-codeql-default-setup-configuration), and [Actions permissions](https://docs.github.com/en/rest/actions/permissions).

For visibility, review [GitHub's visibility consequences](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility#consequences-of-changing-a-repositorys-visibility) before proposing the change. For default-branch changes, verify the destination exists and inspect rules targeting both the default branch and the destination by name. Read the destination's effective rules again after an approved change.
