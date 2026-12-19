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
  /** Orbital period in Earth years. */
  periodYears: number;
  /** Display radius in pixels at 1:1 zoom (artistic, not to scale). */
  radiusPx: number;
  /** Fill colour. */
  colour: string;
  /** Initial angle in radians at t=0. */
  angleRad: number;
  /** Parent body name (for moons, future use). */
  parent?: string;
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

/** The Solar System's major bodies, with real orbital data (circularised).
 *  `angleRad` is set randomly from the master-derived seed so bodies start at
 *  different points along their orbits instead of all aligned at t=0.
 *  Changing CONFIG.seed changes this layout.
 */
export const SOLAR_SYSTEM_BODIES: SolarBody[] = (() => {
  const rng = makeRng(getSolarAnglesSeed(CONFIG.seed));
  const bodies: SolarBody[] = [
    { name: 'Sol', au: 0.0, periodYears: 0, radiusPx: 14, colour: '#ffd700', angleRad: 0 },
    { name: 'Mercurio', au: 0.387, periodYears: 0.241, radiusPx: 4, colour: '#a5a5a5', angleRad: 0 },
    { name: 'Venus', au: 0.723, periodYears: 0.615, radiusPx: 6, colour: '#e3bb76', angleRad: 0 },
    { name: 'Tierra', au: 1.0, periodYears: 1.0, radiusPx: 6, colour: '#2271b3', angleRad: 0 },
    { name: 'Marte', au: 1.524, periodYears: 1.881, radiusPx: 5, colour: '#e27b58', angleRad: 0 },
    { name: 'Júpiter', au: 5.203, periodYears: 11.862, radiusPx: 10, colour: '#d39c7e', angleRad: 0 },
    { name: 'Saturno', au: 9.537, periodYears: 29.447, radiusPx: 8, colour: '#c5ab6e', angleRad: 0 },
    { name: 'Urano', au: 19.191, periodYears: 84.017, radiusPx: 5, colour: '#bbe1e4', angleRad: 0 },
    { name: 'Neptuno', au: 30.069, periodYears: 164.8, radiusPx: 5, colour: '#6081ff', angleRad: 0 },
  ];
  // Sol stays at the centre; every planet gets a random initial angle.
  for (let i = 1; i < bodies.length; i++) {
    bodies[i].angleRad = rng.nextF64() * Math.PI * 2;
  }
  return bodies;
})();

/** Compute a body's position at a given simulation time (Earth years). */
export function bodyPositionAt(body: SolarBody, simYears: number): { xAu: number; yAu: number } {
  if (body.au === 0) return { xAu: 0, yAu: 0 };
  const angle = body.angleRad + (2 * Math.PI * simYears) / body.periodYears;
  return {
    xAu: body.au * Math.cos(angle),
    yAu: body.au * Math.sin(angle),
  };
}

/** Light travel time from Sol to a body at distance `au` (in Earth years). */
export function lightDelayYears(au: number): number {
  // 1 AU ≈ 499.004 light-seconds ≈ 1.58125e-5 light-years
  const lyPerAu = 1.58125074e-5;
  return au * lyPerAu;
}