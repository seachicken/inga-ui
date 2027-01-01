export function isTestFile(path) {
  return /(?:^|\/)(?:tests?|__tests__|spec)(?:\/|$)|(?:_test|\.test|\.spec)\.[^/]+$|(?:Test|Tests)\.[^/]+$/.test(path);
}

// Rank the reference graph from callers toward their dependencies.
// Mutually reachable files share a column.
// A change is an attribute of a file and never determines its rank.
export function rankFiles(files, connections, focusPath = null) {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const outgoing = new Map(files.map((file) => [file.path, new Set()]));
  const incoming = new Map(files.map((file) => [file.path, new Set()]));
  for (const { entrypoint, origins } of connections) {
    if (!byPath.has(entrypoint.path)) continue;
    for (const origin of origins) {
      if (origin.path === entrypoint.path || origin.path === focusPath || !byPath.has(origin.path)) continue;
      outgoing.get(entrypoint.path).add(origin.path);
      incoming.get(origin.path).add(entrypoint.path);
    }
  }
  const visited = new Set();
  const order = [];
  function visit(path) {
    if (visited.has(path)) return;
    visited.add(path);
    const stack = [{ path, neighbours: outgoing.get(path).values() }];
    while (stack.length) {
      const current = stack[stack.length - 1];
      const next = current.neighbours.next();
      if (next.done) {
        order.push(current.path);
        stack.pop();
      } else if (!visited.has(next.value)) {
        visited.add(next.value);
        stack.push({ path: next.value, neighbours: outgoing.get(next.value).values() });
      }
    }
  }
  files.forEach((file) => visit(file.path));
  // Kosaraju's second pass produces components in topological order.
  const component = new Map();
  const components = [];
  function assign(path, id) {
    const stack = [path];
    while (stack.length) {
      const current = stack.pop();
      if (component.has(current)) continue;
      component.set(current, id);
      components[id].push(current);
      for (const parent of [...incoming.get(current)].reverse()) stack.push(parent);
    }
  }
  for (const path of order.reverse()) {
    if (component.has(path)) continue;
    components.push([]);
    assign(path, components.length - 1);
  }
  const ranks = components.map(() => 0);
  const columns = [];
  components.forEach((paths, id) => {
    const rank = ranks[id];
    (columns[rank] ||= []).push(...paths.map((path) => byPath.get(path)));
    for (const path of paths) {
      for (const target of outgoing.get(path)) {
        const next = component.get(target);
        if (next !== id) ranks[next] = Math.max(ranks[next], rank + 1);
      }
    }
  });
  // Place files near earlier neighbors and use stable path order for ties.
  const positions = new Map();
  for (const column of columns) {
    const centers = new Map(column.map((file) => {
      const parents = [...incoming.get(file.path)].filter((path) => positions.has(path));
      return [file.path, parents.length ? parents.reduce((sum, path) => sum + positions.get(path), 0) / parents.length : 0];
    }));
    const tests = new Set(column.filter((file) => isTestFile(file.path)).map((file) => file.path));
    column.sort((a, b) => Number(b.path === focusPath) - Number(a.path === focusPath)
      || Number(tests.has(a.path)) - Number(tests.has(b.path))
      || centers.get(a.path) - centers.get(b.path) || outgoing.get(b.path).size - outgoing.get(a.path).size
      || a.path.localeCompare(b.path));
    column.forEach((file, index) => positions.set(file.path, index));
  }
  return columns;
}

// Keep symbol connectors aligned at fixed insets from the card edges.
// edgeX is the card boundary, used to draw the short in-card connection.
export function symbolPortPosition(endpoint, side, panel) {
  const file = endpoint.closest('.file');
  const bounds = file.getBoundingClientRect();
  const row = endpoint === file ? file.querySelector?.('.file-heading')?.getBoundingClientRect() || bounds
    : endpoint.getBoundingClientRect();
  const edgeX = bounds[side] - panel.left;
  const x = edgeX + (side === 'left' ? 14 : -14);
  return { x, edgeX, y: row.top - panel.top + row.height / 2 };
}

