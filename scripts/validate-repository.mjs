#!/usr/bin/env node

import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import MarkdownIt from "markdown-it";
import { parseDocument } from "yaml";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const defaultRoot = resolve(scriptDirectory, "..");
const argumentsList = process.argv.slice(2);
let root = defaultRoot;
let checkSkillsCli = true;

for (let index = 0; index < argumentsList.length; index += 1) {
  const argument = argumentsList[index];
  if (argument === "--root" && argumentsList[index + 1]) {
    root = resolve(argumentsList[index + 1]);
    index += 1;
  } else if (argument === "--skip-skills-cli") {
    checkSkillsCli = false;
  } else {
    console.error(`Unknown argument: ${argument}`);
    process.exit(2);
  }
}

const errors = [];
const report = (message) => errors.push(message);
const fromRoot = (path) => resolve(root, path);
const displayPath = (path) => relative(root, path) || ".";
const require = createRequire(import.meta.url);
const markdown = new MarkdownIt({ html: true });
const kebabCase = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isMapping(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

function stringArray(value) {
  return Array.isArray(value) && value.every(nonEmptyString);
}

function* walkFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) yield* walkFiles(path);
    else yield path;
  }
}

function readText(path) {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    report(`${displayPath(path)}: cannot be read (${error.message}).`);
    return undefined;
  }
}

function readJson(path) {
  const source = readText(path);
  if (source === undefined) return undefined;
  let value;
  try {
    value = JSON.parse(source);
  } catch (error) {
    report(`${displayPath(path)}: invalid JSON (${error.message}).`);
    return undefined;
  }
  if (!isMapping(value)) {
    report(`${displayPath(path)}: must be a JSON object.`);
    return undefined;
  }
  return value;
}

function readYaml(path, label) {
  const source = readText(path);
  return source === undefined ? undefined : parseYamlMapping(source, path, label);
}

function parseYamlMapping(source, path, label) {
  const document = parseDocument(source, { prettyErrors: true });
  if (document.errors.length > 0) {
    for (const error of document.errors) {
      report(`${displayPath(path)}: invalid YAML in ${label} (${error.message}).`);
    }
    return undefined;
  }
  let value;
  try {
    value = document.toJS();
  } catch (error) {
    report(`${displayPath(path)}: invalid YAML in ${label} (${error.message}).`);
    return undefined;
  }
  if (!isMapping(value)) {
    report(`${displayPath(path)}: ${label} must be a YAML mapping.`);
    return undefined;
  }
  return value;
}

function duplicates(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].filter(([, count]) => count > 1).map(([value]) => value);
}

function compareOrdered(actual, expected, label) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    report(`${label}: expected [${expected.join(", ")}], found [${actual.join(", ")}].`);
  }
}

function compareMembership(actual, expected, label) {
  compareOrdered([...actual].sort(), [...expected].sort(), label);
}

function titleFor(category) {
  return category.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function descriptionFor(description) {
  return `Skills for ${description.replace(/[.!?]+$/, "")}.`;
}

const agentsPath = fromRoot("AGENTS.md");
const agentsSource = readText(agentsPath) ?? "";
const categoryDefinitions = [...agentsSource.matchAll(/^- `([^`/]+)\/`: (.+)$/gm)].map((match) => ({
  name: match[1],
  description: match[2].trim(),
}));
const skillsRoot = fromRoot("skills");
const deprecatedDirectory = "deprecated";
const directoryCategories = existsSync(skillsRoot)
  ? readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== deprecatedDirectory)
    .map((entry) => entry.name)
    .sort()
  : [];
const expectedCategoryNames = categoryDefinitions.map(({ name }) => name);
for (const duplicate of duplicates(expectedCategoryNames)) {
  report(`AGENTS.md: category \`${duplicate}\` is defined more than once.`);
}
compareOrdered(directoryCategories, [...expectedCategoryNames].sort(), "skills/: category directories do not match AGENTS.md");

