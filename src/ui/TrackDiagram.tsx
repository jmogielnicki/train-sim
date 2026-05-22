import { useSim } from '../state/store';
import { blockPath, crossingPoint, pointAt, topology } from '../sim/topology';
import type { Aspect } from '../sim/types';

const ASPECT_COLOR: Record<Aspect, string> = {
  GREEN: '#2ecc40',
  SLOW: '#b6e000',
  YELLOW: '#ffdc00',
  RED: '#ff4136',
};

const deg = (rad: number) => (rad * 180) / Math.PI;

export function TrackDiagram() {
  const state = useSim((s) => s.state);
  const outOfService = useSim((s) => s.config.dispatcher.outOfService);
  const trainsById = Object.fromEntries(state.trains.map((t) => [t.id, t]));

  const blockIds = Object.keys(topology.blocks);

  return (
    <svg className="diagram" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet">
      {/* Base track */}
      {blockIds.map((id) => (
        <path
          key={`base-${id}`}
          d={blockPath(id)}
          fill="none"
          stroke={outOfService.includes(id) ? '#5a4a2a' : '#3a4753'}
          strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray={topology.blocks[id].isTunnel ? '4 8' : outOfService.includes(id) ? '10 6' : undefined}
        />
      ))}

      {/* Occupancy highlight */}
      {blockIds.map((id) => {
        const occ = state.occupancy[id];
        if (!occ) return null;
        return (
          <path
            key={`occ-${id}`}
            d={blockPath(id)}
            fill="none"
            stroke={trainsById[occ]?.color ?? '#fff'}
            strokeWidth={10}
            strokeLinecap="round"
            opacity={0.45}
          />
        );
      })}

      {/* Signals (at each block entry, offset perpendicular) */}
      {[...topology.mainRoute, topology.tunnelBlock].map((id) => {
        const p = pointAt(id, 1.5);
        const nx = -Math.sin(p.angle);
        const ny = Math.cos(p.angle);
        const sx = p.x + nx * 15;
        const sy = p.y + ny * 15;
        const aspect = state.signals[id] ?? 'RED';
        return (
          <g key={`sig-${id}`}>
            <circle cx={sx} cy={sy} r={6} fill={ASPECT_COLOR[aspect]} stroke="#000" strokeWidth={1.5} />
            {aspect === 'SLOW' && (
              <text x={sx} y={sy + 3} fontSize={8} textAnchor="middle" fill="#000" fontWeight={700}>
                S
              </text>
            )}
          </g>
        );
      })}

      {/* Turnout indicator */}
      <TurnoutMarker />

      {/* Level crossing */}
      <CrossingMarker />

      {/* Trains */}
      {state.trains.map((t) => {
        const p = pointAt(t.frontBlock, t.frontOffset);
        return (
          <g key={t.id} transform={`translate(${p.x} ${p.y}) rotate(${deg(p.angle)})`}>
            <rect x={-14} y={-7} width={28} height={14} rx={3} fill={t.color} stroke="#000" strokeWidth={1} />
            {t.brakeOn && <rect x={-14} y={-7} width={4} height={14} fill="#ff4136" />}
            <text x={0} y={3} fontSize={9} textAnchor="middle" fill="#fff" fontWeight={700}>
              {t.id}
            </text>
          </g>
        );
      })}

      <Legend />
    </svg>
  );
}

function TurnoutMarker() {
  const turnout = useSim((s) => s.state.turnout);
  const toTunnel = turnout.commanded === 'TUNNEL' && turnout.phase !== 'IDLE';
  const node = pointAt(topology.turnoutApproach, topology.blocks[topology.turnoutApproach].length);
  return (
    <g>
      <path
        d={blockPath(topology.tunnelBlock)}
        fill="none"
        stroke={toTunnel ? '#b06bff' : '#2f3a45'}
        strokeWidth={toTunnel ? 6 : 4}
        strokeDasharray="4 8"
        opacity={toTunnel ? 0.9 : 0.5}
      />
      <circle cx={node.x} cy={node.y} r={5} fill={toTunnel ? '#b06bff' : '#7fd1ff'} stroke="#000" />
      <text x={node.x} y={node.y - 12} fontSize={11} textAnchor="middle" fill="#cdd6df">
        Turnout: {turnout.position}
        {turnout.feedbackConfirmed ? '' : ' (?)'}
      </text>
      <text x={500} y={30} fontSize={11} textAnchor="middle" fill="#9aa6b2">
        TUNNEL (dark ride)
      </text>
    </g>
  );
}

function CrossingMarker() {
  const crossing = useSim((s) => s.state.crossing);
  const p = crossingPoint();
  // Road band across the track.
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  const road = 26;
  const barAngle = p.angle + (Math.PI / 2) * crossing.barrierPos;
  const bdx = Math.cos(barAngle);
  const bdy = Math.sin(barAngle);
  const barColor = crossing.barrierPos > 0.05 ? '#ff4136' : '#5a6570';
  return (
    <g>
      <line
        x1={p.x + nx * road}
        y1={p.y + ny * road}
        x2={p.x - nx * road}
        y2={p.y - ny * road}
        stroke="#4a5560"
        strokeWidth={16}
      />
      <line x1={p.x - bdx * 22} y1={p.y - bdy * 22} x2={p.x + bdx * 22} y2={p.y + bdy * 22} stroke={barColor} strokeWidth={4} strokeLinecap="round" />
      <circle cx={p.x + nx * (road + 12)} cy={p.y + ny * (road + 12)} r={6} fill={crossing.bell ? '#ffb000' : '#384350'} stroke="#000" />
      <text x={p.x} y={p.y + 44} fontSize={10} textAnchor="middle" fill="#9aa6b2">
        Crossing: {crossing.phase}
      </text>
    </g>
  );
}

function Legend() {
  const items: [Aspect, string][] = [
    ['GREEN', 'Green'],
    ['SLOW', 'Green+Slow'],
    ['YELLOW', 'Yellow'],
    ['RED', 'Red'],
  ];
  return (
    <g transform="translate(20 510)">
      {items.map(([a, label], i) => (
        <g key={a} transform={`translate(${i * 130} 0)`}>
          <circle cx={6} cy={0} r={6} fill={ASPECT_COLOR[a]} stroke="#000" />
          <text x={18} y={4} fontSize={11} fill="#9aa6b2">
            {label}
          </text>
        </g>
      ))}
    </g>
  );
}