// Keep the arrow outside the card boundary and point into the destination.
// Impact animation traverses a reference route in reverse.
export function edgeArrowPath(route, reverse = false) {
  const port = reverse ? route.start : route.end;
  const side = reverse ? route.sourceSide : route.targetSide;
  const direction = side === 'left' ? 1 : -1;
  const tip = (port.edgeX ?? port.x) - 1.5 * direction;
  const tail = tip - 6 * direction;
  return `M ${tail} ${port.y - 3} L ${tip} ${port.y} L ${tail} ${port.y + 3}`;
}

// Try a short orthogonal connection before reserving an outer corridor.
// Work from the card boundaries so the symbol's in-card lead stays intact.
function shortConnection(start, end, sourceSide, targetSide, obstacles, gutter) {
  const from = { x: start.edgeX ?? start.x, y: start.y };
  const to = { x: end.edgeX ?? end.x, y: end.y };
  const rightward = sourceSide === 'right' && targetSide === 'left' && from.x <= to.x;
  const leftward = sourceSide === 'left' && targetSide === 'right' && from.x >= to.x;
  if (!rightward && !leftward) return null;
  const low = Math.min(from.x, to.x);
  const high = Math.max(from.x, to.x);
  const horizontalClear = (x1, x2, y) => !obstacles.some((rect) =>
    y > rect.top - 4 && y < rect.bottom + 4 && Math.min(x1, x2) < rect.right + 4 && Math.max(x1, x2) > rect.left - 4);
  const verticalClear = (x, y1, y2) => !obstacles.some((rect) =>
    x > rect.left - 4 && x < rect.right + 4 && Math.min(y1, y2) < rect.bottom + 4 && Math.max(y1, y2) > rect.top - 4);
  if (from.y === to.y && horizontalClear(from.x, to.x, from.y)) {
    return `M ${start.x} ${start.y} H ${end.x}`;
  }
  for (const x of [(low + high) / 2, gutter, low + 8, high - 8]) {
    if (x <= low || x >= high) continue;
    if (horizontalClear(from.x, x, from.y) && verticalClear(x, from.y, to.y) && horizontalClear(x, to.x, to.y)) {
      return `M ${start.x} ${start.y} H ${x} V ${end.y} H ${end.x}`;
    }
  }
  return null;
}

function obstacleBounds(cards, boundsOf, panel) {
  return [...cards].map((card) => {
    const rect = boundsOf(card);
    return { card, left: rect.left - panel.left, right: rect.right - panel.left,
      top: rect.top - panel.top, bottom: (rect.bottom ?? rect.top + rect.height) - panel.top };
  });
}

