# Check optional settings

## Check release labels

Read the [release notes configuration path](https://docs.github.com/en/rest/releases/releases#generate-release-notes-content-for-a-release) selected by the user or the release workflow from the intended ref. With no path specified, look for `.github/release.yml` and `.github/release.yaml`. If both exist and the workflow leaves the choice unclear, ask which file to audit. If both are confirmed absent, report that GitHub uses its default configuration. Report unreadable configuration as **Unknown**.

Compare the selected file's concrete category and exclusion labels with `gh api --paginate repos/OWNER/REPO/labels`. Treat `*` as the catch-all. Report missing labels for creation and preserve existing labels unless deletion is explicitly requested.

## Check Pages

For a repository with an `actions/deploy-pages` workflow, check for `build_type: workflow` using the [Pages API](https://docs.github.com/en/rest/pages/pages). Verify access and eligibility before treating a missing site as a setup task.

## Check security features

Read `security_and_analysis` from [Get a repository](https://docs.github.com/en/rest/repos/repos#get-a-repository). If GitHub omits the block, mark those settings **Unknown** and report that visibility depends on repository or organization permissions. Read other controls from [Dependabot alerts](https://docs.github.com/en/rest/repos/repos#check-if-vulnerability-alerts-are-enabled-for-a-repository), [private vulnerability reporting](https://docs.github.com/en/rest/repos/repos#check-if-private-vulnerability-reporting-is-enabled-for-a-repository), or [CodeQL default setup](https://docs.github.com/en/rest/code-scanning/code-scanning#get-a-codeql-default-setup-configuration). Check availability for the repository's visibility and plan.

## Check Actions permissions

Read the requested control from the [Actions permissions API](https://docs.github.com/en/rest/actions/permissions). Check availability for the repository's visibility and plan, and account for inherited policy when reporting the effective setting.
