/**
 * Tests for the generic breadth-first search (src/solver/search.ts).
 *
 * The search is exercised on small synthetic graphs: codes are node ids and
 * payloads are edge labels, so path reconstruction can be verified step by
 * step against the edge list.
 */

import { describe, expect, it } from 'vitest';
import {
  type BreadthFirstOptions,
  breadthFirst,
  type Successor,
} from './search';

interface Edge {
  to: number;
  item: string;
  goal?: boolean;
}

const UNLIMITED: BreadthFirstOptions = { maxNodes: 1_000_000, maxDepth: 1_000_000 };

function expandOf(graph: Map<number, Edge[]>) {
  return (code: number): Successor<string>[] =>
    (graph.get(code) ?? []).map((edge) => ({
      code: edge.to,
      item: edge.item,
      goal: edge.goal ?? false,
    }));
}

/** Walk the graph and verify `items` is a valid start→goal transition sequence. */
function expectValidWalk(
  graph: Map<number, Edge[]>,
  start: number,
  items: string[],
): void {
  let current = start;
  let lastEdge: Edge | undefined;
  for (const [index, item] of items.entries()) {
    const edge = (graph.get(current) ?? []).find((candidate) => candidate.item === item);
    expect(
      edge,
      'no edge labelled ' + item + ' from node ' + current + ' at step ' + index,
    ).toBeDefined();
    lastEdge = edge;
    current = edge!.to;
  }
  expect(lastEdge?.goal, 'final transition must be marked as a goal').toBe(true);
}

