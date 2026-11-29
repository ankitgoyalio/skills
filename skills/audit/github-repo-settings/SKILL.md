---
name: github-repo-settings
description: Audit GitHub repository settings and apply approved changes with gh. Use for Wiki, Issues and pull request access, merge settings, branch protection, and explicitly scoped Security or Actions settings.
---

1. Run `gh --version`. If `gh` is missing, ask the user to [install GitHub CLI](https://cli.github.com/) and stop before auditing. Use `gh` for all GitHub reads and writes.
2. Follow [Audit](GITHUB_STANDARDS.md#audit) and [Recommendations](GITHUB_STANDARDS.md#recommendations) to produce the read-only overview. For settings the user explicitly requests beyond the baseline, read [Additional settings](GITHUB_STANDARDS.md#additional-settings).
3. Once the user approves specific changes or all actionable recommendations, follow [Apply and verify](GITHUB_STANDARDS.md#apply-and-verify).
