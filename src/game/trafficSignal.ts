export type TrafficLightPhase = 'green' | 'yellow' | 'red';

export interface TrafficSignalState {
  phase: TrafficLightPhase;
  t: number;
}

export interface TrafficSignalDurations {
  green: number;
  yellow: number;
  red: number;
}

export interface CrossingEvaluation {
  canEnterFromCurb: boolean;
  canContinueInCrosswalk: boolean;
  mustStopAtCurb: boolean;
  urgentClearance: boolean;
}

export interface TrafficLampIntensities {
  red: number;
  yellow: number;
  green: number;
}

export function getTrafficSignalDurations(isHardLevel: boolean): TrafficSignalDurations {
  return isHardLevel
    ? { green: 5.0, yellow: 2.5, red: 6.0 }
    : { green: 6.5, yellow: 2.5, red: 5.0 };
}

export function stepTrafficLightState(
  state: TrafficSignalState,
  dt: number,
  isHardLevel: boolean,
): TrafficSignalState {
  const safeDt = Math.max(0, dt);
  const durs = getTrafficSignalDurations(isHardLevel);
  let phase: TrafficLightPhase = state.phase;
  let t = state.t + safeDt;

  for (let guard = 0; guard < 6; guard++) {
    if (phase === 'green' && t >= durs.green) {
      t -= durs.green;
      phase = 'yellow';
    } else if (phase === 'yellow' && t >= durs.yellow) {
      t -= durs.yellow;
      phase = 'red';
    } else if (phase === 'red' && t >= durs.red) {
      t -= durs.red;
      phase = 'green';
    } else {
      break;
    }
  }

  return { phase, t };
}

export function evaluateTrafficLightCrossing(
  phase: TrafficLightPhase,
  alreadyOnCrosswalk: boolean,
): CrossingEvaluation {
  if (phase === 'green') {
    return {
      canEnterFromCurb: true,
      canContinueInCrosswalk: true,
      mustStopAtCurb: false,
      urgentClearance: false,
    };
  }
  if (phase === 'yellow') {
    return {
      canEnterFromCurb: false,
      canContinueInCrosswalk: alreadyOnCrosswalk,
      mustStopAtCurb: true,
      urgentClearance: alreadyOnCrosswalk,
    };
  }
  return {
    canEnterFromCurb: false,
    canContinueInCrosswalk: false,
    mustStopAtCurb: true,
    urgentClearance: false,
  };
}

export function getTrafficLampIntensities(
  phase: TrafficLightPhase,
  t: number,
  nowSec: number,
  isHardLevel: boolean,
): TrafficLampIntensities {
  const durs = getTrafficSignalDurations(isHardLevel);
  const greenClosingSoon = phase === 'green' && t > durs.green - 1.0;
  const greenPulse = greenClosingSoon ? (Math.floor(nowSec * 4) % 2 === 0 ? 1.85 : 0.45) : 1.75;

  return {
    red: phase === 'red' ? 1.95 : 0.08,
    yellow: phase === 'yellow' ? 1.95 : 0.08,
    green: phase === 'green' ? greenPulse : 0.08,
  };
}
