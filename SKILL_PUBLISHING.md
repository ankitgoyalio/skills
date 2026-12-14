# Skill publishing

## Change the published collection

1. Put active skills in `skills/<category>/<skill-name>/`. Match the directory name to the `name` in `SKILL.md`.
2. Update both catalogs with the skill change. Use the frontmatter name in [skills.sh.json](skills.sh.json) and the path `./skills/<category>/<skill-name>` in the [marketplace](.claude-plugin/marketplace.json). List each active skill once in each catalog. Keep category names, descriptions, membership, and order aligned.
3. For a new category, add the directory, a bullet in [AGENTS.md](AGENTS.md) in the form ``- `category/`: description``, and groups in both catalogs. Use `Skills for <description>.` in the catalog descriptions. Remove the category directory, bullet, and groups when its final skill leaves.
4. Update [README.md](README.md) so each active skill links to its `SKILL.md`.

Content-only edits with the same name, path, and category go straight to validation.

## Deprecate a skill

Move the skill to `skills/deprecated/<category>/<skill-name>/` and rename its entry to `DEPRECATED-SKILL.md` to keep it out of installer discovery. Remove its entries from both catalogs and the active skill list in the README.

## Verify discovery

Install [pnpm](https://pnpm.io/installation) at the version pinned in [package.json](package.json). On a fresh checkout, run `pnpm install --frozen-lockfile` with Node.js 22.20 or later. Run `pnpm run validate` to check discovery with the pinned Skills CLI. An empty collection produces `No skills found`.
