// Pure rehearsal of the manual release gates. No network or publication credentials.
const products = new Map([
  ['plugin', ['plugin-zip']],
  ['npm', ['engine', 'initializer']],
]);
export function gate(round, state) {
  const required = ['verify', 'package', 'audit', ...(round.additional ?? [])];
  if (
    !products.has(round.target) ||
    round.base !== 'main' ||
    round.kind !== 'release' ||
    !round.frozen ||
    !round.head ||
    !round.main ||
    !round.accepted ||
    state.target !== round.target ||
    state.frozen !== round.frozen ||
    state.head !== round.head ||
    state.main !== round.main ||
    state.accepted !== round.accepted ||
    !state.approved ||
    required.some((name) => state.pr?.[name] !== 'success' || state.push?.[name] !== 'success')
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
        const state = await read();
        gate(round, state);
        const items = products.get(key);
        if (items.some((name) => !['absent', 'verified'].includes(state[name])))
          throw Error('Unknown delivery');
        for (const name of items) {
          const fresh = await read();
          gate(round, fresh);
          if (fresh[name] === 'verified') continue;
          if (fresh[name] !== 'absent' || state[name] === 'verified')
            throw Error('Delivery conflict');
          await write(name, round.accepted);
          const after = await read();
          gate(round, after);
          if (after[name] !== 'verified') throw Error('Unverified delivery');
        }
      })
      .finally(() => active.delete(key));
    active.set(key, { round: JSON.stringify(round), promise });
    return promise;
  };
}
