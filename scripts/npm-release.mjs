/** Version checks for the npm release of the engine and initializer; it never publishes. */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nextVersion, parseVersion } from './plugin-release.mjs';

const manifests = {
  engine: 'packages/diagram-gen/package.json',
  initializer: 'packages/create-zudo-diagram-gen/package.json',
};
const constants = {
  'engine VERSION': 'packages/diagram-gen/src/scaffold.mjs',
  'initializer VERSION': 'packages/create-zudo-diagram-gen/src/scaffold.generated.mjs',
};
const versionPattern = /^export const VERSION = '([^']+)';$/m;
const defaultRoot = fileURLToPath(new URL('..', import.meta.url));

export function readVersions(root = defaultRoot) {
  const read = (file) => readFileSync(path.join(root, file), 'utf8');
  return {
    ...Object.fromEntries(
      Object.entries(manifests).map(([name, file]) => [name, JSON.parse(read(file)).version]),
    ),
    ...Object.fromEntries(
      Object.entries(constants).map(([name, file]) => [name, versionPattern.exec(read(file))?.[1]]),
    ),
  };
}

export function notesPath(version) {
  parseVersion(version);
  return `releases/npm-v${version}.md`;
}

export function checkRelease(version, root = defaultRoot) {
  parseVersion(version);
  for (const [name, found] of Object.entries(readVersions(root)))
    if (found !== version) throw new Error(`${name} is ${found}, requested ${version}`);
  const notes = notesPath(version);
  if (!existsSync(path.join(root, notes))) throw new Error(`Release notes are missing: ${notes}`);
  return { version, tag: `npm-v${version}`, notes };
}

export function bumpRelease(request, root = defaultRoot) {
  const manifest = path.join(root, manifests.engine);
  const version = nextVersion(JSON.parse(readFileSync(manifest, 'utf8')).version, request);
  for (const file of Object.values(manifests)) {
    const target = path.join(root, file);
    const source = readFileSync(target, 'utf8');
    writeFileSync(target, source.replace(/^( {2}"version": ")[^"]+(")/m, `$1${version}$2`));
  }
  for (const file of Object.values(constants)) {
    const target = path.join(root, file);
    const source = readFileSync(target, 'utf8');
    writeFileSync(target, source.replace(versionPattern, `export const VERSION = '${version}';`));
  }
  return version;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [action, value, ...rest] = process.argv.slice(2);
  try {
    if (rest.length || !value || !['check', 'bump'].includes(action))
      throw new Error(
        'Usage: node scripts/npm-release.mjs check X.Y.Z | bump patch|minor|major|X.Y.Z',
      );
    if (action === 'check') console.log(JSON.stringify(checkRelease(value)));
    else {
      console.log(bumpRelease(value));
      const sync = spawnSync(process.execPath, ['scripts/sync-scaffold.mjs', '--check'], {
        cwd: defaultRoot,
        stdio: 'inherit',
      });
      if (sync.status !== 0) throw new Error('Initializer scaffold differs from the engine');
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