// File headers distribute connections according to their position. Symbols
// receive references on the left and send them on the right. The outer
// corridor keeps backward and same-rank connections clear of the cards.
export function routeFileEdges(edges, panel, cards) {
  // Read each DOM rectangle at most once in this routing pass.
  const rects = new Map();
  const boundsOf = (element) => {
    if (!rects.has(element)) rects.set(element, element.getBoundingClientRect());
    return rects.get(element);
  };
  const anchors = new Map();
  const anchor = (endpoint) => {
    if (!anchors.has(endpoint)) {
      const file = endpoint.closest('.file');
      const bounds = boundsOf(file);
      const heading = endpoint === file ? endpoint.querySelector?.('.file-heading') : null;
      const row = endpoint === file ? (heading ? boundsOf(heading) : bounds) : boundsOf(endpoint);
      anchors.set(endpoint, { left: bounds.left, right: bounds.right, top: row.top, height: row.height });
    }
    return anchors.get(endpoint);
  };
  const symbols = new Set();
  const routes = edges.map((edge) => {
    const sourceFile = edge.from.closest('.file');
    const targetFile = edge.to.closest('.file');
    const source = sourceFile.closest('.service');
    const target = targetFile.closest('.service');
    const sameService = source === target;
    const fromRank = Number(sourceFile.dataset.rank);
    const toRank = Number(targetFile.dataset.rank);
    const forward = sameService ? fromRank <= toRank : anchor(edge.from).left <= anchor(edge.to).left;
    const fromSymbol = edge.from !== sourceFile;
    const toSymbol = edge.to !== targetFile;
    const sourceSide = fromSymbol || forward ? 'right' : 'left';
    const targetSide = toSymbol ? 'left' : sameService && fromRank === toRank ? 'right' : forward ? 'left' : 'right';
    if (fromSymbol) symbols.add(edge.from);
    if (toSymbol) symbols.add(edge.to);
    return { ...edge, sourceFile, targetFile, source, target, sameService, fromRank, toRank, sourceSide, targetSide, fromSymbol, toSymbol };
  });
  const ports = new Map();
  const lanes = new Map();
  const corridors = new Map();
  const bundles = new Map();
  for (const route of routes) {
    route.sourceGutter = route.fromRank - (route.sourceSide === 'left' ? 1 : 0);
    route.targetGutter = route.toRank - (route.targetSide === 'left' ? 1 : 0);
    route.bundle = {};
    // Branches leaving one symbol for rows of the same file can share their
    // trunk while retaining a distinct arrow and port at every target row.
    if (route.sameService && route.fromSymbol && route.toSymbol) {
      if (!bundles.has(route.from)) bundles.set(route.from, new Map());
      const targets = bundles.get(route.from);
      if (!targets.has(route.targetFile)) targets.set(route.targetFile, new Map());
      const trunks = targets.get(route.targetFile);
      const key = `${route.sourceGutter}:${route.targetGutter}:${Boolean(route.selected)}`;
      if (!trunks.has(key)) trunks.set(key, {});
      route.bundle = trunks.get(key);
    }
    for (const [endpoint, side, other] of [[route.from, route.sourceSide, route.to], [route.to, route.targetSide, route.from]]) {
      if (!ports.has(endpoint)) ports.set(endpoint, new Map());
      const sides = ports.get(endpoint);
      if (!sides.has(side)) sides.set(side, []);
      sides.get(side).push({ route, center: anchor(other).top });
    }
    for (const [service, gutter] of [[route.source, route.sourceGutter], [route.target, route.targetGutter]]) {
      if (!lanes.has(service)) lanes.set(service, new Map());
      const gutters = lanes.get(service);
      if (!gutters.has(gutter)) gutters.set(gutter, new Set());
      gutters.get(gutter).add(route.bundle);
    }
    if (!route.sameService || route.sourceGutter !== route.targetGutter) {
      if (!corridors.has(route.source)) corridors.set(route.source, new Set());
      corridors.get(route.source).add(route.bundle);
    }
  }
  for (const sides of ports.values()) {
    for (const [side, entries] of sides) {
      entries.sort((a, b) => a.center - b.center);
      sides.set(side, new Map(entries.map((entry, index) => [entry.route, (index + 1) / (entries.length + 1)])));
    }
  }
  const port = (endpoint, side, route) => {
    const rect = anchor(endpoint);
    if (symbols.has(endpoint)) {
      const edgeX = rect[side] - panel.left;
      return { x: edgeX + (side === 'left' ? 14 : -14), edgeX, y: rect.top - panel.top + rect.height / 2 };
    }
    const fraction = ports.get(endpoint).get(side).get(route);
    return { x: rect[side] - panel.left, y: rect.top - panel.top + 5 + Math.max(0, rect.height - 10) * fraction };
  };
  const fractions = (group) => new Map([...group].map((bundle, index) => [bundle, (index + 1) / (group.size + 1)]));
  for (const gutters of lanes.values()) for (const [rank, group] of gutters) gutters.set(rank, fractions(group));
  for (const [service, group] of corridors) corridors.set(service, fractions(group));
  const serviceColumns = new Map();
  const serviceTop = new Map();
  const laneX = (route, service, rank) => {
    if (!serviceColumns.has(service)) serviceColumns.set(service, [...service.querySelectorAll('.rank-column')].map(boundsOf));
    const columns = serviceColumns.get(service);
    const fraction = lanes.get(service).get(rank).get(route.bundle);
    if (rank === -1) return columns[0].left - panel.left - 8 - 20 * fraction;
    const current = columns[rank];
    const next = columns[rank + 1];
    return current.right - panel.left + 8 + ((next ? next.left - current.right : 58) - 16) * fraction;
  };
  const topOf = (service) => {
    if (!serviceTop.has(service)) serviceTop.set(service, boundsOf(service.querySelector('.rank-columns')).top);
    return serviceTop.get(service);
  };
  const crossService = routes.some((route) => !route.sameService);
  const obstacles = crossService ? obstacleBounds(cards || new Set(routes.flatMap((route) => [route.sourceFile, route.targetFile])), boundsOf, panel) : [];
  return routes.map((route) => {
    const start = port(route.from, route.sourceSide, route);
    const end = port(route.to, route.targetSide, route);
    const first = laneX(route, route.source, route.sourceGutter);
    const last = laneX(route, route.target, route.targetGutter);
    const direct = route.sameService ? null : shortConnection(start, end, route.sourceSide, route.targetSide,
      obstacles.filter(({ card }) => card !== route.sourceFile && card !== route.targetFile), first);
    let path;
    if (direct) {
      path = direct;
    } else if (route.sameService && route.sourceGutter === route.targetGutter) {
      path = `M ${start.x} ${start.y} H ${first} V ${end.y} H ${end.x}`;
    } else {
      const top = Math.min(topOf(route.source), topOf(route.target)) - panel.top;
      const y = top - 10 - 42 * corridors.get(route.source).get(route.bundle);
      path = `M ${start.x} ${start.y} H ${first} V ${y} H ${last} V ${end.y} H ${end.x}`;
    }
    return { ...route, path, start, end };
  });
}

