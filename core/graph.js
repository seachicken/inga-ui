function create(reportedPossParam) {
  const reportedPoss = structuredClone(reportedPossParam);
  const entrypointConnections = new Map();
  const seenConnections = new Set();
  for (const pos of reportedPoss) {
    if (pos.type !== 'connection') {
      continue;
    }
    const key = JSON.stringify([getPosKey(pos.entrypoint), getPosKey(pos.origin)]);
    if (seenConnections.has(key)) continue;
    seenConnections.add(key);
    if (entrypointConnections.has(getPosKey(pos.entrypoint))) {
      entrypointConnections.get(getPosKey(pos.entrypoint)).push(pos);
    } else {
      entrypointConnections.set(getPosKey(pos.entrypoint), [pos]);
    }
  }

  const originConnections = new Map();
  for (const pos of reportedPoss) {
    if (pos.type !== 'connection') {
      continue;
    }
    if (originConnections.has(getPosKey(pos.origin))) {
      originConnections.get(getPosKey(pos.origin)).push(pos);
    } else {
      originConnections.set(getPosKey(pos.origin), [pos]);
    }
  }

  const services = new Map();
  for (const pos of reportedPoss) {
    if (!pos.service) {
      continue;
    }
    if (services.has(pos.service)) {
      services.get(pos.service).poss.push(pos);
    } else {
      services.set(pos.service, { type: pos.type, name: pos.service, poss: [pos] });
    }
  }

  for (const service of Array.from(services.values())) {
    const entrypointConns = [...new Set(service.poss
      .flatMap((pos) => entrypointConnections.get(getPosKey(pos.origin)) || []))];
    for (const entrypointConn of entrypointConns) {
      if (service.neighbours) {
        service.neighbours.push(entrypointConn);
      } else {
        service.neighbours = [entrypointConn];
      }

      const neighbourServices = Array.from(services.values())
        .filter((s) => s.poss
          .find((pos) => getPosKey(pos.entrypoint) === getPosKey(entrypointConn.origin)));
      if (entrypointConn.neighbours) {
        entrypointConn.neighbours.push(...neighbourServices);
      } else {
        entrypointConn.neighbours = neighbourServices;
      }
    }
  }

  return findRootServiecs(services, originConnections).map((s) => toNode(s));
}

function findLeafPoss(graphs) {
  const results = [];
  const q = [];
  q.push(...graphs);

  while (q.length > 0) {
    const graph = q.shift();
    if (graph.type === 'entrypoint' && !graph.neighbours) {
      results.push(...graph.innerConnections.flatMap((c) => c.origins));
    }
    q.push(...graph.neighbours || []);
  }

  return results;
}

function findParentDeclarationKeys(targetPos, graphs) {
  return findParentDeclarationKeysByKey(getPosKey(targetPos), graphs);
}

function findParentDeclarationKeysByKey(key, graphs) {
  const results = new Set([key]);
  findParentDeclarationKeysRecursive(key, graphs).forEach((d) => results.add(d));
  return results;
}

function findParentDeclarationKeysRecursive(key, graphs, visited = new Set()) {
  if (visited.has(key)) return [];
  visited.add(key);
  const results = [];
  const q = [];
  q.push(...graphs);

  while (q.length > 0) {
    const graph = q.shift();
    for (const conn of graph.innerConnections) {
      if ((graph.type === 'entrypoint' && conn.origins.some((o) => getPosKey(o) === key))
        || (graph.type === 'connection' && getPosKey(conn.origin) === key)) {
        results.push(getPosKey(conn.entrypoint));
        results.push(...findParentDeclarationKeysRecursive(getPosKey(conn.entrypoint), graphs, visited));
      }
    }
    q.push(...graph.neighbours || []);
  }

  return results;
}

function findRootServiecs(services, originConnections) {
  const results = [];
  for (const service of Array.from(services.values())) {
    if (service.poss.every((pos) => !originConnections.has(getPosKey(pos.entrypoint)))) {
      results.push(service);
    }
  }
  return results;
}

function toNode(service) {
  const result = {
    type: service.type,
    innerConnections: groupByEntrypoint(service),
  };
  if (service.name) {
    result.service = service.name;
  }
  if (service.neighbours) {
    result.neighbours = service.neighbours.map((s) => toNode(s));
  }
  return result;
}

function groupByEntrypoint(service) {
  if (service.type === 'connection') {
    return [{
      entrypoint: service.entrypoint,
      origin: service.origin,
    }];
  }

  const entrypoints = new Map();
  for (const pos of service.poss) {
    if (entrypoints.has(getPosKey(pos.entrypoint))) {
      entrypoints.get(getPosKey(pos.entrypoint)).push(pos);
    } else {
      entrypoints.set(getPosKey(pos.entrypoint), [pos]);
    }
  }
  return Array.from(entrypoints.values()).map((eposs) => ({
    entrypoint: eposs[0].entrypoint,
    origins: eposs.map((pos) => pos.origin),
  }));
}

function groupFileDeclarations(connections) {
  const files = new Map();
  const add = (position, origin) => {
    if (!position) return;
    if (!files.has(position.path)) {
      files.set(position.path, { path: position.path, declarations: new Map(), origin: false });
    }
    const file = files.get(position.path);
    file.origin ||= origin;
    file.declarations.set(getPosKey(position), position);
  };
  for (const connection of connections) {
    add(connection.entrypoint, false);
    for (const origin of connection.origins) {
      add(origin, true);
    }
  }
  const impacted = [];
  const origins = [];
  for (const file of [...files.values()].sort((a, b) => a.path.localeCompare(b.path))) {
    const group = {
      path: file.path,
      declarations: [...file.declarations.values()].sort((a, b) => a.line - b.line || a.offset - b.offset),
    };
    (file.origin ? origins : impacted).push(group);
  }
  return { impacted, origins };
}

function getPosKey(pos) {
  if (!pos) {
    return null;
  }
  return `${pos.path}-${pos.name}-${pos.line}-${pos.offset}`;
}

export default {
  create,
  findLeafPoss,
  findParentDeclarationKeys,
  findParentDeclarationKeysByKey,
  getPosKey,
  groupFileDeclarations,
};
