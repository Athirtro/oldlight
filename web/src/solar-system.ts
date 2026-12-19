/**
 * Solar System model for the star-system prototype.
 *
 * Isolated view of a single star system (the Solar System) with all major
 * bodies. Positions are computed analytically from orbital elements, so no
 * per-tick integration is needed.
 *
 * Time is measured in Earth years. The slider/logarithmic time control from
 * the sector prototype is reused here.
 *
 * Bodies start at random points along their orbits (deterministic from a
 * fixed seed) so they are not all aligned at t=0.
 */

import { CONFIG } from './config';

/** Small deterministic xorshift32 PRNG. Reproducible from a fixed seed. */
function makeRng(seed: number) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return {
    nextU32(): number {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return state >>> 0;
    },
    nextF64(): number {
      return (this.nextU32() >>> 0) / 0xffffffff;
    },
  };
}

export interface SolarBody {
  name: string;
  /** Orbital semi-major axis in AU. 0 for the star itself. */
  au: number;
  /** Orbital eccentricity (0 = circle, closer to 1 = more elongated). */
  eccentricity: number;
  /** Orbital period in Earth years. */
  periodYears: number;
  /** Real radius in kilometres. Used with SIZE_SCALE to compute display size. */
  radiusKm: number;
  /** Fill colour. */
  colour: string;
  /** Initial mean anomaly in radians at t=0. */
  meanAnomalyRad: number;
  /** Parent body name (for moons, future use). */
  parent?: string;
}

/**
 * Size scale: converts real radius (km) to display pixels.
 * Chosen so Sol (~696,340 km) renders at ~5 px; all other bodies keep real
 * proportions. With this scale, even small bodies stay visible (min 0.3 px).
 */
export const SIZE_SCALE = 5 / 696340;

/** Minimum display radius in px so tiny bodies remain visible. */
export const MIN_RADIUS_PX = 0.3;

/** Compute display radius in px from real radius (km), keeping real proportions. */
export function radiusPxFromKm(radiusKm: number): number {
  return Math.max(radiusKm * SIZE_SCALE, MIN_RADIUS_PX);
}

/** Derive the solar-system angles sub-seed from the master seed.
 *  Same derivation as the Rust side: master ^ SUB_SOLAR_ANGLES, then xorshift.
 */
export function getSolarAnglesSeed(masterSeed: bigint): number {
  const SUB_SOLAR_ANGLES = 0x5f3759dfn;
  let x = masterSeed ^ SUB_SOLAR_ANGLES;
  x ^= x << 13n;
  x ^= x >> 7n;
  x ^= x << 17n;
  const mask = (1n << 64n) - 1n;
  x &= mask;
  // Take low 32 bits for the xorshift32 PRNG.
  return Number(x & 0xffffffffn);
}

/** Light speed: 1 AU per 499.004 seconds (light-seconds per AU). */
export const LIGHT_SECONDS_PER_AU = 499.004;

/** Light travel time from Sol to a body at distance `au` (in Earth seconds). */
export function lightDelaySeconds(au: number): number {
  return au * LIGHT_SECONDS_PER_AU;
}

/** Light travel time from Sol to a body at distance `au` (in Earth years). */
export function lightDelayYears(au: number): number {
  const lyPerAu = 1.58125074e-5;
  return au * lyPerAu;
}

/**
 * Solve Kepler's equation: E - e*sin(E) = M for eccentric anomaly E.
 * Newton-Raphson iteration, 4 steps is enough for e < 0.3.
 */
function solveKepler(M: number, e: number): number {
  // Normalise M to [0, 2π).
  let m = ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  // Initial guess.
  let eA = m + e * Math.sin(m);
  for (let i = 0; i < 4; i++) {
    const f = eA - e * Math.sin(eA) - m;
    const f1 = 1 - e * Math.cos(eA);
    eA -= f / f1;
  }
  return eA;
}

/** Compute a body's position at a given simulation time (Earth years).
 *  Uses Keplerian elliptical orbit with the Sun at one focus.
 */
export function bodyPositionAt(body: SolarBody, simYears: number): { xAu: number; yAu: number } {
  if (body.au === 0) return { xAu: 0, yAu: 0 };

  // Mean anomaly at time t.
  const m = body.meanAnomalyRad + (2 * Math.PI * simYears) / body.periodYears;

  // Eccentric anomaly.
  const e = solveKepler(m, body.eccentricity);

  // True anomaly.
  const theta =
    2 * Math.atan(Math.sqrt((1 + body.eccentricity) / (1 - body.eccentricity)) * Math.tan(e / 2));

  // Orbital radius.
  const r = (body.au * (1 - body.eccentricity ** 2)) / (1 + body.eccentricity * Math.cos(theta));

  return {
    xAu: r * Math.cos(theta),
    yAu: r * Math.sin(theta),
  };
}

