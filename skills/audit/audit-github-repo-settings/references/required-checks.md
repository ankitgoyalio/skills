# Check required status checks

Use [branch selection and effective rules](branch-rules.md#select-the-branch) to identify the applicable policies.

Read configured requirements from each effective ruleset's `required_status_checks` rule (`context` and `integration_id`) and classic protection's `required_status_checks` (`checks` with `app_id`, or legacy `contexts`). Report the configured checks and their source independently of run evidence.

Use `gh pr checks` on representative PRs and inspect workflow triggers and filters to verify coverage. Include applicable matrix jobs and `merge_group` runs for branches using a merge queue. When run evidence is unavailable, report coverage as **Unknown** and retain the configured requirements. Propose checks that report for every PR subject to the rule.

For an app-pinned requirement, identify the commit GitHub evaluates for the PR or merge group. List [check runs for that SHA](https://docs.github.com/en/rest/checks/runs#list-check-runs-for-a-git-reference) with `gh api --paginate 'repos/OWNER/REPO/commits/SHA/check-runs?filter=all'`. Count a run as evidence only when both its `name` and `app.id` match the configured context and app ID.

If the commit-level list has no match, page through [check suites for that SHA](https://docs.github.com/en/rest/checks/suites#list-check-suites-for-a-git-reference) with `gh api --paginate repos/OWNER/REPO/commits/SHA/check-suites`. The commit-level runs endpoint covers only the 1,000 most recent suites. Search [runs in each suite](https://docs.github.com/en/rest/checks/runs#list-check-runs-in-a-check-suite) regardless of producer, using `gh api --method GET --paginate repos/OWNER/REPO/check-suites/SUITE_ID/check-runs -f check_name=CONTEXT -f filter=all`. Keep same-name runs from every app as source evidence. Stop when the expected app's matching run is found or the suite scan is complete.

Report a source mismatch only after completing the suite scan and finding same-name results exclusively from verified other apps. If the scan finds no same-name result, report that no matching run was observed. Mark coverage **Unknown** when the evidence is incomplete, such as an unreadable suite or a status-only result without a verifiable app ID.
