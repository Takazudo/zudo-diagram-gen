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
import { audit, composite } from './advisories.mjs';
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
  assert.deepEqual(Object.fromEntries(aliases), {
    'l-make-release': 'plugin',
    'l-make-npm-release': 'npm',
  });
  for (const client of ['.claude', '.grok'])
    for (const [alias, dest] of aliases) {
      const text = read(join(root, client, 'skills', alias, 'SKILL.md'));
      assert(text.includes('l-release/SKILL.md'));
      assert(text.includes('`' + dest + ' $ARGUMENTS`'));
      assert(text.includes('Reject any additional destination.'));
      assert.doesNotMatch(text, /Invoke `/i);
      const args = '"1.2.3" --confirm --dry-run';
      assert.equal(
        text.match(/quoting `([^`]+)`/)[1].replace('$ARGUMENTS', args),
        dest + ' ' + args,
      );
    }
  for (const client of ['.claude', '.grok'])
    for (const name of names) {
      const text = read(join(root, client, 'skills', name, 'SKILL.md'));
      assert.match(text, /Follow that file directly/);
      assert.doesNotMatch(text, /Invoke `/i);
      assert.equal(text.match(/quoting `([^`]+)`/)[1], '$ARGUMENTS');
      if (name === 'l-release') assert.match(text, /exactly one leading plugin or npm/);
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
test('hidden registrations in other folders cannot shadow managed names', (t) => {
  const { root, put } = fixture(t);
  for (const path of ['AGENTS.md', 'CLAUDE.md', '.agents', '.claude/skills', '.grok/skills'])
    cpSync(path, join(root, path), { recursive: true });
  for (const client of ['.agents', '.codex', '.claude', '.grok']) {
    const path = client + '/skills/.extra/nested/SKILL.md';
    put(path, '---\nname: "l-release"\n---\nshadow');
    assert.throws(() => check(root));
    rmSync(join(root, path));
  }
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
    return {
      status: total,
      stdout: JSON.stringify({
        metadata: {
          vulnerabilities:
            manager === 'pnpm'
              ? { info: 0, low: 0, moderate: 0, high: total, critical: 0 }
              : { total },
        },
      }),
    };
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
test('native pnpm counts and npm totals reject invalid reports', () => {
  const counts = { info: 0, low: 1, moderate: 2, high: 0, critical: 1 };
  const readAudit = (manager, vulnerabilities, status = 1) =>
    audit('.', manager, () => ({
      status,
      stdout: JSON.stringify({ metadata: { vulnerabilities } }),
    }));
  assert.equal(readAudit('pnpm', counts).total, 4);
  assert.equal(readAudit('npm', { ...counts, total: 4 }).total, 4);
  assert.throws(() => readAudit('npm', counts));
  for (const bad of [
    {},
    { total: 1 },
    { high: 1 },
    { ...counts, high: -1 },
    { ...counts, low: '2' },
    { ...counts, total: 9 },
    { ...counts, critical: 0.5 },
    { ...counts, unknown: 1 },
  ])
    assert.throws(() => readAudit('pnpm', bad));
  assert.throws(() => readAudit('pnpm', counts, 127));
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
  tree: 'reviewed-tree',
  accepted: 'merged',
  target: 'npm',
};
const checks = { verify: 'success', package: 'success', audit: 'success' };
const evidence = {
  ...round,
  review: { ...round, approved: true },
  pr: { ...round, checks },
  push: { ...round, checks },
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
    { pr: { ...evidence.pr, checks: { ...checks, verify: 'skipped' } } },
    { push: {} },
    { initializer: 'unknown' },
    { review: { ...evidence.review, approved: false } },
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
test('updated round metadata cannot revalidate stale review or check evidence', async () => {
  for (const changes of [
    { head: 'bot' },
    { main: 'new-base' },
    { accepted: 'new-merge' },
    { tree: 'other-tree' },
  ]) {
    const changed = { ...round, ...changes };
    await assert.rejects(
      rehearsal()(
        changed,
        () => ({ ...evidence, ...changes, engine: 'verified', initializer: 'verified' }),
        () => {},
      ),
    );
  }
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
  const bot = { ...round, target: 'plugin', head: 'bot' };
  state = {
    ...evidence,
    ...bot,
    review: { ...bot, approved: true },
    pr: { ...bot, checks },
    push: { ...bot, checks },
  };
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
test('actual npm publish step refuses registry errors and skips verified engine', async (t) => {
  const { root, put } = fixture(t);
  const step = parse(read('.github/workflows/npm-release.yml')).jobs.publish.steps.at(-1).run;
  const engine = 'takazudo-zudo-diagram-gen',
    initializer = 'create-zudo-diagram-gen';
  put('release-pack/fixture', '');
  for (const name of [engine, initializer]) {
    put(
      'package/package.json',
      JSON.stringify({
        name: name === engine ? '@takazudo/zudo-diagram-gen' : name,
        version: '1.2.0',
      }),
    );
    assert.equal(
      spawnSync('tar', ['-czf', 'release-pack/' + name + '-1.2.0.tgz', 'package/package.json'], {
        cwd: root,
      }).status,
      0,
    );
  }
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
   if [[ "$MODE" == malformed ]]; then echo '[]'; return; fi
   if [[ "$3" == versions ]]; then
     if [[ "$2" == "$initializer" ]]; then
       echo read >> "$MODE.initializer"
       count=$(wc -l < "$MODE.initializer")
       if [[ "$MODE" == init-local-change && "$count" == 1 ]]; then printf 'modified' >> "$initializer_file"; fi
       case "$MODE:$count" in
         init-unknown:*|init-lost:2|init-late:3) return 1 ;;
         init-mismatch:*|init-drift:2|init-identity:*|init-unreadable:*) echo '["1.2.0"]'; return ;;
       esac
     fi
     if [[ "$2" == @takazudo/* && "$MODE" == resume* ]]; then echo '["1.2.0"]'; else echo '["1.0.0"]'; fi
     return
   fi
   if [[ "$2" == @takazudo/* ]]; then
     echo read >> "$MODE.reads"
     if [[ "$MODE" == unknown || ( "$MODE" == changed && $(wc -l < "$MODE.reads") -gt 1 ) ]]; then return 1; fi
     file="$engine_file"
     name="$engine"
   else
     if [[ "$MODE" == init-unreadable ]]; then return 1; fi
     file="$initializer_file"
     name="$initializer"
   fi
   digest="sha512-$(openssl dgst -sha512 -binary "$file" | openssl base64 -A)"
   version="$VERSION"
   case "$MODE" in
    resume-wrong|fresh-wrong) digest=wrong ;;
    wrong-name) name=wrong ;;
    wrong-version) version=9.9.9 ;;
    init-identity) if [[ "$name" == "$initializer" ]]; then name=wrong; fi ;;
    init-drift|init-mismatch|initializer-wrong) if [[ "$name" == "$initializer" ]]; then digest=wrong; fi ;;
   esac
   jq -n --arg name "$name" --arg version "$version" --arg digest "$digest" '{name:$name,version:$version,dist:{integrity:$digest}}'
   ;;
   *) return 1 ;;
   esac
  }
  ${step}`,
      ],
      { cwd: root, encoding: 'utf8', env: { ...process.env, MODE: mode, VERSION: '1.2.0' } },
    );
  for (const [mode, expected, success = false] of [
    ['init-unknown', []],
    ['init-unreadable', []],
    ['init-identity', []],
    ['init-mismatch', []],
    ['init-lost', []],
    ['init-drift', []],
    ['init-late', [engine]],
    ['offline', []],
    ['malformed', []],
    ['resume-wrong', []],
    ['fresh-wrong', [engine]],
    ['unknown', [engine]],
    ['changed', [engine]],
    ['wrong-name', [engine]],
    ['wrong-version', [engine]],
    ['initializer-wrong', [engine, initializer]],
    ['resume', [initializer], true],
    ['fresh', [engine, initializer], true],
    ['init-local-change', []],
  ]) {
    await t.test(mode, () => {
      const result = run(mode);
      assert.equal(result.status === 0, success, mode + result.stderr);
      assert.deepEqual(
        result.stdout.split('\n').filter((x) => x.startsWith('sent')),
        expected.map((name) => 'sent ./release-pack/' + name + '-1.2.0.tgz'),
        mode,
      );
    });
  }
});
test('each review and check record independently binds the reviewed tree and commits', async () => {
  for (const field of ['review', 'pr', 'push']) {
    for (const key of [
      'head',
      'main',
      'tree',
      'target',
      'frozen',
      ...(field === 'push' ? ['accepted'] : []),
    ]) {
      const state = {
        ...evidence,
        engine: 'verified',
        initializer: 'verified',
        [field]: { ...evidence[field], [key]: 'stale' },
      };
      await assert.rejects(
        rehearsal()(
          round,
          () => state,
          () => {},
        ),
        /evidence/,
      );
    }
  }
});
test('a lost engine verification stops the initializer', async () => {
  let reads = 0;
  const writes = [];
  await assert.rejects(
    rehearsal()(
      round,
      () => ({ ...evidence, engine: ++reads === 3 ? 'unknown' : 'verified' }),
      (name) => writes.push(name),
    ),
    /Unknown delivery/,
  );
  assert.deepEqual(writes, []);
});

for (const bad of ['unknown', 'mismatched']) {
  for (const at of [1, 2]) {
    test(
      'rehearsal blocks ' + bad + ' initializer at read ' + at + ' before engine write',
      async () => {
        const writes = [];
        let reads = 0;
        await assert.rejects(
          rehearsal()(
            round,
            () => ({ ...evidence, initializer: ++reads === at ? bad : 'absent' }),
            (name) => writes.push(name),
          ),
        );
        assert.deepEqual(writes, []);
      },
    );
  }
}
