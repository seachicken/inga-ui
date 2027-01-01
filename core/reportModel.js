import graph from './graph.js';
import sort, { fileType } from './sort.js';
import { rankFiles } from './impactLayout.js';

export function filterResults(results, scope, sourceRoots) {
  if (scope === 'all') return results;
  const roots = [...sourceRoots].sort((a, b) => b.path.length - a.path.length);
  const isTest = (path) => {
    const normalized = path.replaceAll('\\', '/');
    return roots.find((root) => !root.path || normalized === root.path || normalized.startsWith(`${root.path}/`))?.test === true;
  };
  return results.map((group) => {
    const entries = group.filter((entry) => entry.type !== 'connection'
      && isTest((entry.entrypoint || entry.origin).path) === (scope === 'test'));
    const targets = new Set(entries.map((entry) => graph.getPosKey(entry.entrypoint)));
    const origins = new Set(entries.map((entry) => graph.getPosKey(entry.origin)));
    return [...entries, ...group.filter((entry) => entry.type === 'connection'
      && origins.has(graph.getPosKey(entry.entrypoint)) && targets.has(graph.getPosKey(entry.origin)))];
  });
}

export function createReportModel(report, scope = 'all', sourceRoots = []) {
  const results = filterResults(report?.results || [], scope, sourceRoots);
  const uniqueKeys = new Set();
  const flatResults = results.flat().filter((entry) => {
    const key = JSON.stringify([graph.getPosKey(entry.entrypoint), graph.getPosKey(entry.origin)]);
    if (uniqueKeys.has(key)) return false;
    uniqueKeys.add(key);
    return true;
  });
  const entrypointTree = sort.getFilePoss(flatResults.filter((entry) => entry.type === 'entrypoint'));
  const filesChangedKeys = new Set();
  for (const group of results) {
    for (const position of graph.findLeafPoss(graph.create(group))) filesChangedKeys.add(graph.getPosKey(position));
  }
  const graphs = graph.create(flatResults);
  const layouts = new Map();
  const visit = (service) => {
    if (layouts.has(service.service)) return;
    const { impacted, origins } = graph.groupFileDeclarations(service.innerConnections);
    layouts.set(service.service, { impacted, origins, ranks: rankFiles([...origins, ...impacted], service.innerConnections) });
    for (const connection of service.neighbours || []) for (const neighbour of connection.neighbours) visit(neighbour);
  };
  graphs.forEach(visit);
  const searchingKeys = flatResults.filter((entry) => entry.type === 'searching').map((entry) => graph.getPosKey(entry.entrypoint || entry.origin));
  return { entrypointTree, graphs, layouts, filesChangedKeys: [...filesChangedKeys], searchingKeys, selectedFileIndex: entrypointTree.findIndex((entry) => entry.type === fileType.FILE) };
}
