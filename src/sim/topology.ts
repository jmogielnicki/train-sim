import type { Block, Point, Topology } from './types';

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/** Sample points along a circular arc. Angles in degrees; screen y is down. */
function arc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  steps = 24,
): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((startDeg + (endDeg - startDeg) * (i / steps)) * Math.PI) / 180;
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return pts;
}

function line(a: Point, b: Point): Point[] {
  return [a, b];
}

// ---------------------------------------------------------------------------
// Layout (SVG viewBox 0 0 1000 560)
//
// Stadium loop, travelled clockwise:
//   bottom straight (left -> right) -> right curve (up) ->
//   top straight (right -> left, contains turnout/tunnel) -> left curve (down)
// ---------------------------------------------------------------------------

const BOTTOM_Y = 470;
const TOP_Y = 150;
const LEFT_X = 200;
const RIGHT_X = 800;
const R = 160;

// Bottom straight split into station / mid / crossing.
const STN = line({ x: LEFT_X, y: BOTTOM_Y }, { x: 400, y: BOTTOM_Y });
const B2 = line({ x: 400, y: BOTTOM_Y }, { x: 600, y: BOTTOM_Y });
const XING = line({ x: 600, y: BOTTOM_Y }, { x: RIGHT_X, y: BOTTOM_Y });

// Right curve: (800,470) -> (800,150), bulging right through (960,310).
const RC = arc(RIGHT_X, 310, R, 90, -90);

// Top straight split into approach / bypass / exit (travelled right -> left).
const TOP_APPROACH = line({ x: RIGHT_X, y: TOP_Y }, { x: 600, y: TOP_Y });
const BYPASS = line({ x: 600, y: TOP_Y }, { x: 400, y: TOP_Y });
const TOP_EXIT = line({ x: 400, y: TOP_Y }, { x: LEFT_X, y: TOP_Y });

// Tunnel branch: (600,150) -> (400,150) bulging up through (500,50).
const TUNNEL = arc(500, TOP_Y, 100, 0, -180);

// Left curve: (200,150) -> (200,470), bulging left through (40,310).
const LC = arc(LEFT_X, 310, R, 270, 90);

function block(b: Block): Block {
  return b;
}

export const topology: Topology = {
  turnoutApproach: 'TOP_APPROACH',
  tunnelBlock: 'TUNNEL',
  bypassBlock: 'BYPASS',
  crossingBlock: 'XING',
  mainRoute: ['STN', 'B2', 'XING', 'RC', 'TOP_APPROACH', 'BYPASS', 'TOP_EXIT', 'LC'],
  blocks: {
    STN: block({ id: 'STN', length: 40, points: STN, next: 'B2', isStation: true }),
    B2: block({ id: 'B2', length: 40, points: B2, next: 'XING' }),
    XING: block({ id: 'XING', length: 40, points: XING, next: 'RC', crossingOffset: 20 }),
    RC: block({ id: 'RC', length: 50, points: RC, next: 'TOP_APPROACH' }),
    TOP_APPROACH: block({
      id: 'TOP_APPROACH',
      length: 40,
      points: TOP_APPROACH,
      next: 'BYPASS',
      diverge: { tunnel: 'TUNNEL', bypass: 'BYPASS' },
      turnoutArea: true,
    }),
    BYPASS: block({
      id: 'BYPASS',
      length: 40,
      points: BYPASS,
      next: 'TOP_EXIT',
      isBypass: true,
      turnoutArea: true,
    }),
    TUNNEL: block({
      id: 'TUNNEL',
      length: 60,
      points: TUNNEL,
      next: 'TOP_EXIT',
      isTunnel: true,
      turnoutArea: true,
    }),
    TOP_EXIT: block({ id: 'TOP_EXIT', length: 40, points: TOP_EXIT, next: 'LC' }),
    LC: block({ id: 'LC', length: 50, points: LC, next: 'STN' }),
  },
};

// ---------------------------------------------------------------------------
// Per-block precomputed path metrics for mapping logical offset -> screen point
// ---------------------------------------------------------------------------

interface PathMetrics {
  points: Point[];
  cum: number[]; // cumulative pixel length at each point
  total: number; // total pixel length
}

const metricsCache = new Map<string, PathMetrics>();

function metrics(blockId: string): PathMetrics {
  const cached = metricsCache.get(blockId);
  if (cached) return cached;
  const pts = topology.blocks[blockId].points;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    cum.push(cum[i - 1] + Math.hypot(dx, dy));
  }
  const m = { points: pts, cum, total: cum[cum.length - 1] };
  metricsCache.set(blockId, m);
  return m;
}

/** SVG path string for a block (used for stroking the track). */
export function blockPath(blockId: string): string {
  const pts = topology.blocks[blockId].points;
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

/** Screen position + heading (radians) at a logical offset (m) into a block. */
export function pointAt(blockId: string, offsetMeters: number): { x: number; y: number; angle: number } {
  const block = topology.blocks[blockId];
  const m = metrics(blockId);
  const frac = block.length > 0 ? Math.max(0, Math.min(1, offsetMeters / block.length)) : 0;
  const target = frac * m.total;
  let i = 1;
  while (i < m.cum.length && m.cum[i] < target) i++;
  const p0 = m.points[i - 1];
  const p1 = m.points[i] ?? m.points[i - 1];
  const segLen = m.cum[i] - m.cum[i - 1] || 1;
  const t = (target - m.cum[i - 1]) / segLen;
  return {
    x: p0.x + (p1.x - p0.x) * t,
    y: p0.y + (p1.y - p0.y) * t,
    angle: Math.atan2(p1.y - p0.y, p1.x - p0.x),
  };
}

/** Screen position of the level crossing. */
export function crossingPoint(): { x: number; y: number; angle: number } {
  const b = topology.blocks[topology.crossingBlock];
  return pointAt(b.id, b.crossingOffset ?? b.length / 2);
}
