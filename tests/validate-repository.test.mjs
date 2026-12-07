import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const validator = resolve(repositoryRoot, "scripts/validate-repository.mjs");

function fixture() {
  const root = mkdtempSync(resolve(tmpdir(), "skills-validation-"));
  const skill = "skills/write/example-skill";
  const description = "Skills for writing examples.";
  const marketplace = "example-skills";
  mkdirSync(resolve(root, skill, "agents"), { recursive: true });
  mkdirSync(resolve(root, ".claude-plugin"));
  writeFileSync(resolve(root, "AGENTS.md"), "[Publishing](SKILL_PUBLISHING.md)\n\n- `write/`: writing examples\n");
  writeFileSync(resolve(root, "SKILL_PUBLISHING.md"), "[Catalog](skills.sh.json)\n");
  writeFileSync(resolve(root, "README.md"), `[Example skill](./${skill}/SKILL.md)\n\n\`\`\`text\n/plugin install write@${marketplace}\n\`\`\`\n`);
  writeFileSync(resolve(root, skill, "SKILL.md"), "---\nname: example-skill\ndescription: Write an example.\n---\n\n[Standards](STANDARDS.md)\n");
  writeFileSync(resolve(root, skill, "STANDARDS.md"), "[Template](TEMPLATE.md)\n");
  writeFileSync(resolve(root, skill, "TEMPLATE.md"), "Example message.\n");
  writeFileSync(resolve(root, skill, "agents/openai.yaml"), "interface:\n  display_name: Example skill\n  short_description: Write an example\n");
  writeFileSync(resolve(root, "skills.sh.json"), JSON.stringify({
    groupings: [{ title: "Write", description, skills: ["example-skill"] }],
  }));
  writeFileSync(resolve(root, ".claude-plugin/marketplace.json"), JSON.stringify({
    name: marketplace,
    owner: { name: "Example" },
    plugins: [{ name: "write", source: "./", description, skills: [`./${skill}`] }],
  }));
  return root;
}

function validate(root, { checkSkillsCli = false, env = process.env } = {}) {
  const args = [validator, "--root", root];
  if (!checkSkillsCli) args.push("--skip-skills-cli");
  return spawnSync(process.execPath, args, {
    encoding: "utf8",
    env,
  });
}

function mutateJson(root, path, mutation) {
  const absolutePath = resolve(root, path);
  const value = JSON.parse(readFileSync(absolutePath, "utf8"));
  mutation(value);
  writeFileSync(absolutePath, `${JSON.stringify(value, null, 2)}\n`);
}

