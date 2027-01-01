import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edgeArrowPath, rankFiles, routeFileEdges, routeServiceEdges, symbolPortPosition } from './impactLayout.js';

const file = (path) => ({ path });
const connection = (from, to) => ({ origins: [file(from)], entrypoint: file(to) });

test('ranks by reference direction including links between changed files', () => {
  const files = ['consumer.go', 'broker.go', 'protocol.go', 'test.go'].map(file);
  const ranks = rankFiles(files, [connection('protocol.go', 'broker.go'),
    connection('broker.go', 'consumer.go'), connection('protocol.go', 'test.go'),
    connection('consumer.go', 'test.go')]);
  assert.deepEqual(ranks.map((rank) => rank.map((entry) => entry.path)),
    [['test.go'], ['consumer.go'], ['broker.go'], ['protocol.go']]);
});

test('groups cycles in one rank and keeps disconnected files', () => {
  const ranks = rankFiles(['a.go', 'b.go', 'c.go', 'd.go'].map(file), [
    connection('a.go', 'b.go'), connection('b.go', 'a.go'), connection('b.go', 'c.go'),
  ]);
  assert.deepEqual(ranks.map((rank) => rank.map((entry) => entry.path)),
    [['c.go', 'd.go'], ['a.go', 'b.go']]);
});

test('puts the selected entrypoint at the start even when another file references it', () => {
  const ranks = rankFiles(['a.go', 'b.go', 'c.go'].map(file), [
    connection('b.go', 'a.go'), connection('a.go', 'b.go'), connection('c.go', 'b.go'),
  ], 'b.go');
  assert.deepEqual(ranks.map((rank) => rank.map((entry) => entry.path)), [['b.go'], ['a.go', 'c.go']]);
});

test('routes adjacent and same-rank edges in a gutter and long edges above intervening cards', () => {
  const bounds = (left, top, right, height) => ({ left, top, right, height });
  const columns = [bounds(0, 80, 100, 100), bounds(180, 80, 280, 100), bounds(360, 80, 460, 100)];
  const service = {
    querySelectorAll: () => columns.map((rect) => ({ getBoundingClientRect: () => rect })),
    querySelector: () => ({ getBoundingClientRect: () => ({ top: 80 }) }),
  };
  function node(rank, top) {
    const result = {
      dataset: { rank: String(rank) },
      closest: (selector) => (selector === '.service' ? service : result),
      getBoundingClientRect: () => bounds(columns[rank].left, top, columns[rank].right, 30),
    };
    return result;
  }
  const a = node(0, 80);
  const b = node(1, 80);
  const c = node(2, 80);
  const d = node(0, 130);
  const routes = routeFileEdges([{ from: a, to: b }, { from: a, to: c }, { from: a, to: d }], { left: 0, top: 0 });
  const coords = routes.map(({ path }) => path.match(/-?\d+(?:\.\d+)?/g).map(Number));
  assert.ok(coords.every(([x, , lane]) => x === 100 && lane > 100 && lane < 180));
  assert.equal(new Set(coords.map((points) => points[2])).size, 3);
  assert.ok(coords[1][3] < 80);
  assert.ok(coords[1][4] > 280 && coords[1][4] < 360);

  // Reference arrows run from the affected caller back to the origin,
  // including routes that cross several ranks.
  const references = routeFileEdges([{ from: b, to: a }, { from: c, to: a }], { left: 0, top: 0 });
  const reverse = references.map(({ path }) => path.match(/-?\d+(?:\.\d+)?/g).map(Number));
  assert.equal(reverse[0][0], 180);
  assert.equal(reverse[1][0], 360);
  assert.equal(reverse[0].at(-1), 100);
  assert.equal(reverse[1].at(-1), 100);
  assert.ok(reverse[1][3] < 80);
  assert.ok(reverse[1][2] > 280 && reverse[1][2] < 360);
  assert.ok(reverse[1][4] > 100 && reverse[1][4] < 180);
});

