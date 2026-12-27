import { readFileSync, writeFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import semver from 'semver';
import { parse } from 'yaml';

const ignored = new Set(
  'node_modules vendor dist out build coverage artifacts test-output worktrees fixtures fixture __fixtures__ examples target cache'.split(
    ' ',
  ),
);
const locks = {
  'pnpm-lock.yaml': 'pnpm',
  'package-lock.json': 'npm',
  'npm-shrinkwrap.json': 'npm',
  'yarn.lock': 'yarn',
  'bun.lock': 'bun',
  'bun.lockb': 'bun',
};
const fields = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
export function inventory(root) {
  const result = { roots: [], manifests: [], review: [] };
  function visit(dir, owner) {
    const entries = readdirSync(join(root, dir), { withFileTypes: true });
    if (dir !== '.' && entries.some((e) => e.name === '.git')) return;
    const files = entries.filter((e) => e.isFile()).map((e) => e.name);
    for (const file of files.filter((f) => Object.hasOwn(locks, f))) {
      owner = { dir, manager: locks[file], file };
      result.roots.push(owner);
    }
    for (const file of files) {
      const path = join(dir, file);
      if (file === 'package.json') {
        const source = readFileSync(join(root, path), 'utf8');
        const data = JSON.parse(source);
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error(path);
        result.manifests.push({ path, owner, source, data });
        if (data.overrides || data.resolutions || data.pnpm?.overrides)
          result.review.push({ path, kind: 'overrides' });
      }
      if (file === 'pnpm-workspace.yaml') {
        const config = parse(readFileSync(join(root, path), 'utf8'));
        for (const kind of ['catalog', 'catalogs', 'overrides'])
          if (config?.[kind]) result.review.push({ path, kind, value: config[kind] });
      }
      if (/ZUDO_DEPS_PINS|scaffold|\.generated\.|package\.json\./.test(file))
        result.review.push({ path, kind: 'pins or template' });
    }
    for (const e of entries) {
      if (!e.isDirectory() || e.name.startsWith('.')) continue;
      const path = join(dir, e.name);
      if (/^(templates?|vendor|generated|examples|fixtures?|__fixtures__)$/.test(e.name))
        result.review.push({ path, kind: 'excluded resources' });
      else if (!ignored.has(e.name)) visit(path, owner);
    }
  }
  visit('.');
  return result;
}

async function registry(name) {
  const response = await fetch('https://registry.npmjs.org/' + encodeURIComponent(name), {
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw Error(name + ' registry ' + response.status);
  return response.json();
}

export function choose(spec, meta) {
  const prefix = /^[~^]/.exec(spec)?.[0] ?? '';
  const v = spec.slice(prefix.length);
  if (!semver.valid(v) || v.startsWith('v')) return { reason: 'nonliteral' };
  const tags = meta['dist-tags'];
  const versions = Object.keys(meta.versions);
  const latest = tags.latest;
  if (!semver.valid(latest) || semver.prerelease(latest) || !versions.includes(latest))
    throw Error('Invalid stable latest');
  const pre = semver.prerelease(v);
  let next = latest;
  const warnings = [];
  if (pre) {
    const base = v.split('-')[0];
    const same = versions.filter(
      (x) => semver.valid(x) && x.split('-')[0] === base && semver.prerelease(x)?.[0] === pre[0],
    );
    next = semver.rsort(same)[0] ?? v;
    if (tags[pre[0]] !== next) warnings.push('stale or missing channel tag');
    if (versions.includes(base) || semver.gte(latest, base))
      warnings.push('graduation requires decision');
  } else if (versions.some((x) => semver.valid(x) && !semver.prerelease(x) && semver.gt(x, latest)))
    warnings.push('stale latest');
  if (semver.lt(next, v)) warnings.push('refused downgrade');
  return {
    to: semver.gt(next, v) ? prefix + next : spec,
    reason: pre ? 'same prerelease line' : 'stable latest',
    warnings,
  };
}

export async function plan(scan, filters = [], lookup = registry) {
  const cache = new Map(),
    changes = [],
    review = [...scan.review],
    peers = [];
  for (const { path, data, owner } of scan.manifests) {
    for (const field of fields) {
      const deps = data[field] ?? {};
      if (typeof deps !== 'object' || Array.isArray(deps)) throw Error(path + ' ' + field);
      for (const [name, from] of Object.entries(deps)) {
        if (typeof from !== 'string') throw Error(path + ' ' + name);
        const row = { path, root: owner?.dir, field, name, from };
        if (field === 'peerDependencies') {
          peers.push(row);
          continue;
        }
        if (!name.startsWith('@takazudo/') && !name.startsWith('create-zudo-')) continue;
        if (filters.length && !filters.includes('all') && !filters.includes(name)) continue;
        if (!/^[~^]?\d/.test(from) || !semver.valid(from.replace(/^[~^]/, ''))) {
          review.push({ ...row, reason: 'nonliteral' });
          continue;
        }
        if (!cache.has(name)) cache.set(name, await lookup(name));
        const choice = choose(from, cache.get(name));
        if (choice.warnings?.length || choice.to === from || !owner)
          review.push({ ...row, ...choice });
        if (owner && choice.to && choice.to !== from) changes.push({ ...row, ...choice });
      }
    }
  }
  for (const peer of peers) {
    const candidates = changes.filter((c) => c.name === peer.name && c.root === peer.root);
    review.push({
      ...peer,
      compatible: candidates.length
        ? candidates.every((c) => semver.satisfies(c.to.replace(/^[~^]/, ''), peer.from))
        : null,
    });
  }
  const report = {
    roots: scan.roots,
    manifests: scan.manifests.map((m) => m.path),
    changes,
    review,
  };
  const digest = createHash('sha256')
    .update(JSON.stringify([report, scan.manifests.map((m) => m.source)]))
    .digest('hex');
  return { ...report, digest };
}

export function apply(root, scan, report, { dryRun, approved }) {
  if (dryRun || !approved) return;
  if (approved !== report.digest) throw Error('Review updated plan first');
  const writes = [];
  for (const { path, source, data } of scan.manifests) {
    const edits = report.changes.filter((row) => row.path === path);
    if (!edits.length) continue;
    const file = join(root, path);
    if (!lstatSync(file).isFile() || readFileSync(file, 'utf8') !== source)
      throw Error('Manifest changed');
    for (const row of edits) data[row.field][row.name] = row.to;
    writes.push([file, JSON.stringify(data, null, source.match(/\n([ \t]+)"/)?.[1] ?? 2) + '\n']);
  }
  for (const [file, contents] of writes) writeFileSync(file, contents);
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      apply: { type: 'string' },
    },
  });
  const scan = inventory('.');
  const report = await plan(scan, positionals);
  apply('.', scan, report, { dryRun: values['dry-run'], approved: values.apply });
  if (values.json) console.log(JSON.stringify(report, null, 2));
  else console.dir(report, { depth: null });
}
