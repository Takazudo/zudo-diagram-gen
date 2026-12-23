import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';
import { bumpRelease, checkRelease, readVersions } from '../scripts/npm-release.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = [
  'packages/diagram-gen/package.json',
  'packages/diagram-gen/src/scaffold.mjs',
  'packages/create-zudo-diagram-gen/package.json',
  'packages/create-zudo-diagram-gen/src/scaffold.generated.mjs',
];
async function fixture() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'npm-release-'));
  for (const file of files) await cp(path.join(root, file), path.join(directory, file));
  await mkdir(path.join(directory, 'releases'));
  return directory;
}

test('a bump moves every version together and needs release notes', async () => {
  const directory = await fixture();
  const version = bumpRelease('minor', directory);
  assert.deepEqual([...new Set(Object.values(readVersions(directory)))], [version]);
  assert.throws(() => checkRelease(version, directory), /notes are missing/);
  await writeFile(path.join(directory, `releases/npm-v${version}.md`), 'Notes\n');
  assert.equal(checkRelease(version, directory).tag, `npm-v${version}`);
});

test('one version left behind blocks the release', async () => {
  const directory = await fixture();
  const version = bumpRelease('patch', directory);
  const file = path.join(directory, files[2]);
  const manifest = JSON.parse(await readFile(file, 'utf8'));
  await writeFile(file, JSON.stringify({ ...manifest, version: '0.0.1' }));
  assert.throws(() => checkRelease(version, directory), /initializer is 0\.0\.1/);
});
