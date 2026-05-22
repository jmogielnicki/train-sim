// Framework-agnostic types for the railway simulation core.
// Everything here is plain serializable data so the engine can stay a pure
// step(state, config, dt) -> state function (deterministic + easy to test).

export type Aspect = 'GREEN' | 'SLOW' | 'YELLOW' | 'RED';
// 'SLOW' represents the spec's "GREEN + SLOW" aspect (proceed slowly).

export type TurnoutBranch = 'BYPASS' | 'TUNNEL';

export interface Point {
  x: number;
  y: number;
}

export interface Block {
  id: string;
  /** Logical length in meters (independent of pixel geometry). */
  length: number;
  /** Polyline geometry in SVG coordinates (direction of travel). */
  points: Point[];
  /** Default next block along the main/bypass loop. null only if unset. */
  next: string | null;
  /** If this block ends at the turnout, the two possible successors. */
  diverge?: { tunnel: string; bypass: string };
  /** True for the three blocks that make up the turnout area. */
  turnoutArea?: boolean;
  isStation?: boolean;
  isTunnel?: boolean;
  isBypass?: boolean;
  /** If set, this block contains a level crossing at the given offset (m). */
  crossingOffset?: number;
}

export interface Topology {
  blocks: Record<string, Block>;
  /** Ordered ring of block ids using the bypass branch (the normal route). */
  mainRoute: string[];
  /** Block whose end is the turnout diverge node. */
  turnoutApproach: string;
  tunnelBlock: string;
  bypassBlock: string;
  crossingBlock: string;
}

export interface Faults {
  sensorFailure: boolean;
  commsLoss: boolean;
  turnoutFeedbackMissing: boolean;
  positionUnknown: boolean;
  emergencyStop: boolean;
}

export interface DispatcherCommands {
  /** Block entry signals forced to RED by the operator. */
  forcedRed: string[];
  /** Operator lock: turnout may not move (held at current commanded branch). */
  turnoutLocked: boolean;
  /** Blocks removed from service (treated as occupied). */
  outOfService: string[];
}

export interface Config {
  trainCount: number;
  maxSpeed: number; // m/s
  acceleration: number; // m/s^2
  braking: number; // m/s^2
  slowSpeed: number; // m/s used for SLOW / turnout area
  trainLength: number; // m
  cascadeDepth: number; // blocks of advance warning before a RED
  crossingApproachDist: number; // m before crossing that triggers the bell
  bellDelay: number; // s between bell start and barriers closing
  barrierCloseTime: number; // s for barriers to fully close
  barrierOpenTime: number; // s for barriers to fully open
  tunnelShowDuration: number; // s minimum spacing between tunnel runs
  turnoutMoveTime: number; // s for the turnout to physically throw
  timeScale: number; // sim-seconds per real-second multiplier
  faults: Faults;
  dispatcher: DispatcherCommands;
}

export interface TrainState {
  id: string;
  label: string;
  color: string;
  /** Block containing the front of the train. */
  frontBlock: string;
  /** Distance (m) of the front into frontBlock. */
  frontOffset: number;
  speed: number; // m/s
  length: number; // m (front-to-rear)
  /** Blocks the train body currently occupies, front-most first. */
  occupiedBlocks: string[];
  brakeOn: boolean;
  battery: number; // %
  temperature: number; // deg C
  hasTunnelPermission: boolean;
  /** Branch the train is currently committed to at the turnout, if any. */
  routedVia: TurnoutBranch | null;
}

export type CrossingPhase = 'OPEN' | 'BELL' | 'CLOSING' | 'CLOSED' | 'OPENING';

export interface CrossingState {
  phase: CrossingPhase;
  timer: number; // seconds elapsed in the current timed phase
  bell: boolean;
  /** 0 = fully open (cars pass), 1 = fully closed (track protected). */
  barrierPos: number;
}

export type TurnoutPhase =
  | 'IDLE'
  | 'GRANTED'
  | 'SWITCHING'
  | 'LOCKED'
  | 'REVERTING';

export interface TurnoutState {
  phase: TurnoutPhase;
  position: TurnoutBranch | 'MOVING';
  commanded: TurnoutBranch;
  feedbackConfirmed: boolean;
  moveTimer: number;
  /** Train currently granted the tunnel route. */
  permittedTrainId: string | null;
  /** Sim time when the last tunnel show finished (for cooldown). */
  lastShowEnd: number;
}

export interface SimState {
  time: number; // sim seconds since reset
  trains: TrainState[];
  signals: Record<string, Aspect>; // keyed by the block the signal protects (entry)
  occupancy: Record<string, string | null>; // block id -> occupying train id
  crossing: CrossingState;
  turnout: TurnoutState;
  alarms: string[];
  failSafeActive: boolean;
}
