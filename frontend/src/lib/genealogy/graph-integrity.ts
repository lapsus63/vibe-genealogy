import type { TreeGraph } from "./types";

export function findDetachedPersonIds(graph: TreeGraph, removedIds: Iterable<string>): string[] {
  const removed = new Set(removedIds);
  const originalGraph = relationshipGraph(graph, new Set());
  const remainingGraph = relationshipGraph(graph, removed);
  const visited = new Set<string>();

  for (const personId of originalGraph.keys()) {
    if (visited.has(personId)) continue;

    const component = connectedFrom(personId, originalGraph);
    for (const id of component) visited.add(id);
    const survivors = [...component].filter((id) => !removed.has(id));
    if (survivors.length < 2) continue;

    const connectedSurvivors = connectedFrom(survivors[0], remainingGraph);
    if (connectedSurvivors.size < survivors.length) {
      return survivors.filter((id) => !connectedSurvivors.has(id));
    }
  }
  return [];
}

function relationshipGraph(graph: TreeGraph, removed: Set<string>): Map<string, Set<string>> {
  const adjacency = new Map<string, Set<string>>();
  for (const person of graph.nodes) {
    if (!removed.has(person.id)) adjacency.set(person.id, new Set());
  }

  const removedUnionIds = new Set(
    graph.edges
      .filter((edge) => edge.type === "SPOUSE" && (removed.has(edge.source) || removed.has(edge.target)))
      .map((edge) => edge.unionId)
      .filter((unionId): unionId is string => !!unionId),
  );

  for (const edge of graph.edges) {
    if (removed.has(edge.source) || removed.has(edge.target) || (edge.unionId && removedUnionIds.has(edge.unionId))) continue;
    if (!adjacency.has(edge.source) || !adjacency.has(edge.target)) continue;
    adjacency.get(edge.source)!.add(edge.target);
    adjacency.get(edge.target)!.add(edge.source);
  }
  return adjacency;
}

function connectedFrom(start: string, graph: Map<string, Set<string>>): Set<string> {
  const connected = new Set<string>();
  if (!graph.has(start)) return connected;
  const pending = [start];
  connected.add(start);

  while (pending.length) {
    for (const neighbor of graph.get(pending.shift()!) ?? []) {
      if (connected.has(neighbor)) continue;
      connected.add(neighbor);
      pending.push(neighbor);
    }
  }
  return connected;
}
