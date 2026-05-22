import { useEffect } from 'react';
import { Leva } from 'leva';
import { useSim } from '../state/store';
import { TrackDiagram } from './TrackDiagram';
import { SimControls } from './SimControls';
import { TelemetryPanel } from './TelemetryPanel';
import { AlarmsPanel } from './AlarmsPanel';
import { ControlPanel } from './ControlPanel';

export function App() {
  const play = useSim((s) => s.play);

  // Auto-start the simulation on load.
  useEffect(() => {
    play();
  }, [play]);

  return (
    <div className="app">
      <Leva collapsed={false} />
      <ControlPanel />
      <header className="header">
        <h1>Miniature Railway Control Simulation</h1>
        <SimControls />
      </header>

      <div className="layout">
        <div className="panel">
          <h2>Track &amp; Signals</h2>
          <TrackDiagram />
        </div>
        <div className="col">
          <AlarmsPanel />
          <TelemetryPanel />
        </div>
      </div>
    </div>
  );
}
