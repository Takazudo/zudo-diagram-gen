import { spawnSync } from 'node:child_process';
import { inventory, plan } from './resolve-bumps.mjs';
import { join } from 'node:path';

function vulnerabilityCount(manager, counts) {
  const valid = (n) => Number.isSafeInteger(n) && n >= 0;
  const levels = ['low', 'moderate', 'high', 'critical'];
  if (!counts || typeof counts !== 'object' || Array.isArray(counts))
    throw Error('Missing vulnerability counts');
  if (manager === 'npm' && !valid(counts.total)) throw Error('Invalid npm total');
  const hasBreakdown = Object.keys(counts).some((key) => key !== 'total');
  if (manager === 'npm' && !hasBreakdown) return counts.total;
  if ('info' in counts) levels.push('info');
  if (
    Object.keys(counts).some((key) => key !== 'total' && !levels.includes(key)) ||
    !levels.every((key) => valid(counts[key]))
  )
    throw Error('Malformed severity counts');
  const sum = levels.reduce((n, key) => n + counts[key], 0);
  if (!valid(sum) || ('total' in counts && counts.total !== sum))
    throw Error('Inconsistent counts');
  return sum;
}

export function audit(cwd, manager, run = spawnSync) {
  if (!['pnpm', 'npm'].includes(manager)) throw Error('Review native audit support for ' + manager);
  const result = run(manager, ['audit', '--json'], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  const report = JSON.parse(result.stdout);
  const total = vulnerabilityCount(manager, report?.metadata?.vulnerabilities);
  if (
    result.error ||
    report.error ||
    ![0, 1].includes(result.status) ||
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
