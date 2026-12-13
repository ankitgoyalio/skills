# Skills

Agent skills for auditing GitHub repository settings, resuming unfinished tasks, and writing Git commit messages and pull requests.

## Install

```sh
npx skills@latest add ankitgoyalio/skills
```

In Claude Code, choose the plugins you need.

```text
/plugin marketplace add ankitgoyalio/skills
/plugin install audit@ankitgoyal-skills
/plugin install resume@ankitgoyal-skills
/plugin install write@ankitgoyal-skills
```

## Skills

- [`audit-github-repo-settings`](./skills/audit/audit-github-repo-settings/SKILL.md) reports GitHub settings gaps and verifies fixes on re-audit. It has read-only scope.
- [`resume-task`](./skills/resume/resume-task/SKILL.md) checks what finished or is still running before continuing an unfinished task.
- [`write-git-message`](./skills/write/write-git-message/SKILL.md) writes a message and commits the selected changes.
- [`write-pr-message`](./skills/write/write-pr-message/SKILL.md) opens a pull request or updates its title and description.

In Codex, call a skill by name.

```text
$audit-github-repo-settings Audit this repository's settings
$resume-task Pick up where we left off
$write-git-message Commit the staged changes
$write-pr-message Open a pull request for this branch
```

## Resume unfinished work

From this checkout, install `resume-task` globally for all agents supported by the Skills CLI.

```sh
npx skills@latest add . --skill resume-task --global --agent '*'
```

You or an agent can invoke the skill at any point in a task, including mid-session or after a handoff. To resume automatically on reopen, the host must start a turn in the interrupted thread and ask the agent to use `resume-task`. In a fresh session, pass a handoff with the goal, constraints, last confirmed result, and any outstanding job IDs.

[Deprecated skills](./skills/deprecated/)
