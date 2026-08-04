import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const skillDir = join(root, "skill", "technical-blogging");

const requiredReferences = [
  "phase-brief.md",
  "base-contract.md",
  "draft-template.md",
  "ledger-reference.md",
  "compaction-reference.md",
  "content-memory-reference.md",
  "evidence-reference.md",
  "writing-reference.md",
  "review-reference.md",
];

test("SKILL.md exists with valid frontmatter and linked references", async () => {
  const content = await readFile(join(skillDir, "SKILL.md"), "utf8");
  assert.match(content, /^---\nname: technical-blogging\ndescription:/);
  for (const ref of requiredReferences) {
    assert.ok(content.includes(`- \`${ref}\``));
  }
});

for (const name of requiredReferences) {
  test(`reference ${name} exists and declares a boundary`, async () => {
    const content = await readFile(join(skillDir, "references", name), "utf8");
    assert.match(content, /^---\nname: /);
    assert.match(
      content,
      /\n## (Boundary|Rule|Invariant|Forbidden|Allowed|Required metadata)/,
    );
  });
}

test("SKILL.md avoids publishing, shell, and auto-invocation claims", async () => {
  const content = await readFile(join(skillDir, "SKILL.md"), "utf8");
  assert.doesNotMatch(content, /shell|automatic approval|skill invocation/i);
});

test("SKILL.md description stays focused on trigger conditions", async () => {
  const content = await readFile(join(skillDir, "SKILL.md"), "utf8");
  const description = content.match(/^description: (.+)$/m)?.[1] ?? "";
  assert.ok(description.length > 10);
  assert.ok(description.length <= 300);
  assert.doesNotMatch(description, /workflow|steps|phase-brief/i);
});
