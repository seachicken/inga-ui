import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcileEditState } from './state.js';

const origin = { path: 'service.go', name: 'serve', line: 10, offset: 6 };
const report = (origins) => ({ results: [origins.map((position) => ({ type: 'entrypoint', origin: position }))] });

test('preserves edit focus through empty or temporarily unavailable state', () => {
  const previous = { didChange: origin };
  assert.deepEqual(reconcileEditState(previous, {}, report([origin])), previous);
  assert.deepEqual(reconcileEditState(previous, null, report([origin])), previous);
});

test('follows a moved or newly edited origin and clears a removed origin', () => {
  const moved = { ...origin, line: 14 };
  const next = { ...origin, name: 'stop', line: 30 };
  assert.deepEqual(reconcileEditState({ didChange: origin }, {}, report([moved])), { didChange: moved });
  assert.deepEqual(reconcileEditState({ didChange: origin }, { didChange: next }, report([origin, next])), { didChange: next });
  assert.deepEqual(reconcileEditState({ didChange: origin }, {}, report([])), {});
});

test('clears the highlighted change when the cursor leaves changed declarations', () => {
  assert.deepEqual(reconcileEditState({ didChange: origin }, { didChange: null }, report([origin])), {});
});
