import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  symlinkSync,
  readdirSync,
  lstatSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { parse } from 'yaml';
import { check, scope, names, aliases } from './check.mjs';
import { inventory, plan, apply, choose } from './resolve-bumps.mjs';
import { composite } from './advisories.mjs';
import { rehearsal } from './release.mjs';

const read = (file) => readFileSync(file, 'utf8');
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'agent-contract-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (file, body) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), body);
  };
  const snapshot = () =>
    readdirSync(root, { recursive: true }).map((path) => [
      path,
      lstatSync(join(root, path)).isFile() ? read(join(root, path)) : null,
    ]);
  return { root, put, snapshot };
}
test('clean file-only checkout, aliases and deterministic regeneration', (t) => {
  const { root, put, snapshot } = fixture(t);
  for (const path of ['AGENTS.md', 'CLAUDE.md', '.agents', '.claude/skills', '.grok/skills'])
    cpSync(path, join(root, path), { recursive: true });
  check(root);
  const before = snapshot();
  check(root, true);
  check(root, true);
  assert.deepEqual(snapshot(), before);
  assert.equal(names.length, 5);
  for (const client of ['.claude', '.grok'])
    for (const [alias, dest] of aliases) {
      const text = read(join(root, client, 'skills', alias, 'SKILL.md'));
      assert(text.includes('l-release ' + dest) && text.includes('$ARGUMENTS'));
    }
  put('.grok/skills/l-release/SKILL.md', 'stale');
  assert.throws(() => check(root));
  check(root, true);
  put('.codex/skills/l-release/SKILL.md', 'duplicate');
  assert.throws(() => check(root));
  rmSync(join(root, '.codex'), { recursive: true });
  rmSync(join(root, '.agents/skills/l-release/SKILL.md'));
  assert.throws(() => check(root, true));
});
test('root and nested scopes reject missing, circular and duplicate instructions', (t) => {
  const { root, put } = fixture(t);
  for (const dir of ['.', 'nested']) {
    const verify = () => scope(join(root, dir));
    put(join(dir, 'CLAUDE.md'), '@AGENTS.md\n');
    assert.throws(verify);
    put(join(dir, 'AGENTS.md'), '@CLAUDE.md');
    assert.throws(verify);
    put(join(dir, 'AGENTS.md'), 'local contract');
    verify();
    put(join(dir, 'CLAUDE.md'), 'local contract');
    assert.throws(verify);
  }
});
const meta = {
  'dist-tags': { latest: '1.2.0', next: '1.2.0-next.9' },
  versions: { '1.2.0': {}, '1.2.0-next.9': {}, '1.2.0-next.10': {}, '1.3.0-next.20': {} },
};
test('stable, prerelease channel, graduation and downgrade', () => {
  for (const op of ['', '^', '~']) assert.equal(choose(op + '1.0.0', meta).to, op + '1.2.0');
  const pre = choose('1.2.0-next.9', meta);
  assert.equal(pre.to, '1.2.0-next.10');
  assert.match(pre.warnings.join(' '), /stale.*graduation/);
  assert.equal(choose('2.0.0', meta).to, '2.0.0');
  assert.throws(() => choose('1.0.0', {}));
});
function project(t) {
  const f = fixture(t);
  f.put('pnpm-lock.yaml', 'unchanged');
  f.put('pnpm-workspace.yaml', 'catalog: {foo: 1.0.0}');
  f.put('docs/package-lock.json', '{}');
  f.put('docs/package.json', JSON.stringify({ dependencies: { '@takazudo/a': '1.0.0' } }));
  f.put(
    'package.json',
    JSON.stringify({
      dependencies: {
        '@takazudo/a': '^1.0.0',
        ...Object.fromEntries(
          [
            'workspace:*',
            'file:here',
            'link:here',
            'npm:other@1',
            'catalog:',
            'latest',
            '*',
            'https://host',
            'git+ssh://repo',
          ].map((x, i) => ['@takazudo/spec' + i, x]),
        ),
      },
      peerDependencies: { '@takazudo/a': '^2.0.0' },
    }),
  );
  for (const path of ['templates', 'fixtures', 'nested', 'dist'])
    f.put(path + '/package.json', 'invalid');
  f.put('nested/.git', 'checkout');
  f.put('ZUDO_DEPS_PINS.md', 'keep');
  symlinkSync(join(f.root, 'docs'), join(f.root, 'linked'), 'dir');
  return f;
}
test('nested locks, excluded resources, filters, peers, dry-run and failed lookup', async (t) => {
  const { root, put, snapshot } = project(t);
  const before = snapshot(),
    scan = inventory(root);
  assert.equal(scan.roots.length, 2);
  const report = await plan(scan, [], () => meta);
  assert.equal(report.changes.length, 2);
  assert(report.review.some((r) => r.compatible === false));
  assert(report.review.some((r) => r.kind === 'catalog'));
  assert.equal(report.review.filter((r) => r.reason === 'nonliteral').length, 9);
  assert.equal((await plan(scan, ['@takazudo/ab'], () => meta)).changes.length, 0);
  apply(root, scan, report, { dryRun: true, approved: report.digest });
  assert.throws(() => apply(root, scan, report, { approved: 'stale' }));
  await assert.rejects(
    plan(scan, [], () => {
      throw Error('offline');
    }),
  );
  assert.deepEqual(snapshot(), before);
  apply(root, scan, report, { approved: report.digest });
  assert.equal(JSON.parse(read(join(root, 'package.json'))).dependencies['@takazudo/a'], '^1.2.0');
  put('docs/package.json', 'invalid');
  assert.throws(() => inventory(root));
});
test('composite audits once per root and resolves once, dry-run and registry failure', async (t) => {
  const { root, snapshot } = project(t);
  const before = snapshot();
  let calls = 0,
    writes = 0;
  const lookup = () => {
    calls++;
    return meta;
  };
  const run = (manager, args, { cwd }) => {
    assert.equal(manager, cwd.endsWith('docs') ? 'npm' : 'pnpm');
    assert.deepEqual(args, ['audit', '--json']);
    const total = writes ? 0 : 1;
    return { status: total, stdout: JSON.stringify({ metadata: { vulnerabilities: { total } } }) };
  };
  const execute = () => {
    writes++;
  };
  await composite(root, { run, lookup, execute });
  assert.equal(writes, 0);
  assert.equal(calls, 1);
  assert.deepEqual(snapshot(), before);
  const report = await composite(root, { run, lookup, execute, dryRun: false });
  assert.equal(calls, 2);
  assert.equal(writes, 2);
  assert.deepEqual(
    report.before.map((x) => x.total),
    [1, 1],
  );
  assert.deepEqual(
    report.after.map((x) => x.total),
    [0, 0],
  );
  await assert.rejects(
    composite(root, {
      run: () => ({ status: 1, stdout: '{"error":"network"}' }),
      lookup,
      execute,
      dryRun: false,
    }),
  );
  assert.equal(writes, 2);
});
test('effective workspace policy and only scoped exception', () => {
  const policy = parse(read('pnpm-workspace.yaml'));
  assert.deepEqual(policy.minimumReleaseAgeExclude, ['@takazudo/*']);
  const passes = (name, hours) =>
    hours * 60 >= policy.minimumReleaseAge ||
    policy.minimumReleaseAgeExclude.some((pattern) => name.startsWith(pattern.slice(0, -1)));
  assert(passes('@takazudo/new', 1));
  assert(!passes('@other/new', 1));
  assert(!passes('create-zudo-new', 1));
  assert(passes('normal', 25));
});
test('real workflow routes, unconditional checks and publication separation', () => {
  const workflow = (name) => parse(read('.github/workflows/' + name + '.yml'));
  for (const [name, job] of Object.entries({
    ci: 'verify',
    security: 'audit',
    'plugin-zip': 'package',
    actionlint: 'actionlint',
  })) {
    const w = workflow(name);
    assert.deepEqual(
      w.on.pull_request,
      name === 'actionlint' ? { paths: ['.github/workflows/**'] } : null,
    );
    assert(w.on.push.branches.includes('main') && w.on.push.branches.includes('develop'));
    assert.equal(w.jobs[job].if, undefined);
    assert.equal(w.jobs[job].name, undefined);
    assert.deepEqual(w.permissions, { contents: 'read' });
    assert.doesNotMatch(
      JSON.stringify(w),
      /npm publish|gh release create|deploy:cloudflare|pull_request\.labels/,
    );
  }
  const npm = workflow('npm-release');
  assert.deepEqual(Object.keys(npm.on), ['workflow_dispatch']);
  assert(npm.on.workflow_dispatch.inputs.dry_run.default);
  assert(npm.on.workflow_dispatch.inputs.release_sha.required);
  assert.match(npm.jobs.verify.if, /refs\/heads\/main/);
  assert.match(JSON.stringify(npm.jobs.verify), /branch=main/);
  assert.equal(npm.jobs.publish.needs, 'verify');
  assert.match(npm.jobs.publish.if, /!inputs.dry_run/);
  const deploy = workflow('deploy');
  assert.deepEqual(deploy.on.workflow_run.branches, ['main']);
  assert.match(deploy.jobs.deploy.if, /event == 'push'/);
});
const round = {
  kind: 'release',
  base: 'main',
  main: 'm',
  head: 'h',
  frozen: 'd',
  accepted: 'merged',
  target: 'npm',
};
const checks = { verify: 'success', package: 'success', audit: 'success' };
const evidence = {
  ...round,
  approved: true,
  pr: checks,
  push: checks,
  engine: 'absent',
  initializer: 'absent',
  'plugin-zip': 'absent',
};
test('feature, sync, stale or skipped gates, unknown state and conflicting destinations stop', async () => {
  const send = rehearsal(),
    writes = [];
  for (const r of [
    { kind: 'feature', base: 'develop' },
    { kind: 'sync', base: 'develop' },
    { target: '' },
    { target: 'plugin' },
    { main: 'changed' },
    { head: 'bot' },
    { frozen: 'later' },
  ])
    await assert.rejects(
      send(
        { ...round, ...r },
        () => evidence,
        (x) => writes.push(x),
      ),
    );
  for (const patch of [
    { pr: { ...checks, verify: 'skipped' } },
    { push: {} },
    { initializer: 'unknown' },
    { approved: false },
  ])
    await assert.rejects(
      send(
        round,
        () => ({ ...evidence, ...patch }),
        (x) => writes.push(x),
      ),
    );
  assert.deepEqual(writes, []);
});
test('coalesce, preserve frozen delivery, resume only initializer and isolate plugin', async () => {
  const send = rehearsal(),
    writes = [];
  let state = { ...evidence, develop: 'later' };
  const write = (name, sha) => {
    assert.equal(sha, 'merged');
    writes.push(name);
    if (writes.length === 2) throw Error('interrupted');
    state[name] = 'verified';
  };
  const run = () => send(round, () => state, write);
  const first = run();
  assert.equal(first, run());
  await assert.rejects(first, /interrupted/);
  await run();
  await run();
  assert.deepEqual(writes, ['engine', 'initializer', 'initializer']);
  state = { ...evidence, target: 'plugin', head: 'bot' };
  await send({ ...round, target: 'plugin', head: 'bot' }, () => state, write);
  assert.deepEqual(writes.slice(3), ['plugin-zip']);
});