test('shares incoming references on the left and outgoing references on the right', () => {
  const columns = [
    { left: 40, right: 140 }, { left: 220, right: 320 }, { left: 400, right: 500 },
  ];
  const service = {
    querySelectorAll: () => columns.map((rect) => ({ getBoundingClientRect: () => rect })),
    querySelector: () => ({ getBoundingClientRect: () => ({ top: 80 }) }),
  };
  const symbol = (rank, top) => {
    const card = {
      dataset: { rank: String(rank) },
      closest: () => service,
      getBoundingClientRect: () => ({ ...columns[rank], top: 80, height: 100 }),
    };
    return {
      closest: () => card,
      getBoundingClientRect: () => ({ left: columns[rank].left + 1, right: columns[rank].right - 1, top, height: 24 }),
    };
  };
  const a = symbol(0, 90);
  const b = symbol(1, 115);
  const c = symbol(2, 140);
  const edges = [{ from: a, to: b }, { from: b, to: c }, { from: c, to: b }];
  const [incoming, outgoing, returning] = routeFileEdges(edges, { left: 0, top: 0 });
  assert.deepEqual(incoming.end, { x: 234, edgeX: 220, y: 127 });
  assert.deepEqual(returning.end, incoming.end);
  assert.deepEqual(outgoing.start, { x: 306, edgeX: 320, y: 127 });
  assert.ok(incoming.path.endsWith('V 127 H 234'));
  assert.ok(outgoing.path.startsWith('M 306 127'));
  assert.ok(returning.path.match(/V (\d+(?:\.\d+)?) H/)[1] < 80);
});

test('branches from the same symbol share a trunk to distinct ports on one file', () => {
  const columns = [{ left: 40, right: 140 }, { left: 220, right: 320 }, { left: 400, right: 500 }];
  const service = {
    querySelectorAll: () => columns.map((rect) => ({ getBoundingClientRect: () => rect })),
    querySelector: () => ({ getBoundingClientRect: () => ({ top: 80 }) }),
  };
  const card = (rank) => ({
    dataset: { rank: String(rank) },
    closest: () => service,
    getBoundingClientRect: () => ({ ...columns[rank], top: 80, height: 150 }),
  });
  const symbol = (file, top) => ({
    closest: () => file,
    getBoundingClientRect: () => ({ ...file.getBoundingClientRect(), top, height: 24 }),
  });
  const a = symbol(card(0), 100);
  const target = card(2);
  const b = symbol(target, 100);
  const c = symbol(target, 150);
  const [first, second] = routeFileEdges([{ from: a, to: b }, { from: a, to: c }], { left: 0, top: 0 });
  assert.deepEqual(first.start, second.start);
  assert.notEqual(first.end.y, second.end.y);
  assert.equal(first.path.split(' V ').slice(0, 2).join(' V '), second.path.split(' V ').slice(0, 2).join(' V '));
});


test('does not reserve external routes for references inside one file', () => {
  const card = { closest: () => card };
  const caller = { closest: () => card };
  const callee = { closest: () => card };
  assert.deepEqual(routeFileEdges([{ from: caller, to: callee }], { left: 0, top: 0 }), []);
});

test('aligns symbol ports at fixed insets regardless of text width', () => {
  const card = { getBoundingClientRect: () => ({ left: 100, right: 300 }) };
  const symbol = {
    closest: () => card,
    querySelector: () => ({ getBoundingClientRect: () => ({ left: 124, right: 171 }) }),
    getBoundingClientRect: () => ({ top: 200, height: 28 }),
  };
  assert.deepEqual(symbolPortPosition(symbol, 'left', { left: 0, top: 0 }), { x: 114, edgeX: 100, y: 214 });
  assert.deepEqual(symbolPortPosition(symbol, 'right', { left: 0, top: 0 }), { x: 286, edgeX: 300, y: 214 });
  const wideSymbol = { ...symbol, querySelector: () => ({ getBoundingClientRect: () => ({ left: 124, right: 270 }) }) };
  assert.deepEqual(symbolPortPosition(wideSymbol, 'right', { left: 0, top: 0 }), { x: 286, edgeX: 300, y: 214 });
});

