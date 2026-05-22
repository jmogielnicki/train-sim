import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useSim } from '../state/store';

function batteryColor(pct: number): string {
  if (pct > 50) return '#2ecc40';
  if (pct > 20) return '#ffdc00';
  return '#ff4136';
}

export function TelemetryPanel() {
  const trains = useSim((s) => s.state.trains);
  const history = useSim((s) => s.history);

  return (
    <div className="panel">
      <h2>Train Telemetry</h2>
      <div style={{ width: '100%', height: 160 }}>
        <ResponsiveContainer>
          <LineChart data={history} margin={{ top: 4, right: 8, bottom: 0, left: -24 }}>
            <CartesianGrid stroke="#2a333d" />
            <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#8b97a3' }} />
            <YAxis tick={{ fontSize: 10, fill: '#8b97a3' }} />
            <Tooltip contentStyle={{ background: '#1a2129', border: '1px solid #313c48', fontSize: 12 }} />
            {trains.map((t) => (
              <Line key={t.id} type="monotone" dataKey={t.id} stroke={t.color} dot={false} strokeWidth={1.5} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {trains.map((t) => (
        <div className="train-card" key={t.id}>
          <div className="top">
            <span className="swatch" style={{ background: t.color }} />
            {t.label}
            {t.hasTunnelPermission && <span className="tag perm">TUNNEL</span>}
            <span className="tag">{t.frontBlock}</span>
            {t.brakeOn && <span className="tag" style={{ color: '#ff8a80' }}>BRAKE</span>}
          </div>
          <div className="kv">
            <span>Speed</span>
            <b>{t.speed.toFixed(1)} m/s</b>
          </div>
          <div className="kv">
            <span>Battery</span>
            <b>{t.battery.toFixed(0)}%</b>
          </div>
          <div className="bar">
            <span style={{ width: `${t.battery}%`, background: batteryColor(t.battery) }} />
          </div>
          <div className="kv">
            <span>Temp</span>
            <b>{t.temperature.toFixed(0)} °C</b>
          </div>
        </div>
      ))}
    </div>
  );
}
