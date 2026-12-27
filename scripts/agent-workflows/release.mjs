// Pure rehearsal of the manual release gates. No network or publication credentials.
const products = new Map([
  ['plugin', ['plugin-zip']],
  ['npm', ['engine', 'initializer']],
]);
export function gate(round, state) {
  const required = ['verify', 'package', 'audit', ...(round.additional ?? [])];
  const matches = (record) =>
    ['head', 'main', 'tree', 'target', 'frozen'].every((key) => record?.[key] === round[key]);
  if (
    !round.tree ||
    !matches(state) ||
    !matches(state.review) ||
    state.review.approved !== true ||
    !matches(state.pr) ||
    !matches(state.push) ||
    state.push.accepted !== round.accepted ||
    !products.has(round.target) ||
    round.base !== 'main' ||
    round.kind !== 'release' ||
    !round.frozen ||
    !round.head ||
    !round.main ||
    !round.accepted ||
    state.accepted !== round.accepted ||
    required.some(
      (name) => state.pr.checks?.[name] !== 'success' || state.push.checks?.[name] !== 'success',
    )
  )
    throw Error('Release evidence incomplete');
}

export function rehearsal() {
  const active = new Map();
  return function deliver(round, read, write) {
    const key = round.target;
    if (active.has(key)) {
      const prior = active.get(key);
      if (prior.round !== JSON.stringify(round)) throw Error('Conflicting release');
      return prior.promise;
    }
    const promise = Promise.resolve()
      .then(async () => {
        const items = products.get(key);
        // Each verified status represents an exact identity and integrity match.
        const snapshot = async () => {
          const state = await read();
          gate(round, state);
          if (items.some((name) => !['absent', 'verified'].includes(state[name])))
            throw Error('Unknown delivery');
          return Object.fromEntries(items.map((name) => [name, state[name]]));
        };
        const expected = await snapshot();
        for (const name of items) {
          const fresh = await snapshot();
          if (items.some((item) => fresh[item] !== expected[item]))
            throw Error('Delivery conflict');
          if (fresh[name] === 'verified') continue;
          await write(name, round.accepted);
          expected[name] = 'verified';
          const after = await snapshot();
          if (items.some((item) => after[item] !== expected[item]))
            throw Error('Unverified delivery');
        }
      })
      .finally(() => active.delete(key));
    active.set(key, { round: JSON.stringify(round), promise });
    return promise;
  };
}