const skills = [];
const deprecatedRoot = resolve(skillsRoot, deprecatedDirectory);
if (existsSync(deprecatedRoot) && statSync(deprecatedRoot).isDirectory()) {
  for (const path of walkFiles(deprecatedRoot)) {
    if (/[/\\]skill\.md$/i.test(path)) {
      report(`${displayPath(path)}: deprecated skill entries must be named DEPRECATED-SKILL.md.`);
    }
  }
}
for (const category of directoryCategories) {
  const categoryPath = fromRoot(`skills/${category}`);
  const entries = readdirSync(categoryPath, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  let activeCount = 0;
  for (const directoryName of entries) {
    const directory = resolve(categoryPath, directoryName);
    const skillPath = resolve(directory, "SKILL.md");
    if (!existsSync(skillPath) || !statSync(skillPath).isFile()) {
      report(`${displayPath(directory)}: missing required SKILL.md file.`);
      continue;
    }
    activeCount += 1;
    const source = readText(skillPath);
    let frontmatter;
    if (source !== undefined) {
      const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
      if (!match) {
        report(`${displayPath(skillPath)}: missing YAML frontmatter delimited by opening and closing \`---\` lines.`);
      } else {
        frontmatter = parseYamlMapping(match[1], skillPath, "frontmatter");
      }
    }

    const name = frontmatter?.name;
    if (!nonEmptyString(name) || name.length > 64 || !kebabCase.test(name)) {
      report(`${displayPath(skillPath)}: frontmatter name must be 1–64 characters in lowercase kebab case.`);
    }
    if (nonEmptyString(name) && name !== directoryName) {
      report(`${displayPath(skillPath)}: frontmatter name \`${name}\` must match directory name \`${directoryName}\`.`);
    }
    const description = frontmatter?.description;
    if (!nonEmptyString(description) || [...description].length > 1024) {
      report(`${displayPath(skillPath)}: frontmatter description must be a non-empty string of at most 1024 characters.`);
    }

    const agentPath = resolve(directory, "agents/openai.yaml");
    let agent;
    if (!existsSync(agentPath)) {
      report(`${displayPath(directory)}: missing required agents/openai.yaml.`);
    } else {
      agent = readYaml(agentPath, "agent metadata");
      for (const field of ["display_name", "short_description"]) {
        const value = agent?.interface?.[field];
        if (typeof value !== "string" || value.trim() === "") {
          report(`${displayPath(agentPath)}: interface.${field} must be a non-empty string.`);
        }
      }
    }

    const disableInvocation = frontmatter?.["disable-model-invocation"] === true;
    const implicitInvocation = agent?.policy?.allow_implicit_invocation;
    if (frontmatter && "disable-model-invocation" in frontmatter && typeof frontmatter["disable-model-invocation"] !== "boolean") {
      report(`${displayPath(skillPath)}: disable-model-invocation must be a boolean when present.`);
    }
    if (agent?.policy !== undefined && !isMapping(agent.policy)) {
      report(`${displayPath(agentPath)}: policy must be a YAML mapping.`);
    }
    if (isMapping(agent?.policy) && "allow_implicit_invocation" in agent.policy && typeof implicitInvocation !== "boolean") {
      report(`${displayPath(agentPath)}: policy.allow_implicit_invocation must be a boolean when present.`);
    }
    if (disableInvocation && implicitInvocation !== false) {
      report(`${displayPath(agentPath)}: policy.allow_implicit_invocation must be false because SKILL.md sets disable-model-invocation: true.`);
    }
    if (!disableInvocation && implicitInvocation === false) {
      report(`${displayPath(agentPath)}: model-invoked skill must not set policy.allow_implicit_invocation to false.`);
    }

    skills.push({ category, directoryName, name, directory, skillPath });
  }
  if (activeCount === 0) report(`skills/${category}: category has no active skills.`);
}

const validSkillNames = skills.filter(({ name }) => typeof name === "string" && name.trim() !== "").map(({ name }) => name);
for (const duplicate of duplicates(validSkillNames)) {
  report(`skills/: frontmatter name \`${duplicate}\` is used by more than one skill; skill names must be unique.`);
}

const expectedByCategory = new Map(expectedCategoryNames.map((category) => [
  category,
  skills.filter((skill) => skill.category === category).map((skill) => skill.directoryName),
]));
const allExpectedNames = skills.map(({ directoryName }) => directoryName);
const allExpectedPaths = skills.map(({ category, directoryName }) => `./skills/${category}/${directoryName}`);

const skillsCatalog = readJson(fromRoot("skills.sh.json"));
if (skillsCatalog !== undefined) {
  if (!Array.isArray(skillsCatalog.groupings)) {
    report("skills.sh.json: `groupings` must be an array.");
  } else {
    const groupings = skillsCatalog.groupings;
    compareOrdered(groupings.map((group) => nonEmptyString(group?.title) ? group.title : null), categoryDefinitions.map(({ name }) => titleFor(name)), "skills.sh.json: category ordering or names do not match AGENTS.md");
    const listed = [];
    for (let index = 0; index < categoryDefinitions.length; index += 1) {
      const definition = categoryDefinitions[index];
      const group = groupings[index];
      if (!isMapping(group)) continue;
      const expectedDescription = descriptionFor(definition.description);
      if (group.description !== expectedDescription) {
        report(`skills.sh.json: category \`${titleFor(definition.name)}\` description must be \`${expectedDescription}\` to match AGENTS.md.`);
      }
      if (!stringArray(group.skills)) {
        report(`skills.sh.json: group ${index + 1} must contain a skills array of non-empty strings.`);
        continue;
      }
      listed.push(...group.skills);
      compareMembership(group.skills, expectedByCategory.get(definition.name) ?? [], `skills.sh.json: ${definition.name} membership is incorrect`);
    }
    for (const duplicate of duplicates(listed)) report(`skills.sh.json: skill \`${duplicate}\` appears more than once.`);
    for (const missing of allExpectedNames.filter((name) => !listed.includes(name))) report(`skills.sh.json: missing published skill \`${missing}\`.`);
    for (const stale of listed.filter((name) => !allExpectedNames.includes(name))) report(`skills.sh.json: stale or unknown skill \`${stale}\`.`);
  }
}

const marketplace = readJson(fromRoot(".claude-plugin/marketplace.json"));
const pluginNames = new Set();
if (marketplace !== undefined) {
  if (!nonEmptyString(marketplace.name) || !kebabCase.test(marketplace.name)) {
    report(".claude-plugin/marketplace.json: name must be in lowercase kebab case.");
  }
  if (!isMapping(marketplace.owner) || !nonEmptyString(marketplace.owner.name)) {
    report(".claude-plugin/marketplace.json: owner.name must be a non-empty string.");
  }
  if (!Array.isArray(marketplace.plugins)) {
    report(".claude-plugin/marketplace.json: `plugins` must be an array.");
  } else {
    const plugins = marketplace.plugins;
    compareOrdered(plugins.map((plugin) => nonEmptyString(plugin?.name) ? plugin.name : null), expectedCategoryNames, ".claude-plugin/marketplace.json: category ordering or names do not match AGENTS.md");
    const listed = [];
    for (let index = 0; index < categoryDefinitions.length; index += 1) {
      const definition = categoryDefinitions[index];
      const plugin = plugins[index];
      if (!isMapping(plugin)) continue;
      const pluginName = nonEmptyString(plugin.name) ? plugin.name : definition.name;
      if (nonEmptyString(plugin.name)) pluginNames.add(plugin.name);
      const pluginSource = resolveLocalDirectory(plugin.source);
      if (!pluginSource) {
        report(`.claude-plugin/marketplace.json: category \`${pluginName}\` source must point to a directory in this repository.`);
      }
      const skillsGrouping = skillsCatalog?.groupings?.[index];
      const expectedDescription = descriptionFor(definition.description);
      if (plugin.description !== expectedDescription) {
        report(`.claude-plugin/marketplace.json: category \`${pluginName}\` description must be \`${expectedDescription}\` to match AGENTS.md.`);
      }
      if (!stringArray(plugin.skills)) {
        report(`.claude-plugin/marketplace.json: category \`${pluginName}\` must contain a skills array of non-empty strings.`);
        continue;
      }
      listed.push(...plugin.skills);
      const expectedPaths = (expectedByCategory.get(definition.name) ?? []).map((name) => `./skills/${definition.name}/${name}`);
      compareMembership(plugin.skills, expectedPaths, `.claude-plugin/marketplace.json: ${definition.name} membership is incorrect`);
      for (const path of expectedPaths.filter((path) => plugin.skills.includes(path))) {
        if (pluginSource && resolve(pluginSource, path) !== fromRoot(path)) {
          report(`.claude-plugin/marketplace.json: skill path \`${path}\` does not point to the active skill from the plugin source.`);
        }
      }
      if (stringArray(skillsGrouping?.skills)) {
        compareOrdered(
          plugin.skills,
          skillsGrouping.skills.map((name) => `./skills/${definition.name}/${name}`),
          `.claude-plugin/marketplace.json: ${definition.name} skill ordering does not match skills.sh.json`,
        );
      }
    }
    for (const path of listed) {
      if (typeof path !== "string" || !/^\.\/skills\/[^/]+\/[^/]+$/.test(path)) {
        report(`.claude-plugin/marketplace.json: skill path \`${String(path)}\` must use ./skills/<category>/<skill-name>.`);
      } else if (!existsSync(fromRoot(path))) {
        report(`.claude-plugin/marketplace.json: skill path \`${path}\` does not resolve to a directory.`);
      } else if (!statSync(fromRoot(path)).isDirectory()) {
        report(`.claude-plugin/marketplace.json: skill path \`${path}\` does not resolve to a directory.`);
      }
    }
    for (const duplicate of duplicates(listed)) report(`.claude-plugin/marketplace.json: skill path \`${duplicate}\` appears more than once.`);
    for (const missing of allExpectedPaths.filter((path) => !listed.includes(path))) report(`.claude-plugin/marketplace.json: missing published skill path \`${missing}\`.`);
    for (const stale of listed.filter((path) => !allExpectedPaths.includes(path))) report(`.claude-plugin/marketplace.json: stale or unknown skill path \`${stale}\`.`);
  }
}

function resolveLocalDirectory(source) {
  if (!nonEmptyString(source) || !source.startsWith("./")) return undefined;
  if (source.split(/[/\\]/).includes("..")) return undefined;
  const path = fromRoot(source);
  return existsSync(path) && statSync(path).isDirectory() ? path : undefined;
}

const readmePath = fromRoot("README.md");
const readmeMarkdown = markdown.parse(readText(readmePath) ?? "", {});
const linkedSkillPaths = checkMarkdownLinks(readmePath, readmeMarkdown);
for (const { category, directoryName } of skills) {
  const expectedLink = `skills/${category}/${directoryName}/SKILL.md`;
  if (!linkedSkillPaths.has(expectedLink)) report(`README.md: missing a valid link to \`${expectedLink}\`.`);
}

for (const token of markdownTokens(readmeMarkdown)) {
  if (token.type !== "fence" && token.type !== "code_block" && token.type !== "code_inline") continue;
  for (const match of token.content.matchAll(/^\s*(?:\/|claude\s+)plugin\s+install\s+(\S+)/gm)) {
    const [pluginName, marketplaceName] = match[1].split("@");
    if (!pluginNames.has(pluginName) || marketplaceName !== marketplace?.name || match[1] !== `${pluginName}@${marketplaceName}`) {
      report(`README.md: Claude Code install identifier \`${match[1]}\` does not match .claude-plugin/marketplace.json.`);
    }
  }
}

checkMarkdownLinks(agentsPath, markdown.parse(agentsSource, {}));
const guidePath = fromRoot("SKILL_PUBLISHING.md");
if (existsSync(guidePath)) checkMarkdownFile(guidePath);
for (const { directory } of skills) {
  for (const path of walkFiles(directory)) {
    if (path.endsWith(".md")) checkMarkdownFile(path, directory);
  }
}

function checkMarkdownFile(path, skillDirectory) {
  const source = readText(path);
  if (source === undefined) return;
  const tokens = markdown.parse(source.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, ""), {});
  checkMarkdownLinks(path, tokens, skillDirectory);
}

