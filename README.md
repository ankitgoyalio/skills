# Skills

Agent skills for studying visual references, designing and reviewing interfaces, auditing feature coverage and GitHub repository settings, resuming unfinished tasks, and writing Git commit messages and pull request descriptions.

## Install

```sh
pnpx skills@latest add ankitgoyalio/skills
```

In Claude Code, choose the plugins you need.

```text
/plugin marketplace add ankitgoyalio/skills
/plugin install audit@ankitgoyal-skills
/plugin install design@ankitgoyal-skills
/plugin install resume@ankitgoyal-skills
/plugin install write@ankitgoyal-skills
```

## Skills

- [`audit-feature-coverage`](./skills/audit/audit-feature-coverage/SKILL.md) finds where a feature is missing or behaves inconsistently across supported ways of using it.
- [`audit-github-repo-settings`](./skills/audit/audit-github-repo-settings/SKILL.md) reports GitHub settings gaps and verifies fixes on re-audit. It has read-only scope.
- [`study-reference`](./skills/audit/study-reference/SKILL.md) studies webpages, screenshots and recordings to recommend what to borrow, adapt, combine or skip for your project. It also supports standalone audits, comparisons, inventories and design token extraction.
- [`design-taste`](./skills/design/design-taste/SKILL.md) designs, critiques and refines interfaces around what users need to notice and do.
- [`resume-task`](./skills/resume/resume-task/SKILL.md) checks what finished or is still running before continuing an unfinished task.
- [`write-git-message`](./skills/write/write-git-message/SKILL.md) writes a message and commits the selected changes.
- [`write-pr-message`](./skills/write/write-pr-message/SKILL.md) opens a pull request or updates its title and description.

In Codex, call a skill by name.

```text
$audit-feature-coverage Can users find and restore archived projects everywhere they can archive them?
$audit-github-repo-settings Audit this repository's settings
$study-reference What can we borrow from these two screenshots for our orders table while keeping the same number of rows visible?
$design-taste Refine the orders table so I can spot late shipments without losing rows on screen.
$resume-task Pick up where we left off
$write-git-message Commit the staged changes
$write-pr-message Open a pull request for this branch
```

## Resume unfinished work

From this checkout, install `resume-task` globally for all agents supported by the Skills CLI.

```sh
pnpx skills@latest add . --skill resume-task --global --agent '*'
```

You or an agent can invoke the skill at any point in a task, including mid-session or after a handoff. To resume automatically on reopen, the host must start a turn in the interrupted thread and ask the agent to use `resume-task`. In a fresh session, pass a handoff with the goal, constraints, last confirmed result, and any outstanding job IDs.

[Deprecated skills](./skills/deprecated/)

## Security review

Run `pnpm run scan:skills` to audit the published collection locally with Cisco Skill Scanner. Relevant PRs also require a paid Astra review that sends published skill contents to OpenAI. See [Skill security](SKILL_SECURITY.md) for setup, individual scans, CI reports and finding reviews.
