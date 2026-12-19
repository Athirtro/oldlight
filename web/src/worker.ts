/**
 * Simulation worker.
 * Hosts the deterministic "core" for the prototype and emits snapshots.
 *
 * The galaxy is generated/represented in polar coordinates (radius + angle),
 * then converted to Cartesian for rendering. Each body gets its omega once at
 * init and keeps it for the whole simulation.
 */

interface InitMsg {
  type: 'init';
  masterSeed: string;
  galaxySeed: string;
  starCount: number;
  radiusLy: number;
  arms: number;
  pitchDeg: number;
  armFraction: number;
  armDispersionLy: number;
  diskScaleLengthLy: number;
  coreScaleLy: number;
  coreFraction: number;
  centerX: number;
  centerY: number;
  solGalacticRadiusLy: number;
  solGalacticAngleRad: number;
  galacticYearLengthYears: number;
  baseOmega: number;
  omegaFalloffRadiusLy: number;
  localRigidRadiusLy: number;
  solAc1DistanceLy: number;
  yearsPerSecondAt1x: number;
  patternSpeed: number;
  patternPitchRad: number;
  patternWidthLy: number;
  patternContrast: number;
}
interface SpeedMsg { type: 'setSpeed'; speed: number }
type InMsg = InitMsg | SpeedMsg;

interface BodyView {
  name: string;
  kind: 'star' | 'rocky' | 'gas';
  orbitAu: number;
  angleRad: number;
  radiusPx: number;
  xAu: number;
  yAu: number;
}

interface GalaxyParams {
  seed: bigint;
  count: number;
  radiusLy: number;
  arms: number;
  pitchDeg: number;
  armFraction: number;
  armDispersionLy: number;
  diskScaleLengthLy: number;
  coreScaleLy: number;
  coreFraction: number;
  centerX: number;
  centerY: number;
  solGalacticRadiusLy: number;
  solGalacticAngleRad: number;
  galacticYearLengthYears: number;
  baseOmega: number;
  omegaFalloffRadiusLy: number;
  localRigidRadiusLy: number;
  solAc1DistanceLy: number;
  patternSpeed: number;
  patternPitchRad: number;
  patternWidthLy: number;
  patternContrast: number;
}

// --- deterministic PRNG (xorshift64*), matching core/src/system.rs ---
function makeRng(seed: bigint) {
  let state = seed === 0n ? 0x9e3779b97f4a7c15n : seed;
  const mask = (1n << 64n) - 1n;
  const mul = 0x2545f4914f6cdd1dn;
  return {
    nextU64(): bigint {
      let x = state;
      x ^= (x >> 12n) & mask;
      x ^= (x << 25n) & mask;
      x ^= (x >> 27n) & mask;
      state = x & mask;
      return (state * mul) & mask;
    },
    nextF64(): number {
      const v = this.nextU64() >> 11n;
      return Number(v) / 2 ** 53;
    },
    normal(): number {
      let u1 = this.nextF64();
      if (u1 < 1e-12) u1 = 1e-12;
      const u2 = this.nextF64();
      return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    },
  };
}

/** Angular velocity at radius r. Computed once per body and then kept fixed. */
function omegaAt(r: number, p: GalaxyParams): number {
  return p.baseOmega / (1 + r / p.omegaFalloffRadiusLy);
}

/**
 * Returns true if a star at (rStar, thetaStar0) with angular velocity omegaStar
 * will come within `ac1Dist` ly of Sol during [0, tMax] years.
 * Sol orbits Galactic Center at (solRadius, solTheta0) with angular velocity solOmega.
 * Uses the analytic distance law for two bodies on circular orbits:
 *   d²(t) = R² + Rs² - 2·R·Rs·cos(deltaTheta0 + deltaOmega·t)
 * If the relative angle completes a full turn within [0, tMax], the minimum
 * distance is |R - Rs|. Otherwise the minimum is at one of the interval ends
 * (or at the closest approach to a full turn inside the interval).
 */
