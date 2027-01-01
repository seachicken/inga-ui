export const selectState = {
  NORMAL: 0,
  OVER: 1,
  SELECT: 2,
};

const reportIndexes = new WeakMap();
const positionKey = (position) => JSON.stringify([position.path, position.name, position.line, position.offset]);
const nameKey = (position) => JSON.stringify([position.path, position.name]);

// Keep the last edited origin while it still exists in the report. The state
// and report files are published independently, and may briefly disagree.
export function reconcileEditState(previous, incoming, report) {
  if (incoming?.didChange === null || (!incoming?.didChange && !previous?.didChange) || !report || typeof report !== 'object') return {};
  if (!reportIndexes.has(report)) {
    const origins = new Map();
    const named = new Map();
    for (const group of report.results || []) {
      for (const entry of group) {
        if (entry.type === 'entrypoint' && entry.origin) origins.set(positionKey(entry.origin), entry.origin);
      }
    }
    for (const origin of origins.values()) {
      const key = nameKey(origin);
      named.set(key, named.has(key) ? null : origin);
    }
    reportIndexes.set(report, { origins, named });
  }
  const { origins, named } = reportIndexes.get(report);
  for (const position of [incoming?.didChange, previous?.didChange]) {
    if (!position) continue;
    const exact = origins.get(positionKey(position));
    if (exact) return { didChange: exact };
    const match = position.name && named.get(nameKey(position));
    if (match) return { didChange: match };
  }
  return {};
}
