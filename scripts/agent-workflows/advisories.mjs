import { spawnSync } from 'node:child_process';
import { inventory, plan } from './resolve-bumps.mjs';
import { join } from 'node:path';

export function audit(cwd, manager, run = spawnSync) {
  if (!['pnpm', 'npm'].includes(manager)) throw Error('Review native audit support for ' + manager);
  const result = run(manager, ['audit', '--json'], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  const report = JSON.parse(result.stdout);
  const total = report?.metadata?.vulnerabilities?.total;
  if (
    result.error ||
    report.error ||
    !Number.isInteger(total) ||
    total < 0 ||
    result.status === null ||
    result.status < 0 ||
    (result.status > 0 && !total)
  )
    throw Error('Audit unavailable for ' + cwd);
  return { total, report };
}

export async function composite(root, { lookup, run, execute, dryRun = true } = {}) {
  const scan = inventory(root);
  const collect = () =>
    scan.roots.map(({ dir, manager }) => ({ dir, ...audit(join(root, dir), manager, run) }));
  const before = collect();
  const firstParty = await plan(scan, [], lookup);
  if (dryRun) return { before, firstParty };
  for (const lock of scan.roots) await execute(lock, firstParty, before);
  return { before, firstParty, after: collect() };
}

if (import.meta.main) {
  const root = '.';
  if (process.argv.includes('--after')) {
    console.log(
      JSON.stringify(
        inventory(root).roots.map(({ dir, manager }) => ({ dir, ...audit(dir, manager) })),
        null,
        2,
      ),
    );
  } else console.log(JSON.stringify(await composite(root), null, 2));
}
