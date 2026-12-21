/**
 * Generic breadth-first search over a finite state space encoded as integers.
 *
 * The search treats `expand` as the sole source of transitions: given a
 * state code it returns the successor states, each carrying the code of the
 * successor, a payload to thread through the reconstructed path (typically
 * the move that produced it), and a flag marking goal successors.
 *
 * Contract:
 * - The start state is never tested as a goal; callers that need that check
 *   must perform it before searching.
 * - Successors are deduplicated by code through a visited set, so the search
 *   terminates on cyclic state spaces.
 * - Uniform edge cost: the first goal found lies on a shortest path, and
 *   `items` is one optimal root→goal transition sequence.
 * - `maxNodes` caps expansions and `maxDepth` caps transition count (both
 *   must be >= 1). When a cap truncates the search the outcome says so —
 *   callers must not interpret a truncated search as "no solution exists".
 */

export interface Successor<T> {
  /** Encoded code of the successor state. */
  code: number;
  /** Payload carried along the reconstructed path (e.g. the producing move). */
  item: T;
  /** True when this successor state is a goal. */
  goal: boolean;
}

export interface BreadthFirstOptions {
  /** Maximum number of states to expand. */
  maxNodes: number;
  /** Maximum number of transitions along a solution path. */
  maxDepth: number;
}

export type BreadthFirstStatus = 'found' | 'exhausted' | 'node-limit' | 'depth-limit';

export interface BreadthFirstOutcome<T> {
  status: BreadthFirstStatus;
  /** Number of states expanded (popped and processed). */
  explored: number;
  /** Root→goal item sequence; empty unless the status is `found`. */
  items: T[];
}

interface Node<T> {
  code: number;
  /** Index of the parent node in `nodes`; -1 for the root. */
  parent: number;
  /** Transition item that produced this node; undefined only for the root. */
  item: T | undefined;
  depth: number;
}

export function breadthFirst<T>(
  startCode: number,
  expand: (code: number) => Successor<T>[],
  options: BreadthFirstOptions,
): BreadthFirstOutcome<T> {
  if (options.maxNodes < 1 || options.maxDepth < 1) {
    throw new Error('breadthFirst limits must be >= 1');
  }
  const nodes: Node<T>[] = [{ code: startCode, parent: -1, item: undefined, depth: 0 }];
  const visited = new Set<number>([startCode]);
  let head = 0;
  let explored = 0;

  while (head < nodes.length) {
    if (explored >= options.maxNodes) {
      return { status: 'node-limit', explored, items: [] };
    }
    const node = nodes[head];
    head += 1;
    if (node.depth >= options.maxDepth) {
      // The queue pops in non-decreasing depth order, so every remaining
      // node is at least this deep and the unexplored space beyond the cap
      // could still hold a goal — report truncation, not exhaustion.
      return { status: 'depth-limit', explored, items: [] };
    }
    explored += 1;
    for (const successor of expand(node.code)) {
      if (successor.goal) {
        return {
          status: 'found',
          explored,
          items: reconstructPath(nodes, head - 1, successor.item),
        };
      }
      if (!visited.has(successor.code)) {
        visited.add(successor.code);
        nodes.push({
          code: successor.code,
          parent: head - 1,
          item: successor.item,
          depth: node.depth + 1,
        });
      }
    }
  }
  return { status: 'exhausted', explored, items: [] };
}

/** Walk parent pointers from the expanded node back to the root, prepending items. */
function reconstructPath<T>(nodes: readonly Node<T>[], from: number, winning: T): T[] {
  const path: T[] = [winning];
  for (let index = from; index !== 0; index = nodes[index].parent) {
    const item = nodes[index].item;
    if (item !== undefined) {
      path.unshift(item);
    }
  }
  return path;
}
