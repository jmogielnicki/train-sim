import { useSim } from '../state/store';

export function SimControls() {
  const running = useSim((s) => s.running);
  const time = useSim((s) => s.state.time);
  const timeScale = useSim((s) => s.config.timeScale);
  const emergency = useSim((s) => s.config.faults.emergencyStop);
  const play = useSim((s) => s.play);
  const pause = useSim((s) => s.pause);
  const reset = useSim((s) => s.reset);
  const stepOnce = useSim((s) => s.stepOnce);
  const setFault = useSim((s) => s.setFault);

  return (
    <div className="controls">
      <button className={`btn ${running ? '' : 'primary'}`} onClick={() => (running ? pause() : play())}>
        {running ? 'Pause' : 'Play'}
      </button>
      <button className="btn" onClick={stepOnce} disabled={running}>
        Step
      </button>
      <button className="btn" onClick={reset}>
        Reset
      </button>
      <button
        className={`btn danger ${emergency ? 'active' : ''}`}
        onClick={() => setFault('emergencyStop', !emergency)}
      >
        {emergency ? 'Release E-Stop' : 'EMERGENCY STOP'}
      </button>
      <span className="clock">
        t = {time.toFixed(1)}s &nbsp;·&nbsp; {timeScale.toFixed(1)}×
      </span>
    </div>
  );
}