function willApproachSolWithin(
  rStar: number,
  thetaStar0: number,
  omegaStar: number,
  tMax: number,
  solRadius: number,
  solTheta0: number,
  solOmega: number,
  ac1Dist: number
): boolean {
  const threshold = ac1Dist + 0.05;
  const dR = Math.abs(rStar - solRadius);

  const dw = omegaStar - solOmega;

  // Same angular velocity: distance is constant.
  if (Math.abs(dw) < 1e-12) {
    return dR <= threshold;
  }

  // If the relative angle completes a full turn within [0, tMax],
  // the stars will align (cos = 1) and d_min = |R - Rs|.
  const TAlign = (2 * Math.PI) / Math.abs(dw);
  if (tMax >= TAlign) {
    return dR <= threshold;
  }

  // No full alignment in the window. Check interval ends.
  const dTheta0 = thetaStar0 - solTheta0;
  const dThetaEnd = dTheta0 + dw * tMax;

  const cos0 = Math.cos(dTheta0);
  const cosT = Math.cos(dThetaEnd);
  const d0 = Math.sqrt(rStar * rStar + solRadius * solRadius - 2 * rStar * solRadius * cos0);
  const dT = Math.sqrt(rStar * rStar + solRadius * solRadius - 2 * rStar * solRadius * cosT);
  if (d0 <= threshold || dT <= threshold) return true;

  // Check if the relative-angle path crosses 0 (mod 2π) inside the window.
  const twoPi = 2 * Math.PI;
  const a = ((dTheta0 % twoPi) + twoPi) % twoPi;
  const b = ((dThetaEnd % twoPi) + twoPi) % twoPi;

  if (dw > 0) {
    // Angle increases. Crosses 0 if we wrap past 2π.
    if (a > b) return true;
  } else {
    // Angle decreases. Crosses 0 if we wrap past 0 downward.
    if (a < b) return true;
  }

  return false;
}

/**
 * Generate the galaxy using logarithmic spiral arms as the primary structure,
 * plus a smooth exponential disk and a dense core. All positions are relative
 * to the Galactic Center (origin). No hard zones or rejection sampling rings.
 * Output layout per star (5 floats): [xLy, yLy, size, alpha, omega].
 */
function generateGalaxy(p: GalaxyParams): Float32Array<ArrayBuffer> {
  const rng = makeRng(p.seed);
  const out: Float32Array<ArrayBuffer> = new Float32Array(p.count * 5);

  const m = Math.max(1, p.arms);
  const pitchRad = (p.pitchDeg * Math.PI) / 180;
  const tanPitch = Math.tan(pitchRad);

  // Sol's position relative to Galactic Center defines the reference plane (angle 0).
  const solRadius = p.solGalacticRadiusLy;
  const solTheta0 = p.solGalacticAngleRad;
  // Mirror the worker's f32 storage so all rigidly rotating bodies use the
  // exact same angular velocity as Sol and AC-1.
  const solOmega = Math.fround(omegaAt(solRadius, p));

  // Precompute arm base angles.
  const armBaseAngles: number[] = [];
  for (let k = 0; k < m; k++) {
    armBaseAngles.push((2 * Math.PI * k) / m);
  }

  let accepted = 0;
  let attempts = 0;
  const maxAttempts = p.count * 10; // much less waste; we place stars directly

  // Guarantee AC-1 stays the closest system to Sol for at least 10,000 sim years.
  const ac1GuardYears = 10_000;

  while (accepted < p.count && attempts < maxAttempts) {
    attempts++;

    // Decide component: core / arm / smooth disk.
    const uComp = rng.nextF64();
    let r: number;
    let theta: number;
    let onArm = false;

    if (uComp < p.coreFraction) {
      // Dense core: exponential sphere with scale p.coreScaleLy.
      const u = rng.nextF64();
      r = -p.coreScaleLy * Math.log(1 - u + 1e-12);
      r = Math.min(r, p.coreScaleLy * 4); // cap
      theta = rng.nextF64() * Math.PI * 2;
    } else if (uComp < p.coreFraction + p.armFraction * (1 - p.coreFraction)) {
      // Spiral arm: sample along logarithmic spirals.
      onArm = true;
      const armIdx = Math.floor(rng.nextF64() * m);
      const armBase = armBaseAngles[armIdx];

      // Sample radius with exponential disk profile (so arms fade with radius).
      const u = rng.nextF64();
      r = -p.diskScaleLengthLy * Math.log(1 - u + 1e-12);
      r = Math.min(r, p.radiusLy * 0.95); // keep within galaxy radius

      // Logarithmic spiral: theta = armBase + (r / r0) * cot(pitch) + noise
      const spiral = (r / p.diskScaleLengthLy) * (1 / tanPitch);
      const noiseR = rng.normal() * p.armDispersionLy;
      const noiseT = rng.normal() * (p.armDispersionLy / Math.max(0.1, r));
      theta = armBase + spiral + noiseT;

      // Small radial scatter along the arm.
      r += noiseR;
      if (r < 0) r = 0;
      if (r > p.radiusLy) r = p.radiusLy;
    } else {
      // Smooth exponential disk.
      const u = rng.nextF64();
      r = -p.diskScaleLengthLy * Math.log(1 - u + 1e-12);
      r = Math.min(r, p.radiusLy * 0.95);
      theta = rng.nextF64() * Math.PI * 2;
    }

    // Polar -> Cartesian relative to Galactic Center (origin).
    const relX = r * Math.cos(theta);
    const relY = r * Math.sin(theta);
    const x = relX;
    const y = relY;

    // Bodies near Sol's galactic radius share Sol's omega: the local group
    // rotates rigidly around the Galactic Center and AC-1 stays the nearest.
    const omega = Math.abs(r - solRadius) <= p.localRigidRadiusLy ? solOmega : omegaAt(r, p);

    // Guarantee AC-1 remains the closest system to Sol for at least 10,000 years.
    if (willApproachSolWithin(r, theta, omega, ac1GuardYears, solRadius, solTheta0, solOmega, p.solAc1DistanceLy)) {
      continue;
    }

    const rn = Math.min(1, r / p.radiusLy);
    // Core boost for visual brightness.
    const coreBoost = Math.exp(-rn * 3.2);
    // Arm stars are slightly brighter.
    const armBoost = onArm ? 0.15 : 0;
    const size = Math.min(2.8, 0.5 + coreBoost * 1.8 + armBoost + rng.nextF64() * 0.5);
    const alpha = Math.min(0.95, Math.max(0.1, 0.15 + coreBoost * 0.6 + armBoost * 0.3 + (1 - rn) * 0.1 + rng.nextF64() * 0.08));

    const o = accepted * 5;
    out[o] = x;
    out[o + 1] = y;
    out[o + 2] = size;
    out[o + 3] = alpha;
    out[o + 4] = omega;
    accepted++;
  }

  console.log(`[galaxy] accepted ${accepted}/${p.count} stars in ${attempts} attempts`);
  return out.slice(0, accepted * 5);
}