// At service level, aggregate references between service cards and route them
// directly around the visible card boundaries.
export function routeServiceEdges(edges, panel, cards = new Set(edges.flatMap(({ from, to }) => [from, to]))) {
  const bounds = new Map([...cards].map((card) => [card, card.getBoundingClientRect()]));
  const obstacles = obstacleBounds(cards, (card) => bounds.get(card), panel);
  return edges.map((edge) => {
    const source = bounds.get(edge.from);
    const target = bounds.get(edge.to);
    const sameColumn = source.left === target.left;
    const forward = source.left <= target.left;
    const sourceSide = forward ? 'right' : 'left';
    const targetSide = sameColumn ? 'right' : forward ? 'left' : 'right';
    const start = { x: source[sourceSide] - panel.left, y: source.top - panel.top + source.height / 2 };
    const end = { x: target[targetSide] - panel.left, y: target.top - panel.top + target.height / 2 };
    const gutter = sameColumn ? Math.max(start.x, end.x) + 24 : (start.x + end.x) / 2;
    const others = obstacles.filter(({ card }) => card !== edge.from && card !== edge.to);
    const direct = shortConnection(start, end, sourceSide, targetSide, others, gutter);
    const first = start.x + (sourceSide === 'right' ? 12 : -12);
    const last = end.x + (targetSide === 'right' ? 12 : -12);
    const top = Math.min(source.top - panel.top, target.top - panel.top, ...others.map((rect) => rect.top)) - 12;
    const path = direct || (sameColumn
      ? `M ${start.x} ${start.y} H ${gutter} V ${end.y} H ${end.x}`
      : `M ${start.x} ${start.y} H ${first} V ${top} H ${last} V ${end.y} H ${end.x}`);
    return { ...edge, sourceFile: edge.from, targetFile: edge.to, sourceSide, targetSide, start, end, path };
  });
}
