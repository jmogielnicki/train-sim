import { useSim } from '../state/store';

export function AlarmsPanel() {
  const alarms = useSim((s) => s.state.alarms);
  const failSafe = useSim((s) => s.state.failSafeActive);

  return (
    <div className="panel">
      <h2>Alarms &amp; Faults</h2>
      {failSafe && <div className="failsafe-banner">FAIL-SAFE ACTIVE — ALL SIGNALS RED</div>}
      {alarms.length === 0 ? (
        <div className="alarm ok">All systems nominal.</div>
      ) : (
        alarms.map((a, i) => (
          <div className="alarm" key={i}>
            {a}
          </div>
        ))
      )}
    </div>
  );
}