import { publicContent } from './check-output.mjs';
import { spawnSync } from 'node:child_process';
test('public docs and archive boundaries allow the product skill only', () => {
  publicContent('package/skills/diagram-gen/SKILL.md', 'consumer');
  assert.throws(() => publicContent('dist/search.json', 'internal .agents/skills/l-release'));
  assert.throws(() => publicContent('package/.claude/skills/l-release/SKILL.md', ''));
  assert.throws(() => publicContent('zudo-diagram-gen/AGENTS.md', ''));
});
test('actual npm publish step refuses registry errors and skips verified engine', (t) => {
  const { root, put } = fixture(t);
  const step = parse(read('.github/workflows/npm-release.yml')).jobs.publish.steps.at(-1).run;
  put('release-pack/takazudo-zudo-diagram-gen-1.2.0.tgz', 'verified');
  const run = (mode) =>
    spawnSync(
      'bash',
      [
        '-c',
        `
 npm(){
 case "$1" in
 publish) echo "sent $2" ;;
 view)
 if [[ "$MODE" == offline ]]; then return 1; fi
 case "$3" in
 versions) if [[ "$2" == @takazudo/* ]]; then echo '["1.2.0"]'; else echo '["1.0.0"]'; fi ;;
 dist.integrity) echo "sha512-$(printf '%s' "$MODE" | openssl dgst -sha512 -binary | openssl base64 -A)" ;;
 version) echo "$VERSION" ;;
 esac ;;
 esac
 }
 ${step}`,
      ],
      { cwd: root, encoding: 'utf8', env: { ...process.env, MODE: mode, VERSION: '1.2.0' } },
    );
  for (const mode of ['offline', 'mismatch']) {
    const result = run(mode);
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stdout, /sent/);
  }
  const result = run('verified');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(
    result.stdout.split('\n').filter((x) => x.startsWith('sent')),
    ['sent ./release-pack/create-zudo-diagram-gen-1.2.0.tgz'],
  );
});
