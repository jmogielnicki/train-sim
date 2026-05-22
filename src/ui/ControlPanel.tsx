import { useEffect } from 'react';
import { button, useControls } from 'leva';
import { useSim } from '../state/store';
import { topology } from '../sim/topology';
import { defaultConfig } from '../sim/defaults';

const routeBlocks = topology.mainRoute;

/** Renders no DOM itself — registers controls into the floating Leva panel. */
export function ControlPanel() {
  const setConfig = useSim((s) => s.setConfig);
  const setFault = useSim((s) => s.setFault);
  const setDispatcher = useSim((s) => s.setDispatcher);

  const sim = useControls('Simulation', {
    timeScale: { value: defaultConfig.timeScale, min: 0.25, max: 10, step: 0.25 },
  });

  const fleet = useControls('Fleet', {
    trainCount: { value: defaultConfig.trainCount, min: 1, max: 7, step: 1 },
    maxSpeed: { value: defaultConfig.maxSpeed, min: 1, max: 15, step: 0.5, label: 'max speed (m/s)' },
    acceleration: { value: defaultConfig.acceleration, min: 0.1, max: 3, step: 0.1 },
    braking: { value: defaultConfig.braking, min: 0.2, max: 4, step: 0.1 },
    slowSpeed: { value: defaultConfig.slowSpeed, min: 0.5, max: 6, step: 0.5, label: 'slow speed (m/s)' },
    trainLength: { value: defaultConfig.trainLength, min: 4, max: 30, step: 1, label: 'train length (m)' },
  });

  const signaling = useControls('Signaling', {
    cascadeDepth: { value: defaultConfig.cascadeDepth, min: 1, max: 5, step: 1 },
  });

  const crossing = useControls('Level Crossing', {
    crossingApproachDist: { value: defaultConfig.crossingApproachDist, min: 5, max: 60, step: 1, label: 'approach (m)' },
    bellDelay: { value: defaultConfig.bellDelay, min: 0, max: 8, step: 0.5, label: 'bell delay (s)' },
    barrierCloseTime: { value: defaultConfig.barrierCloseTime, min: 0.5, max: 8, step: 0.5, label: 'close time (s)' },
  });

  const tunnel = useControls('Tunnel / Turnout', {
    tunnelShowDuration: { value: defaultConfig.tunnelShowDuration, min: 5, max: 90, step: 1, label: 'show interval (s)' },
    turnoutMoveTime: { value: defaultConfig.turnoutMoveTime, min: 0.5, max: 6, step: 0.5, label: 'switch time (s)' },
  });

  const faults = useControls('Faults (fail-safe)', {
    sensorFailure: false,
    commsLoss: false,
    turnoutFeedbackMissing: false,
    positionUnknown: false,
  });

  useControls('Dispatcher', {
    turnoutLocked: { value: false, onChange: (v: boolean) => setDispatcher({ turnoutLocked: v }) },
    signalBlock: { options: routeBlocks, label: 'signal' },
    'Toggle forced RED': button((get) => {
      const b = get('Dispatcher.signalBlock') as string;
      const cur = useSim.getState().config.dispatcher.forcedRed;
      setDispatcher({ forcedRed: cur.includes(b) ? cur.filter((x) => x !== b) : [...cur, b] });
    }),
    oosBlock: { options: routeBlocks, label: 'block' },
    'Toggle out of service': button((get) => {
      const b = get('Dispatcher.oosBlock') as string;
      const cur = useSim.getState().config.dispatcher.outOfService;
      setDispatcher({ outOfService: cur.includes(b) ? cur.filter((x) => x !== b) : [...cur, b] });
    }),
    'Clear all dispatcher holds': button(() => setDispatcher({ forcedRed: [], outOfService: [], turnoutLocked: false })),
  });

  // Sync scalar controls into the simulation config.
  useEffect(() => setConfig({ timeScale: sim.timeScale }), [sim.timeScale, setConfig]);
  useEffect(() => setConfig({ trainCount: fleet.trainCount }), [fleet.trainCount, setConfig]);
  useEffect(
    () =>
      setConfig({
        maxSpeed: fleet.maxSpeed,
        acceleration: fleet.acceleration,
        braking: fleet.braking,
        slowSpeed: fleet.slowSpeed,
        trainLength: fleet.trainLength,
      }),
    [fleet.maxSpeed, fleet.acceleration, fleet.braking, fleet.slowSpeed, fleet.trainLength, setConfig],
  );
  useEffect(() => setConfig({ cascadeDepth: signaling.cascadeDepth }), [signaling.cascadeDepth, setConfig]);
  useEffect(
    () =>
      setConfig({
        crossingApproachDist: crossing.crossingApproachDist,
        bellDelay: crossing.bellDelay,
        barrierCloseTime: crossing.barrierCloseTime,
      }),
    [crossing.crossingApproachDist, crossing.bellDelay, crossing.barrierCloseTime, setConfig],
  );
  useEffect(
    () => setConfig({ tunnelShowDuration: tunnel.tunnelShowDuration, turnoutMoveTime: tunnel.turnoutMoveTime }),
    [tunnel.tunnelShowDuration, tunnel.turnoutMoveTime, setConfig],
  );
  useEffect(() => setFault('sensorFailure', faults.sensorFailure), [faults.sensorFailure, setFault]);
  useEffect(() => setFault('commsLoss', faults.commsLoss), [faults.commsLoss, setFault]);
  useEffect(() => setFault('turnoutFeedbackMissing', faults.turnoutFeedbackMissing), [faults.turnoutFeedbackMissing, setFault]);
  useEffect(() => setFault('positionUnknown', faults.positionUnknown), [faults.positionUnknown, setFault]);

  return null;
}
