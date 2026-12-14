# Skills

Agent skills for auditing GitHub repository settings and writing Git commit messages and pull requests.

## Install

```sh
pnpm dlx skills@latest add ankitgoyalio/skills
```

In Claude Code, install the Audit or Write plugin.

```text
/plugin marketplace add ankitgoyalio/skills
/plugin install audit@ankitgoyal-skills
/plugin install write@ankitgoyal-skills
```

## Skills

- [`audit-github-repo-settings`](./skills/audit/audit-github-repo-settings/SKILL.md) reports GitHub settings gaps and verifies fixes on re-audit. It has read-only scope.
- [`write-git-message`](./skills/write/write-git-message/SKILL.md) writes a message and commits the selected changes.
- [`write-pr-message`](./skills/write/write-pr-message/SKILL.md) opens a pull request or updates its title and description.

In Codex, call a skill by name.

```text
$audit-github-repo-settings Audit this repository's settings
$write-git-message Commit the staged changes
$write-pr-message Open a pull request for this branch
```

[Deprecated skills](./skills/deprecated/)

## Security review

Run `pnpm run scan:skills` to audit the published collection locally with Cisco Skill Scanner. Relevant PRs also require a paid Astra review that sends published skill contents to OpenAI. See [Skill security](SKILL_SECURITY.md) for setup, individual scans, CI reports and finding reviews.