function rejectsMutation(name, mutation, ...expectedMessages) {
  test(name, () => {
    const root = fixture();
    try {
      mutation(root);
      const result = validate(root);
      assert.notEqual(result.status, 0, result.stdout);
      for (const message of expectedMessages) assert.match(result.stderr, message);
      assert.doesNotMatch(result.stderr, /TypeError:/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}

test("accepts the repository fixture", () => {
  const root = fixture();
  try {
    const result = validate(root, { checkSkillsCli: true, env: { ...process.env, TERM: "linux" } });
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("accepts an empty active collection with deprecated skills", () => {
  const root = fixture();
  try {
    const deprecatedSkill = resolve(root, "skills/deprecated/write/example-skill");
    mkdirSync(deprecatedSkill, { recursive: true });
    const skill = readFileSync(resolve(root, "skills/write/example-skill/SKILL.md"));
    writeFileSync(resolve(deprecatedSkill, "DEPRECATED-SKILL.md"), skill);
    rmSync(resolve(root, "skills/write"), { recursive: true });
    writeFileSync(resolve(root, "AGENTS.md"), "# Skill repository\n");
    writeFileSync(resolve(root, "README.md"), "[Deprecated skills](./skills/deprecated/)\n");
    mutateJson(root, "skills.sh.json", (catalog) => { catalog.groupings = []; });
    mutateJson(root, ".claude-plugin/marketplace.json", (catalog) => { catalog.plugins = []; });
    const result = validate(root, { checkSkillsCli: true });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /0 skills across 0 categories, including skills CLI discovery/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

rejectsMutation("rejects a missing catalog entry", (root) => {
  mutateJson(root, "skills.sh.json", (catalog) => {
    catalog.groupings.find((group) => group.title === "Write").skills.shift();
  });
}, /missing published skill `example-skill`/);

rejectsMutation("rejects a duplicate catalog entry", (root) => {
  mutateJson(root, ".claude-plugin/marketplace.json", (catalog) => {
    const plugin = catalog.plugins.find((plugin) => plugin.name === "write");
    plugin.skills.push(plugin.skills[0]);
  });
}, /skill path `.\/skills\/write\/example-skill` appears more than once/);

rejectsMutation("rejects a stale catalog entry", (root) => {
  mutateJson(root, ".claude-plugin/marketplace.json", (catalog) => {
    const plugin = catalog.plugins.find((plugin) => plugin.name === "write");
    plugin.skills[0] = "./skills/write/removed-skill";
  });
}, /stale or unknown skill path `.\/skills\/write\/removed-skill`/);

rejectsMutation("rejects mismatched skill frontmatter", (root) => {
  const path = resolve(root, "skills/write/example-skill/SKILL.md");
  writeFileSync(path, readFileSync(path, "utf8").replace("name: example-skill", "name: wrong-name"));
}, /frontmatter name `wrong-name` must match directory name `example-skill`/);

rejectsMutation("rejects missing instructions in an active skill and the root publishing guide", (root) => {
  rmSync(resolve(root, "SKILL_PUBLISHING.md"));
  rmSync(resolve(root, "skills/write/example-skill/TEMPLATE.md"));
}, /AGENTS\.md: repository-relative link `SKILL_PUBLISHING\.md` does not resolve/,
   /STANDARDS\.md: repository-relative link `TEMPLATE\.md` does not resolve/);

rejectsMutation("rejects local instructions outside the installed skill directory", (root) => {
  writeFileSync(resolve(root, "SHARED.md"), "Shared guidance.\n");
  const skillPath = resolve(root, "skills/write/example-skill/SKILL.md");
  const link = "[Shared guidance](../../../SHARED.md)\n";
  writeFileSync(skillPath, `${readFileSync(skillPath, "utf8")}\n${link}`);
  writeFileSync(resolve(root, "skills/write/example-skill/STANDARDS.md"), link);
}, /SKILL\.md: .* points outside the skill directory/,
   /STANDARDS\.md: .* points outside the skill directory/);

rejectsMutation("ignores skill links in README comments and code fences", (root) => {
  const link = "[Example skill](./skills/write/example-skill/SKILL.md)";
  writeFileSync(resolve(root, "README.md"), `<!-- ${link} -->\n\n\`\`\`md\n${link}\n\`\`\`\n`);
}, /README\.md: missing a valid link/);

rejectsMutation("ignores links in image alt text and checks the image source", (root) => {
  writeFileSync(resolve(root, "README.md"), "![[Example skill](./skills/write/example-skill/SKILL.md)](badge.svg)\n");
}, /README\.md: missing a valid link/, /repository-relative link `badge\.svg` does not resolve/);

test("accepts a clickable README badge and a valid inline install command", () => {
  const root = fixture();
  try {
    writeFileSync(resolve(root, "badge.svg"), "<svg/>\n");
    writeFileSync(resolve(root, "README.md"), "[![Example skill](badge.svg)](./skills/write/example-skill/SKILL.md)\n\nRun `/plugin install write@example-skills`.\n");
    const result = validate(root);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

rejectsMutation("rejects live entry filenames in deprecated skills", (root) => {
  mkdirSync(resolve(root, "skills/deprecated/write/old-skill"), { recursive: true });
  writeFileSync(resolve(root, "skills/deprecated/write/old-skill/SKILL.md"), "---\nname: old-skill\ndescription: An old skill.\n---\n");
}, /deprecated skill entries must be named DEPRECATED-SKILL.md/);

rejectsMutation("rejects incomplete skill directories and empty categories", (root) => {
  rmSync(resolve(root, "skills/write/example-skill/SKILL.md"));
}, /example-skill: missing required SKILL.md file/, /skills\/write: category has no active skills/);

rejectsMutation("rejects invalid Agent Skills frontmatter", (root) => {
  writeFileSync(
    resolve(root, "skills/write/example-skill/SKILL.md"),
    `---\nname: BAD--NAME\ndescription: ${"x".repeat(1025)}\n---\n`,
  );
}, /frontmatter name must be.*lowercase kebab case/, /description must be.*1024 characters/);

rejectsMutation("rejects missing marketplace fields and an invalid README install identifier", (root) => {
  mutateJson(root, ".claude-plugin/marketplace.json", (catalog) => {
    catalog.name = "renamed-skills";
    delete catalog.owner;
    delete catalog.plugins[0].source;
  });
}, /owner\.name must be a non-empty string/,
   /source must point to a directory in this repository/,
   /Claude Code install identifier `write@example-skills` does not match/);

rejectsMutation("rejects an invalid inline README install identifier", (root) => {
  const readmePath = resolve(root, "README.md");
  writeFileSync(readmePath, `${readFileSync(readmePath, "utf8")}\nRun \`claude plugin install write@wrong-skills\`.\n`);
}, /Claude Code install identifier `write@wrong-skills` does not match/);

rejectsMutation("reports YAML conversion failures in frontmatter and agent metadata together", (root) => {
  writeFileSync(resolve(root, "skills/write/example-skill/SKILL.md"), "---\nname: *missingName\ndescription: Example.\n---\n");
  writeFileSync(resolve(root, "skills/write/example-skill/agents/openai.yaml"), "interface: *missingInterface\n");
}, /SKILL\.md: invalid YAML in frontmatter .*Unresolved alias/,
   /openai\.yaml: invalid YAML in agent metadata .*Unresolved alias/);

rejectsMutation("reports malformed mapping types together", (root) => {
  writeFileSync(resolve(root, ".claude-plugin/marketplace.json"), "null\n");
  writeFileSync(resolve(root, "skills.sh.json"), "null\n");
  const agentPath = resolve(root, "skills/write/example-skill/agents/openai.yaml");
  writeFileSync(agentPath, `${readFileSync(agentPath, "utf8")}policy: true\n`);
}, /marketplace\.json: must be a JSON object/,
   /skills\.sh\.json: must be a JSON object/,
   /policy must be a YAML mapping/);

rejectsMutation("rejects non-string catalog entries without crashing", (root) => {
  mutateJson(root, "skills.sh.json", (catalog) => {
    catalog.groupings[0].skills.push({ toString: "not a function" });
  });
  mutateJson(root, ".claude-plugin/marketplace.json", (catalog) => {
    catalog.plugins[0].skills.push({ toString: "not a function" });
  });
}, /skills\.sh\.json: group 1 must contain a skills array of non-empty strings/,
   /marketplace\.json: category `write` must contain a skills array of non-empty strings/);
