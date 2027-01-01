// The routing engine produces simple orthogonal SVG paths. Keep both the
// coordinates and bounds so the viewport renderer can clip without DOM reads.
export function pathPoints(path) {
  const tokens = path.trim().split(/\s+/);
  const points = [];
  let x = 0, y = 0;
  for (let i = 0; i < tokens.length;) {
    const command = tokens[i++];
    if (command === 'M' || command === 'L') { x = Number(tokens[i++]); y = Number(tokens[i++]); }
    else if (command === 'H') x = Number(tokens[i++]);
    else if (command === 'V') y = Number(tokens[i++]);
    else throw new Error(`Unsupported edge command: ${command}`);
    points.push({ x, y });
  }
  return points;
}

export function pathBounds(points, padding = 4) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const point of points) {
    left = Math.min(left, point.x); right = Math.max(right, point.x);
    top = Math.min(top, point.y); bottom = Math.max(bottom, point.y);
  }
  return { left: left - padding, right: right + padding, top: top - padding, bottom: bottom + padding };
}

export function intersects(bounds, view) {
  return bounds.left <= view.right && bounds.right >= view.left && bounds.top <= view.bottom && bounds.bottom >= view.top;
}

export function distanceToPath(points, x, y) {
  let distance = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1], b = points[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = dx * dx + dy * dy;
    const t = length ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / length)) : 0;
    distance = Math.min(distance, Math.hypot(x - a.x - t * dx, y - a.y - t * dy));
  }
  return distance;
}
