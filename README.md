# Miniature Railway Control Simulation

A web-based simulation of the Miniature Railway Control System described in
`Miniature Railway Control System.txt`. It models the **control logic** of a
small multi-train railway — block occupancy, cascade signalling, the
tunnel/bypass turnout, the level crossing, and fail-safe behaviour — so the
operational behaviour can be explored before the physical system is built.

This simulates the *logic and operation*, not the hardware (RS485, LoRa,
ESP32, Raspberry Pi). The simulation core (`src/sim`) is framework-agnostic so
it can later be ported to the real controller.

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
```

```bash
npm test         # run the simulation + UI tests
npm run build    # typecheck + production build
```

## What you can do

- **Watch** 4–7 trains circulate, holding safe block spacing via cascade
  signals (GREEN / GREEN+SLOW / YELLOW / RED).
- **See** the turnout automatically grant one train the tunnel "dark ride"
  route while the others bypass, then revert once it has cleared.
- **Observe** the level crossing ring its bell, close, and reopen as trains
  approach and clear.
- **Tweak** every variable live from the control panel (top-right): fleet size,
  speeds, acceleration/braking, cascade depth, crossing timings, tunnel show
  interval, and simulation speed.
- **Inject faults** (sensor failure, comms loss, missing turnout feedback,
  unknown train position) and watch the system fail safe — signals go RED.
- **Dispatch**: force a signal RED, lock the turnout, take a block out of
  service, or hit the EMERGENCY STOP, and see signals cascade automatically.

## Architecture

| Area | Location | Notes |
| --- | --- | --- |
| Simulation core | `src/sim` | Pure, deterministic `step(state, config, dt)`. No React. |
| Track topology | `src/sim/topology.ts` | Editable loop: blocks, turnout, crossing, geometry. |
| State + loop | `src/state/store.ts` | Zustand store + fixed-timestep rAF driver. |
| UI | `src/ui` | SVG track diagram, Leva control panel, Recharts telemetry. |

The control logic (crossing, turnout/tunnel, fail-safe) is implemented as small
pure reducers driven by the simulated clock, which keeps the whole engine
deterministic and unit-testable — see `src/sim/*.test.ts`.

## Stack

Vite + React + TypeScript, Zustand (state), Leva (control panel),
Recharts (telemetry), SVG (track diagram), Vitest (tests).
