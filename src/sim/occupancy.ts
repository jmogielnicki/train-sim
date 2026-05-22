import type { SimState, Topology, TrainState } from './types';

/**
 * Recompute which blocks a train's body spans, given its front position and
 * length. Walks backward from the front along the train's recorded path
 * (occupiedBlocks, front-most first) and trims blocks the rear has cleared.
 * Returns the trimmed, front-most-first list.
 */
export function recomputeOccupiedBlocks(train: TrainState, topo: Topology): string[] {
  const path = train.occupiedBlocks.length ? train.occupiedBlocks : [train.frontBlock];
  // Distance from the front, going backward, that the body still covers.
  let remaining = train.length;
  const kept: string[] = [];

  // Front block: body present from the front back to frontOffset.
  kept.push(path[0]);
  remaining -= train.frontOffset;

  let i = 1;
  while (remaining > 0 && i < path.length) {
    const blk = topo.blocks[path[i]];
    if (!blk) break;
    kept.push(path[i]);
    remaining -= blk.length;
    i++;
  }
  return kept;
}

/** Distance (m) of the rear of the train into its rear-most block. */
export function rearOffset(train: TrainState, topo: Topology): number {
  const rearBlockId = train.occupiedBlocks[train.occupiedBlocks.length - 1];
  const rearBlock = topo.blocks[rearBlockId];
  if (train.occupiedBlocks.length === 1) {
    return Math.max(0, train.frontOffset - train.length);
  }
  // Body length lying in blocks ahead of the rear-most block.
  let aheadLen = train.frontOffset;
  for (let i = 1; i < train.occupiedBlocks.length - 1; i++) {
    aheadLen += topo.blocks[train.occupiedBlocks[i]].length;
  }
  const inRear = train.length - aheadLen;
  return Math.max(0, rearBlock.length - inRear);
}

/** Build block -> occupying train id (null if free). */
export function buildOccupancyMap(
  trains: TrainState[],
  topo: Topology,
): Record<string, string | null> {
  const map: Record<string, string | null> = {};
  for (const id of Object.keys(topo.blocks)) map[id] = null;
  for (const t of trains) {
    for (const b of t.occupiedBlocks) map[b] = t.id;
  }
  return map;
}

/** True if any two trains share a block (a collision / unsafe overlap). */
export function detectCollision(state: SimState): boolean {
  const seen = new Set<string>();
  for (const t of state.trains) {
    for (const b of t.occupiedBlocks) {
      if (seen.has(b)) return true;
      seen.add(b);
    }
  }
  return false;
}
