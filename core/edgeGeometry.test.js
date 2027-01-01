import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathPoints, pathBounds, intersects, distanceToPath } from './edgeGeometry.js';

test('orthogonal routes preserve geometry and viewport clipping', () => {
  const points = pathPoints('M 10 20 H 40 V 60 H 70');
  assert.deepEqual(points, [{ x: 10, y: 20 }, { x: 40, y: 20 }, { x: 40, y: 60 }, { x: 70, y: 60 }]);
  assert(intersects(pathBounds(points), { left: 35, top: 35, right: 45, bottom: 45 }));
  assert(!intersects(pathBounds(points), { left: 80, top: 80, right: 90, bottom: 90 }));
  assert.equal(distanceToPath(points, 41, 40), 1);
});