/** The Solar System's major bodies, with real orbital data (elliptical).
 *  `meanAnomalyRad` is set randomly from the master-derived seed so bodies
 *  start at different points along their orbits instead of all aligned at t=0.
 *  Changing CONFIG.seed changes this layout.
 */
export const SOLAR_SYSTEM_BODIES: SolarBody[] = (() => {
  const rng = makeRng(getSolarAnglesSeed(CONFIG.seed));
  const bodies: SolarBody[] = [
    // name, au, eccentricity, periodYears, radiusKm, colour
    // Real radii (km): source NASA planetary facts.
    { name: 'Sol', au: 0.0, eccentricity: 0, periodYears: 0, radiusKm: 696340, colour: '#ffd700', meanAnomalyRad: 0 },
    { name: 'Mercurio', au: 0.387, eccentricity: 0.2056, periodYears: 0.2408, radiusKm: 2440, colour: '#a5a5a5', meanAnomalyRad: 0 },
    { name: 'Venus', au: 0.723, eccentricity: 0.0068, periodYears: 0.6152, radiusKm: 6052, colour: '#e3bb76', meanAnomalyRad: 0 },
    { name: 'Tierra', au: 1.0, eccentricity: 0.0167, periodYears: 1.0, radiusKm: 6371, colour: '#2271b3', meanAnomalyRad: 0 },
    { name: 'Marte', au: 1.524, eccentricity: 0.0934, periodYears: 1.881, radiusKm: 3390, colour: '#e27b58', meanAnomalyRad: 0 },
    { name: 'Júpiter', au: 5.203, eccentricity: 0.0489, periodYears: 11.862, radiusKm: 69911, colour: '#d39c7e', meanAnomalyRad: 0 },
    { name: 'Saturno', au: 9.537, eccentricity: 0.0565, periodYears: 29.447, radiusKm: 58232, colour: '#c5ab6e', meanAnomalyRad: 0 },
    { name: 'Urano', au: 19.191, eccentricity: 0.0457, periodYears: 84.017, radiusKm: 25362, colour: '#bbe1e4', meanAnomalyRad: 0 },
    { name: 'Neptuno', au: 30.069, eccentricity: 0.0113, periodYears: 164.8, radiusKm: 24622, colour: '#6081ff', meanAnomalyRad: 0 },
  ];
  // Sol stays at the centre; every planet gets a random initial mean anomaly.
  for (let i = 1; i < bodies.length; i++) {
    bodies[i].meanAnomalyRad = rng.nextF64() * Math.PI * 2;
  }
  return bodies;
})();

/** Find a body by name. */
export function findBody(name: string): SolarBody | undefined {
  return SOLAR_SYSTEM_BODIES.find((b) => b.name === name);
}

/**
 * A light ray travelling from Sol to a target body at the speed of light.
 * The ray position advances at 1 AU per LIGHT_SECONDS_PER_AU simulated seconds.
 */
export class LightRay {
  private startTimeYears = 0;
  private active = false;
  private targetAu = 0;
  private targetAngle = 0;

  /** Start a ray from Sol to the given body at the given simulation time. */
  start(target: SolarBody, simYears: number): void {
    this.startTimeYears = simYears;
    this.targetAu = target.au;
    this.targetAngle = target.meanAnomalyRad; // direction at start (simplified)
    this.active = true;
  }

  stop(): void {
    this.active = false;
  }

  /** Current position of the light front in AU from Sol, or null if inactive. */
  getPosition(simYears: number): { xAu: number; yAu: number } | null {
    if (!this.active) return null;

    const elapsedSeconds = (simYears - this.startTimeYears) * 365.25 * 24 * 3600;
    const distanceAu = Math.min(elapsedSeconds / LIGHT_SECONDS_PER_AU, this.targetAu);

    if (distanceAu >= this.targetAu) {
      this.active = false;
      return null;
    }

    return {
      xAu: distanceAu * Math.cos(this.targetAngle),
      yAu: distanceAu * Math.sin(this.targetAngle),
    };
  }
}