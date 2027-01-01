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

// File headers distribute their connections. Each visible symbol instead owns
// one port, shared by every incoming and outgoing edge. When a shared port
// faces away from an adjacent rank, the outer corridor keeps the route clear
// of the intervening card.
export function routeFileEdges(edges, panel) {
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
  const preferences = new Map();
  const routes = edges.map((edge) => {
    const sourceFile = edge.from.closest('.file');
    const targetFile = edge.to.closest('.file');
    const source = sourceFile.closest('.service');
    const target = targetFile.closest('.service');
    const sameService = source === target;
    const fromRank = Number(sourceFile.dataset.rank);
    const toRank = Number(targetFile.dataset.rank);
    const forward = sameService ? fromRank <= toRank : anchor(edge.from).left <= anchor(edge.to).left;
    const sourceSide = forward ? 'right' : 'left';
    const targetSide = sameService && fromRank === toRank ? 'right' : forward ? 'left' : 'right';
    const fromSymbol = edge.from !== sourceFile;
    const toSymbol = edge.to !== targetFile;
    for (const [endpoint, side, symbol] of [[edge.from, sourceSide, fromSymbol], [edge.to, targetSide, toSymbol]]) {
      if (!symbol) continue;
      if (!preferences.has(endpoint)) preferences.set(endpoint, { left: 0, right: 0, selectedLeft: 0, selectedRight: 0 });
      const preference = preferences.get(endpoint);
      preference[side] += 1;
      if (edge.selected) {
        if (side === 'left') preference.selectedLeft += 1;
        else preference.selectedRight += 1;
      }
    }
    return { ...edge, sourceFile, targetFile, source, target, sameService, fromRank, toRank, sourceSide, targetSide, fromSymbol, toSymbol };
  });
  const preferredSide = (endpoint, side) => {
    const preference = preferences.get(endpoint);
    if (!preference) return side;
    const difference = preference.selectedRight - preference.selectedLeft || preference.right - preference.left;
    return difference >= 0 ? 'right' : 'left';
  };
  const ports = new Map();
  const lanes = new Map();
  const corridors = new Map();
  const bundles = new Map();
  for (const route of routes) {
    route.sourceSide = preferredSide(route.from, route.sourceSide);
    route.targetSide = preferredSide(route.to, route.targetSide);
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
    if (preferences.has(endpoint)) {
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
  return routes.map((route) => {
    const start = port(route.from, route.sourceSide, route);
    const end = port(route.to, route.targetSide, route);
    const first = laneX(route, route.source, route.sourceGutter);
    const last = laneX(route, route.target, route.targetGutter);
    let path;
    if (route.sameService && route.sourceGutter === route.targetGutter) {
      path = `M ${start.x} ${start.y} H ${first} V ${end.y} H ${end.x}`;
    } else {
      const top = Math.min(topOf(route.source), topOf(route.target)) - panel.top;
      const y = top - 10 - 42 * corridors.get(route.source).get(route.bundle);
      path = `M ${start.x} ${start.y} H ${first} V ${y} H ${last} V ${end.y} H ${end.x}`;
    }
    return { ...route, path, start, end };
  });
}