test('keeps terminal arrows pointed at the reference target when selected', () => {
  const route = {
    start: { x: 86, edgeX: 100, y: 25 },
    end: { x: 194, edgeX: 180, y: 35 },
    sourceSide: 'right',
    targetSide: 'left',
  };
  assert.equal(edgeArrowPath(route), 'M 172.5 32 L 178.5 35 L 172.5 38');
  assert.equal(edgeArrowPath({ ...route, selected: true }), 'M 172.5 32 L 178.5 35 L 172.5 38');
  const leftward = { start: route.end, end: route.start, sourceSide: 'left', targetSide: 'right' };
  assert.equal(edgeArrowPath(leftward), 'M 107.5 22 L 101.5 25 L 107.5 28');
  assert.equal(edgeArrowPath({ ...leftward, selected: true }), 'M 107.5 22 L 101.5 25 L 107.5 28');
});

test('reads each geometry rectangle once even for thousands of routes', () => {
  let reads = 0;
  const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height });
  const element = (bounds) => ({ getBoundingClientRect() { reads += 1; return bounds; } });
  const columns = [element(rect(0, 80, 190, 3200)), element(rect(274, 80, 190, 3200))];
  const service = { querySelectorAll: () => columns };
  const card = (rank, index) => {
    const node = { ...element(rect(rank * 274, 80 + index * 50, 190, 40)), dataset: { rank: String(rank) }, closest: (selector) => selector === '.file' ? node : service };
    return node;
  };
  const left = Array.from({ length: 64 }, (_, index) => card(0, index));
  const right = Array.from({ length: 64 }, (_, index) => card(1, index));
  const routes = routeFileEdges(left.flatMap((from) => right.map((to) => ({ from, to }))), { left: 0, top: 0 });
  assert.equal(routes.length, 4096);
  assert.equal(reads, 130);
});


test('service connections use straight and short orthogonal paths unless a card blocks them', () => {
  const card = (left, top) => ({ getBoundingClientRect: () => ({ left, right: left + 100, top, bottom: top + 50, height: 50 }) });
  const a = card(20, 100);
  const b = card(400, 100);
  const c = card(400, 180);
  const obstacle = card(210, 100);
  const panel = { left: 0, top: 0 };
  assert.equal(routeServiceEdges([{ from: a, to: b }], panel)[0].path, 'M 120 125 H 400');
  assert.equal(routeServiceEdges([{ from: a, to: c }], panel)[0].path, 'M 120 125 H 260 V 205 H 400');
  const blocked = routeServiceEdges([{ from: a, to: b }], panel, [a, b, obstacle])[0];
  assert.match(blocked.path, /V 88 H/);
});

test('file connections across service boundaries avoid the upper corridor when unobstructed', () => {
  const panel = { left: 0, top: 0 };
  function card(left, top) {
    const rect = { left, right: left + 100, top, bottom: top + 50, height: 50 };
    const element = { getBoundingClientRect: () => rect };
    const service = { querySelectorAll: () => [element], querySelector: () => element };
    const result = { ...element, dataset: { rank: '0' }, closest: (selector) => selector === '.service' ? service : result };
    return result;
  }
  const a = card(20, 100);
  const b = card(400, 100);
  const c = card(400, 180);
  const obstacle = card(210, 100);
  assert.equal(routeFileEdges([{ from: a, to: b }], panel)[0].path, 'M 120 125 H 400');
  assert.equal(routeFileEdges([{ from: a, to: c }], panel)[0].path, 'M 120 125 H 260 V 205 H 400');
  const blocked = routeFileEdges([{ from: a, to: b }], panel, [a, b, obstacle])[0];
  assert.match(blocked.path, /V 69 H/);
});
