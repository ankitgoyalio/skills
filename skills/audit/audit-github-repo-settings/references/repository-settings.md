# Check repository settings

For a baseline audit, check Wiki enablement and editing, Issues access, pull request access, and automatic head-branch deletion. Use merge methods to evaluate the branch rules. For a targeted request, query the fields for the requested setting and its prerequisites.

Use the repository REST response for `has_wiki`. Read the listed [GraphQL repository fields](https://docs.github.com/en/graphql/reference/repos#repository) with `gh api graphql` and explicit owner and name variables. Keep successful observations if the query partly fails. Retry the unavailable fields on their own where useful.

## Check Wiki, Issues, and pull request access

- **Enable the Wiki and restrict editing to collaborators.** Read enablement from `has_wiki`. Verify the editing restriction in [GitHub repository settings](https://docs.github.com/en/communities/documenting-your-project-with-wikis/changing-access-permissions-for-wikis). With CLI evidence alone, mark the restriction **Unknown** and point to the UI.
- **Open Issues to the repository's eligible audience.** Check `hasIssuesEnabled` and `issueCreationPolicy`. The baseline is enabled with `ALL`. On private and internal repositories, `ALL` applies within existing repository access. On public repositories, read `interactionAbility { limit origin expiresAt }` and check [effective interaction restrictions](https://docs.github.com/en/rest/interactions/repos#get-interaction-restrictions-for-a-repository) if GraphQL leaves them unclear. Report the source and expiry of confirmed limits. Lifting a limit affects other interactions and requires approval for that scope.
- **Enable pull requests for collaborators.** Check `hasPullRequestsEnabled` and `pullRequestCreationPolicy`. The baseline is enabled with `COLLABORATORS_ONLY`. Before proposing or applying PR disablement, use [Evaluate enforcement and merge compatibility](branch-rules.md#evaluate-enforcement-and-merge-compatibility) to check which branches would lose their required PR path.

## Check merge methods and branch cleanup

- Read `mergeCommitAllowed`, `squashMergeAllowed`, and `rebaseMergeAllowed` for merge-method requests and branch enforcement checks. For a merge-method change, use [Check branch rules](branch-rules.md) to verify that the change preserves a usable PR merge path on the branches it affects.
- Check `deleteBranchOnMerge`. The baseline enables automatic head-branch deletion. Report the setting itself. Branch protections and fork settings can affect individual deletions.