function bodyPos(b: { orbitAu: number; angleRad: number }) {
  if (b.orbitAu === 0) return { xAu: 0, yAu: 0 };
  return { xAu: b.orbitAu * Math.cos(b.angleRad), yAu: b.orbitAu * Math.sin(b.angleRad) };
}

function solBodies(): BodyView[] {
  const defs = [
    { name: 'Sol', kind: 'star' as const, orbitAu: 0.0, angleRad: 0.0, radiusPx: 10.0 },
    { name: 'Tierra', kind: 'rocky' as const, orbitAu: 1.0, angleRad: 0.7, radiusPx: 4.0 },
    { name: 'Marte', kind: 'rocky' as const, orbitAu: 1.524, angleRad: 2.1, radiusPx: 3.2 },
  ];
  return defs.map((d) => ({ ...d, ...bodyPos(d) }));
}

function ac1Bodies(): BodyView[] {
  const defs = [
    { name: 'Alpha Centauri A', kind: 'star' as const, orbitAu: 0.0, angleRad: 0.0, radiusPx: 9.0 },
    { name: 'AC-1b', kind: 'rocky' as const, orbitAu: 1.2, angleRad: 1.0, radiusPx: 3.8 },
  ];
  return defs.map((d) => ({ ...d, ...bodyPos(d) }));
}

let speed = 1; // continuous multiplier, 0 = paused
let simTimeYears = 0;
let last = performance.now();
let ready = false;
let solAc1DistanceLy = 4.37;
let sharedOmega = 0;
let yearsPerSecondAt1x = 0.05;
let accumulator = 0;
let patternSpeed = 0;
let patternAngle = 0;
let patternPitchRad = 0;
let patternWidthLy = 0;
let patternContrast = 0;
let galacticYearLengthYears = 225000000;

let solX0 = 0;
let solY0 = 0;
let ac1X0 = 0;
let ac1Y0 = 0;

function currentSystems() {
  // Sol and AC-1 orbit the Galactic Center (origin) rigidly with shared omega.
  const angle = sharedOmega * simTimeYears;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const sol = {
    x: solX0 * c - solY0 * s,
    y: solX0 * s + solY0 * c,
  };
  const ac1 = {
    x: ac1X0 * c - ac1Y0 * s,
    y: ac1X0 * s + ac1Y0 * c,
  };
  return [
    { id: 0, name: 'Sol', xLy: sol.x, yLy: sol.y },
    { id: 1, name: 'Alpha Centauri (AC-1)', xLy: ac1.x, yLy: ac1.y },
  ];
}

