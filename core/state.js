export const selectState = {
  NORMAL: 0,
  OVER: 1,
  SELECT: 2,
};

// Keep the last edited origin while it still exists in the report. The state
// and report files are published independently, and may briefly disagree.
export function reconcileEditState(previous, incoming, report) {
  if (incoming?.didChange === null) return {};
  const origins = new Map();
  const key = (position) => JSON.stringify([position.path, position.name, position.line, position.offset]);
  for (const group of report?.results || []) {
    for (const entry of group) {
      if (entry.type === 'entrypoint' && entry.origin) origins.set(key(entry.origin), entry.origin);
    }
  }
  for (const position of [incoming?.didChange, previous?.didChange]) {
    if (!position) continue;
    const exact = origins.get(key(position));
    if (exact) return { didChange: exact };
    if (!position.name) continue;
    const matches = [...origins.values()].filter((origin) => origin.path === position.path && origin.name === position.name);
    if (matches.length === 1) return { didChange: matches[0] };
  }
  return {};
}