function isOutside(directory, path) {
  const target = relative(directory, path);
  return target === ".." || target.startsWith(`..${sep}`) || isAbsolute(target);
}

function checkMarkdownLinks(path, tokens, skillDirectory) {
  const linked = new Set();
  for (const { target, navigable } of markdownTargets(tokens)) {
    if (/^[a-z][a-z\d+.-]*:/i.test(target) || target.startsWith("//")) continue;
    const pathPart = target.split(/[?#]/, 1)[0];
    if (pathPart === "") continue;
    let decoded;
    try {
      decoded = decodeURIComponent(pathPart);
    } catch {
      report(`${displayPath(path)}: repository-relative link \`${target}\` contains invalid URL encoding.`);
      continue;
    }
    const resolved = resolve(dirname(path), decoded);
    if (isAbsolute(decoded)) {
      report(`${displayPath(path)}: local link \`${target}\` must be repository-relative.`);
    } else if (isOutside(root, resolved)) {
      report(`${displayPath(path)}: repository-relative link \`${target}\` points outside the repository.`);
    } else if (skillDirectory && isOutside(skillDirectory, resolved)) {
      report(`${displayPath(path)}: local link \`${target}\` points outside the skill directory.`);
    } else if (!existsSync(resolved)) {
      report(`${displayPath(path)}: repository-relative link \`${target}\` does not resolve.`);
    } else if (skillDirectory && isOutside(realpathSync(skillDirectory), realpathSync(resolved))) {
      report(`${displayPath(path)}: local link \`${target}\` resolves outside the skill directory.`);
    } else if (navigable) {
      linked.add(relative(root, resolved).split(sep).join("/"));
    }
  }
  return linked;
}

function* markdownTokens(tokens) {
  for (const token of tokens) {
    yield token;
    if (token.type !== "image" && token.children) yield* markdownTokens(token.children);
  }
}

function* markdownTargets(tokens) {
  for (const token of markdownTokens(tokens)) {
    if (token.type === "link_open") yield { target: token.attrGet("href"), navigable: true };
    if (token.type === "image") yield { target: token.attrGet("src"), navigable: false };
    if (token.type === "html_block" || token.type === "html_inline") {
      const html = token.content.replace(/<!--[\s\S]*?(?:-->|$)/g, "");
      for (const tag of html.matchAll(/<(a|img)\b[^>]*>/gi)) {
        const navigable = tag[1].toLowerCase() === "a";
        const attribute = navigable ? "href" : "src";
        const match = tag[0].match(new RegExp(`\\s${attribute}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
        if (match) yield { target: match[1] ?? match[2] ?? match[3], navigable };
      }
    }
  }
}

if (checkSkillsCli) {
  const cli = require.resolve("skills/bin/cli.mjs");
  const result = spawnSync(process.execPath, [cli, "add", ".", "--list"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, CI: "1", NO_COLOR: "1", FORCE_COLOR: "0" },
    timeout: 120_000,
  });
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001B\[[0-?]*[ -/]*[@-~]/g, "");
  const expectedEmptyListing = skills.length === 0
    && result.status === 1
    && output.includes("[SKILLS_NO_VALID_SKILLS]");
  if (result.error) {
    report(`skills CLI: could not list skills (${result.error.message}).`);
  } else if (result.status !== 0 && !expectedEmptyListing) {
    report(`skills CLI: listing command failed with exit code ${result.status}.\n${output.trim()}`);
  } else if (!expectedEmptyListing) {
    const lines = output.split(/\r?\n/).map((line) => line.trimEnd());
    const categoryIndexes = [];
    for (const definition of categoryDefinitions) {
      const title = titleFor(definition.name);
      const indexes = lines.map((line, index) => line === title ? index : -1).filter((index) => index >= 0);
      if (indexes.length !== 1) {
        report(`skills CLI: expected category \`${title}\` exactly once, found ${indexes.length}.`);
      }
      categoryIndexes.push(indexes[0] ?? -1);
    }
    const validCategoryIndexes = categoryIndexes.filter((index) => index >= 0);
    if (validCategoryIndexes.some((index, position) => position > 0 && index <= validCategoryIndexes[position - 1])) {
      report("skills CLI: discovered categories are not in the order defined by AGENTS.md.");
    }
    for (let categoryIndex = 0; categoryIndex < categoryDefinitions.length; categoryIndex += 1) {
      const start = categoryIndexes[categoryIndex];
      if (start < 0) continue;
      const nextHeading = lines.findIndex((line, index) => index > start && (line === "General" || categoryIndexes.includes(index)));
      const end = nextHeading >= 0 ? nextHeading : lines.length;
      const block = lines.slice(start + 1, end);
      const expectedNames = expectedByCategory.get(categoryDefinitions[categoryIndex].name) ?? [];
      // The installer owns display order inside a group. Catalog order is checked above.
      const discovered = block.flatMap((line) => {
        const skill = line.match(/^[│|] {4}([a-z0-9-]+)$/);
        return skill ? [skill[1]] : [];
      });
      compareMembership(discovered, expectedNames, `skills CLI: ${categoryDefinitions[categoryIndex].name} discovery has incorrect membership`);
    }
    const countMatch = output.match(/Found\s+(\d+)\s+skills?/i);
    if (!countMatch || Number(countMatch[1]) !== skills.length) {
      report(`skills CLI: expected it to report ${skills.length} discovered skills, but found ${countMatch?.[1] ?? "no count"}.`);
    }
  }
}

if (errors.length > 0) {
  console.error(`Repository validation failed with ${errors.length} problem${errors.length === 1 ? "" : "s"}:`);
  for (const [index, error] of errors.entries()) console.error(`\n${index + 1}. ${error}`);
  process.exit(1);
}

console.log(`Repository validation passed: ${skills.length} skills across ${categoryDefinitions.length} categories${checkSkillsCli ? ", including skills CLI discovery" : ""}.`);
