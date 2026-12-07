# Skills

Agent skills for writing Git commit messages and pull requests.

## Install

```sh
npx skills@latest add ankitgoyalio/skills
```

In Claude Code, install the Write plugin.

```text
/plugin marketplace add ankitgoyalio/skills
/plugin install write@ankitgoyal-skills
```

## Skills

- [`write-git-message`](./skills/write/write-git-message/SKILL.md) writes a message and commits the selected changes.
- [`write-pr-message`](./skills/write/write-pr-message/SKILL.md) opens a pull request or updates its title and description.

In Codex, call a skill by name.

```text
$write-git-message Commit the staged changes
$write-pr-message Open a pull request for this branch
```

[Deprecated skills](./skills/deprecated/)
