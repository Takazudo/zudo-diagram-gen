import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

export function publicContent(path, bytes) {
  assert.doesNotMatch(
    path,
    /(^|\/)(?:\.(?:agents|claude|grok|codex)\/|AGENTS\.md$|CLAUDE\.md$|agent-workflows\/)/,
  );
  assert.doesNotMatch(
    bytes.toString(),
    /scripts\/agent-workflows|\.agents\/skills\/l-|l-zudo-bump|l-deps-bump/,
    path,
  );
}

if (import.meta.main) {
  const options = { maxBuffer: 64 * 1024 * 1024 };
  if (process.argv[2] === 'plugin') {
    const zip = 'artifacts/release/zudo-diagram-gen.zip';
    for (const path of execFileSync('unzip', ['-Z1', zip], options).toString().trim().split('\n'))
      publicContent(path, '');
    publicContent(zip, execFileSync('unzip', ['-p', zip], options));
  } else {
    for (const file of readdirSync('dist', { recursive: true })) {
      const path = join('dist', file);
      if (statSync(path).isFile()) publicContent(path, readFileSync(path));
    }
    const version = JSON.parse(readFileSync('packages/diagram-gen/package.json', 'utf8')).version;
    for (const name of ['takazudo-zudo-diagram-gen', 'create-zudo-diagram-gen']) {
      const archive = 'artifacts/' + name + '-' + version + '.tgz';
      for (const path of execFileSync('tar', ['-tzf', archive], options)
        .toString()
        .trim()
        .split('\n'))
        publicContent(path, '');
      publicContent(archive, execFileSync('tar', ['-xOzf', archive], options));
    }
  }
}
