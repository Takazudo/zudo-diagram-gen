import { readdirSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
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

function registrations(root) {
  const managed = new Set([...names, ...aliases.keys()]);
  for (const client of ['.agents', '.claude', '.grok', '.codex']) {
    const base = join(root, client, 'skills');
    if (!lstatSync(base, { throwIfNoEntry: false })) continue;
    assert(lstatSync(join(root, client)).isDirectory() && lstatSync(base).isDirectory(), base);
    for (const entry of readdirSync(base, { recursive: true, withFileTypes: true })) {
      const path = join(entry.parentPath, entry.name);
      assert(!entry.isSymbolicLink(), path);
      if (!entry.isFile() || entry.name.toLowerCase() !== 'skill.md') continue;
      const front = readFileSync(path, 'utf8').split(/^---\s*$/m)[1] ?? '';
      const declared = /^\s*["']?name["']?\s*:\s*["']?([\w-]+)/m.exec(front)?.[1];
      const folder = basename(entry.parentPath);
      for (const name of [declared, folder]) {
        if (!managed.has(name)) continue;
        assert(
          client !== '.codex' &&
            !(client === '.agents' && aliases.has(name)) &&
            path === join(base, name, 'SKILL.md'),
          'Duplicate registration: ' + path,
        );
      }
    }
  }
}

export function check(root = '.', write = false) {
  scope(root);
  registrations(root);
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

Read [the canonical procedure](../../../${file}) from repository root path \`${file}\`. Stop if missing. Follow that file directly in this context without invoking a skill by name. Use this exact argument sequence with original quoting \`${destination ? destination + ' ' : ''}$ARGUMENTS\`.${destination ? ' Reject any additional destination.' : target === 'l-release' ? ' Require exactly one leading plugin or npm destination.' : ''}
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
