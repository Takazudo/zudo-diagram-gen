import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

export const names = [
  'l-release',
  'l-release-audit',
  'l-release-recover',
  'l-zudo-bump',
  'l-deps-bump',
];
export const aliases = new Map([
  ['l-make-release', 'plugin'],
  ['l-make-npm-release', 'npm'],
]);

function regular(root, file) {
  let path = root;
  for (const part of file.split('/')) {
    path = join(path, part);
    assert(!lstatSync(path).isSymbolicLink(), path);
  }
  return readFileSync(path, 'utf8');
}

export function scope(root) {
  const common = regular(root, 'AGENTS.md');
  assert(common.trim() && !/^\s*@.*CLAUDE\.md/im.test(common), root);
  assert.equal(regular(root, 'CLAUDE.md'), '@AGENTS.md\n');
}

export function check(root = '.', write = false) {
  scope(root);
  for (const name of [...names, ...aliases.keys()]) {
    const destination = aliases.get(name);
    const target = destination ? 'l-release' : name;
    const file = `.agents/skills/${target}/SKILL.md`;
    const source = regular(root, file);
    const meta = /^---\nname: (\S+)\ndescription: (.+)\n([\s\S]*?)---\n([\s\S]+)/.exec(source);
    assert(
      meta && meta[1] === target && meta[4].trim() && !meta[4].includes('../../../.agents/'),
      file,
    );
    assert(!lstatSync(join(root, '.codex/skills', name), { throwIfNoEntry: false }), name);
    if (destination)
      assert(!lstatSync(join(root, '.agents/skills', name), { throwIfNoEntry: false }), name);
    for (const client of ['.claude', '.grok']) {
      const entry = `${client}/skills/${name}/SKILL.md`;
      const description = destination ? `Legacy release command for ${destination} only.` : meta[2];
      const content = `---
name: ${name}
description: ${description}
user-invocable: true
${target === 'l-release-audit' ? '' : 'disable-model-invocation: true\n'}---

Read [the canonical procedure](../../../${file}) from repository root path \`${file}\`. Stop if missing. Invoke \`${target}${destination ? ' ' + destination : ''}\` with all original arguments unchanged and in order, including \`$ARGUMENTS\`. Reject conflicting destinations.
`;
      if (write) {
        let dir = root;
        for (const part of [client, 'skills', name]) {
          dir = join(dir, part);
          if (!lstatSync(dir, { throwIfNoEntry: false })) mkdirSync(dir);
          assert(lstatSync(dir).isDirectory(), dir);
        }
        const stat = lstatSync(join(root, entry), { throwIfNoEntry: false });
        assert(!stat || stat.isFile(), entry);
        writeFileSync(join(root, entry), content);
      }
      assert.equal(regular(root, entry), content, entry);
    }
  }
}
if (import.meta.main) check('.', process.argv.includes('--write'));