describe('breadthFirst', () => {
  it('finds the path along a linear chain and counts expansions', () => {
    const graph = new Map<number, Edge[]>([
      [0, [{ to: 1, item: 'a' }]],
      [1, [{ to: 2, item: 'b' }]],
      [2, [{ to: 3, item: 'c', goal: true }]],
    ]);
    const outcome = breadthFirst(0, expandOf(graph), UNLIMITED);
    expect(outcome.status).toBe('found');
    expect(outcome.items).toEqual(['a', 'b', 'c']);
    // Nodes 0, 1, 2 are expanded; node 3 is the goal successor, never expanded.
    expect(outcome.explored).toBe(3);
    expectValidWalk(graph, 0, outcome.items);
  });

  it('prefers the shortest path when branches differ in length', () => {
    // Fast branch reaches the goal in 2 transitions; slow branch needs 5.
    const graph = new Map<number, Edge[]>([
      [0, [
        { to: 1, item: 'fast' },
        { to: 5, item: 'slow-1' },
      ]],
      [1, [{ to: 2, item: 'fast-2', goal: true }]],
      [5, [{ to: 6, item: 'slow-2' }]],
      [6, [{ to: 7, item: 'slow-3' }]],
      [7, [{ to: 8, item: 'slow-4' }]],
      [8, [{ to: 9, item: 'slow-5', goal: true }]],
    ]);
    const outcome = breadthFirst(0, expandOf(graph), UNLIMITED);
    expect(outcome.status).toBe('found');
    expect(outcome.items).toEqual(['fast', 'fast-2']);
    expectValidWalk(graph, 0, outcome.items);
  });

  it('returns the first-found path when several shortest paths exist', () => {
    // Both 0→1→goal and 0→2→goal have length 2; node 1 is enqueued first.
    const graph = new Map<number, Edge[]>([
      [0, [
        { to: 1, item: 'via-1' },
        { to: 2, item: 'via-2' },
      ]],
      [1, [{ to: 9, item: 'win-a', goal: true }]],
      [2, [{ to: 9, item: 'win-b', goal: true }]],
    ]);
    const outcome = breadthFirst(0, expandOf(graph), UNLIMITED);
    expect(outcome.status).toBe('found');
    expect(outcome.items).toEqual(['via-1', 'win-a']);
    expectValidWalk(graph, 0, outcome.items);
  });

  it('reports exhaustion on a cyclic graph with no goal', () => {
    const graph = new Map<number, Edge[]>([
      [0, [{ to: 1, item: 'a' }]],
      [1, [{ to: 2, item: 'b' }]],
      [2, [{ to: 0, item: 'c' }]],
    ]);
    const outcome = breadthFirst(0, expandOf(graph), UNLIMITED);
    expect(outcome.status).toBe('exhausted');
    expect(outcome.items).toEqual([]);
    // All three distinct states are expanded exactly once despite the cycle.
    expect(outcome.explored).toBe(3);
  });

  it('deduplicates states reachable by multiple routes', () => {
    const graph = new Map<number, Edge[]>([
      [0, [
        { to: 1, item: 'a' },
        { to: 2, item: 'c' },
      ]],
      [1, [{ to: 2, item: 'b' }]],
      [2, [{ to: 3, item: 'd', goal: true }]],
    ]);
    const outcome = breadthFirst(0, expandOf(graph), UNLIMITED);
    expect(outcome.status).toBe('found');
    // The direct route wins and node 1 is expanded but contributes nothing new.
    expect(outcome.items).toEqual(['c', 'd']);
    expect(outcome.explored).toBe(3);
    expectValidWalk(graph, 0, outcome.items);
  });

  it('treats the start as a non-goal (contract)', () => {
    // A graph with a single node and no successors: even though the start is
    // the only state, the search never tests it as a goal.
    const graph = new Map<number, Edge[]>([[0, []]]);
    const outcome = breadthFirst(0, expandOf(graph), UNLIMITED);
    expect(outcome.status).toBe('exhausted');
    expect(outcome.explored).toBe(1);
    expect(outcome.items).toEqual([]);
  });

  it('reports a goal reachable by a self-loop', () => {
    const graph = new Map<number, Edge[]>([[0, [{ to: 0, item: 'spin', goal: true }]]]);
    const outcome = breadthFirst(0, expandOf(graph), UNLIMITED);
    expect(outcome.status).toBe('found');
    expect(outcome.items).toEqual(['spin']);
    expect(outcome.explored).toBe(1);
  });

  it('truncates with depth-limit before reaching a deeper goal', () => {
    const graph = new Map<number, Edge[]>([
      [0, [{ to: 1, item: 'a' }]],
      [1, [{ to: 2, item: 'b' }]],
      [2, [{ to: 3, item: 'c', goal: true }]],
    ]);
    // Goal sits at depth 3; allowing only 2 transitions must truncate.
    const outcome = breadthFirst(0, expandOf(graph), { maxNodes: 100, maxDepth: 2 });
    expect(outcome.status).toBe('depth-limit');
    expect(outcome.items).toEqual([]);
  });

  it('still finds a goal exactly at the depth limit', () => {
    const graph = new Map<number, Edge[]>([
      [0, [{ to: 1, item: 'a' }]],
      [1, [{ to: 2, item: 'b', goal: true }]],
    ]);
    const outcome = breadthFirst(0, expandOf(graph), { maxNodes: 100, maxDepth: 2 });
    expect(outcome.status).toBe('found');
    expect(outcome.items).toEqual(['a', 'b']);
  });

  it('truncates with node-limit on a wide search', () => {
    const graph = new Map<number, Edge[]>();
    // Root fans out to 5 leaves. Leaves 1-4 are dead ends; only leaf 5 leads
    // to the goal, two transitions deep. Expansion order (root, then leaves
    // 1..5) means the node cap fires before leaf 5 is ever popped.
    graph.set(0, [1, 2, 3, 4, 5].map((to, index) => ({ to, item: 'e' + index })));
    graph.set(1, [{ to: 6, item: 'm1' }]);
    graph.set(2, [{ to: 7, item: 'm2' }]);
    graph.set(3, [{ to: 8, item: 'm3' }]);
    graph.set(4, [{ to: 9, item: 'm4' }]);
    graph.set(5, [{ to: 10, item: 'm5' }]);
    graph.set(10, [{ to: 11, item: 'deep', goal: true }]);
    // maxNodes 3: root + leaves 1 and 2 are expanded, then truncation —
    // the goal (behind leaf 5) is never found.
    const outcome = breadthFirst(0, expandOf(graph), { maxNodes: 3, maxDepth: 100 });
    expect(outcome.status).toBe('node-limit');
    expect(outcome.explored).toBe(3);
    expect(outcome.items).toEqual([]);
  });

  it('rejects limits below one', () => {
    const graph = new Map<number, Edge[]>([[0, []]]);
    const expand = expandOf(graph);
    expect(() => breadthFirst(0, expand, { maxNodes: 0, maxDepth: 1 })).toThrow();
    expect(() => breadthFirst(0, expand, { maxNodes: 1, maxDepth: 0 })).toThrow();
    expect(() => breadthFirst(0, expand, { maxNodes: -1, maxDepth: -1 })).toThrow();
  });
});