function buildSnapshot() {
  return {
    systems: currentSystems(),
    solBodies: solBodies(),
    ac1Bodies: ac1Bodies(),
    solAc1DistanceLy,
    lightDelaySolAc1Years: solAc1DistanceLy, // c = 1 ly/year
    simTimeYears,
    simTimeGalacticYears: simTimeYears / galacticYearLengthYears,
    galacticYearLengthYears,
    patternAngle,
    patternSpeed,
    patternPitchRad,
    patternWidthLy,
    patternContrast,
  };
}

function tick() {
  const now = performance.now();
  const dtSec = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (ready) {
    accumulator += dtSec;
    const fixedStep = 1 / 60;
    while (accumulator >= fixedStep) {
      simTimeYears += fixedStep * yearsPerSecondAt1x * speed;
      // Density wave pattern rotates at fixed pattern speed (rigid rotation).
      patternAngle += fixedStep * patternSpeed;
      accumulator -= fixedStep;
    }
    (self as unknown as Worker).postMessage({ type: 'snapshot', snapshot: buildSnapshot() });
  }
  setTimeout(tick, 16);
}

self.onmessage = (ev: MessageEvent<InMsg>) => {
  const msg = ev.data;
  if (msg.type === 'init') {
    const params: GalaxyParams = {
      seed: BigInt(msg.galaxySeed),
      count: msg.starCount,
      radiusLy: msg.radiusLy,
      arms: msg.arms,
      pitchDeg: msg.pitchDeg,
      armFraction: msg.armFraction,
      armDispersionLy: msg.armDispersionLy,
      diskScaleLengthLy: msg.diskScaleLengthLy,
      coreScaleLy: msg.coreScaleLy,
      coreFraction: msg.coreFraction,
      centerX: msg.centerX,
      centerY: msg.centerY,
      solGalacticRadiusLy: msg.solGalacticRadiusLy,
      solGalacticAngleRad: msg.solGalacticAngleRad,
      galacticYearLengthYears: msg.galacticYearLengthYears,
      baseOmega: msg.baseOmega,
      omegaFalloffRadiusLy: msg.omegaFalloffRadiusLy,
      localRigidRadiusLy: msg.localRigidRadiusLy,
      solAc1DistanceLy: msg.solAc1DistanceLy,
      patternSpeed: msg.patternSpeed,
      patternPitchRad: msg.patternPitchRad,
      patternWidthLy: msg.patternWidthLy,
      patternContrast: msg.patternContrast,
    };

    solAc1DistanceLy = params.solAc1DistanceLy;
    galacticYearLengthYears = params.galacticYearLengthYears;
    yearsPerSecondAt1x = msg.yearsPerSecondAt1x;
    patternSpeed = params.patternSpeed;
    patternPitchRad = params.patternPitchRad;
    patternWidthLy = params.patternWidthLy;
    patternContrast = params.patternContrast;
    patternAngle = 0;

    // Sol's initial position relative to Galactic Center (origin).
    // Angle 0 = reference plane (line GC -> Sol).
    solX0 = params.solGalacticRadiusLy * Math.cos(params.solGalacticAngleRad);
    solY0 = params.solGalacticRadiusLy * Math.sin(params.solGalacticAngleRad);

    // AC-1 sits 4.37 ly further out along the same radial line from Sol.
    ac1X0 = solX0 + params.solAc1DistanceLy * Math.cos(params.solGalacticAngleRad);
    ac1Y0 = solY0 + params.solAc1DistanceLy * Math.sin(params.solGalacticAngleRad);

    sharedOmega = Math.fround(omegaAt(params.solGalacticRadiusLy, params));

    const starfield = generateGalaxy(params);
    ready = true;
    simTimeYears = 0;
    accumulator = 0;
    last = performance.now();

    // Static galaxy buffer transferred once. Positions are rotated at render
    // time using each star's fixed omega and the shared simulation time.
    (self as unknown as Worker).postMessage(
      { type: 'init', starfieldBuffer: starfield.buffer, snapshot: buildSnapshot() },
      [starfield.buffer],
    );
  } else if (msg.type === 'setSpeed') {
    speed = msg.speed;
  }
};

tick();
