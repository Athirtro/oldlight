/**
 * Central tuning knobs for the map prototype.
 * Adjust these during playtests (scale/zoom feel).
 */
/**
 * Master seed for the whole game. Changing this single value changes every
 * procedurally generated aspect: galaxy layout, solar system orbital angles,
 * system identities, etc.
 *
 * Sub-seeds are derived deterministically from this master seed so that
 * every subsystem shares the same source of randomness.
 */
const MASTER_SEED: bigint = 0x4f4c444c49544754n; // "OLDLIGHT"

/** xorshift64* step used to derive sub-seeds from the master seed. */
function deriveSubSeed(master: bigint, subId: bigint): bigint {
  let x = master ^ subId;
  x ^= x << 13n;
  x ^= x >> 7n;
  x ^= x << 17n;
  return x;
}

// Sub-seed identifiers for each procedural subsystem.
const SUB_GALAXY = 0x47414c4158595f31n; // "GALAXY_1"
const SUB_SOL_SYSTEM = 0x534f4c0001n; // "SOL\x00\x01"
const SUB_AC1_SYSTEM = 0x4143310001n; // "AC1\x00\x01"
const SUB_SOLAR_ANGLES = 0x5f3759dfn; // reused from previous solar seed

export const CONFIG = {
  /** Master seed (u64). Single source of truth for all procedural generation. */
  seed: MASTER_SEED,
  /** Numeric seed passed to the worker (derived from master). */
  seedNumber: Number(MASTER_SEED & 0xffff_ffffn),

  // Derived sub-seeds (exposed for the worker and solar-system prototype).
  galaxySeed: deriveSubSeed(MASTER_SEED, SUB_GALAXY),
  solSystemSeed: deriveSubSeed(MASTER_SEED, SUB_SOL_SYSTEM),
  ac1SystemSeed: deriveSubSeed(MASTER_SEED, SUB_AC1_SYSTEM),
  solarAnglesSeed: deriveSubSeed(MASTER_SEED, SUB_SOLAR_ANGLES),

  // Galaxy generation (visual "future systems/worlds").
  starCount: 12000,
  galaxyRadiusLy: 500,
  galaxyCoreRadiusLy: 40,
  galaxyMidRadiusFraction: 0.6, // mid zone ends at 300 ly
  // Galaxy structure: logarithmic spiral arms + smooth exponential disk.
  galaxyArms: 4,
  galaxyPitchDeg: 14,         // pitch angle of logarithmic spirals
  galaxyArmFraction: 0.7,     // fraction of stars on arms vs smooth disk
  galaxyArmDispersionLy: 1.5, // radial+azimuthal scatter along arms (ly)
  galaxyDiskScaleLengthLy: 120, // exponential disk scale length (ly)
  galaxyCoreScaleLy: 8,       // central core scale (ly)
  galaxyCoreFraction: 0.15,   // fraction of stars in dense core
  // Density wave (visual modulation on top of geometric arms).
  galaxyPatternSpeed: 0.8,    // rad/year
  galaxyPatternWidthLy: 2.5,  // radial half-width of visual overdensity
  galaxyPatternContrast: 0.4, // alpha/size boost inside visual arms (0..1)
  // Galactic frame origin: Galactic Center (Sagittarius A*) at (0, 0).
  // Sol's position defines the reference angular plane (angle 0).
  galaxyCenterX: 0,
  galaxyCenterY: 0,
  solGalacticRadiusLy: 250,     // distance from Galactic Center to Sol
  solGalacticAngleRad: 0,       // initial angle of Sol (defines reference plane)

  // Galactic time: 1 Galactic Year = time for Sol to orbit Galactic Center.
  galacticYearLengthYears: 225000000,

  // Gravity-like rotation. omega is computed once per body at init and kept fixed.
  galaxyBaseOmega: 12, // rad/year at r=0 (game-y, not physical)
  omegaFalloffRadiusLy: 40,
  localRigidRadiusLy: 30, // radial band around Sol's orbit shares Sol's omega (keeps AC-1 nearest)

  // Sector view scale. Whole galaxy (~1000 ly) fits at zoom=1 on a typical screen.
  sectorPixelsPerLy: 0.8,
  sectorMinZoom: 0.08,
  sectorMaxZoom: 160,

  // Local system view (AU). Scaled so Neptune (~30 AU) fits on screen at
  // zoom ~1 while still showing inner planets clearly.
  auPixels: 60,
  localMinZoom: 0.05,
  localMaxZoom: 100000,

  // Camera
  zoomWheelFactor: 1.12,
  panDragFactor: 1.0,

  // Seamless sector <-> system zoom transitions
  sectorEnterSystemZoom: 55,
  enterSystemRadiusLy: 0.6,
  localEntryZoom: 0.35,
  localExitZoom: 0.18,
  sectorExitZoom: 45,

  // Simulation time scale (logarithmic slider).
  // Slider value v ∈ [-1, 1]:
  //   v = 0          -> 0x (paused)
  //   v > 0          -> log scale from 1x (at v≈0.02) to 31,557,600x (at v=1)
  //                   // 31,557,600x = 1 Earth year per real second
  //   v < 0          -> log scale from 1x (at v≈-0.02) to 0.1x (at v=-1)
  // 1:1 (real time = sim time) is slightly offset from center.
  // Time scale: 1 second real = 1 second sim at neutral (1x).
  // 1 year = 365.25 days = 31557600 seconds.
  yearsPerSecondAt1x: 1 / 31557600,
  // Logarithmic slider mapping:
  //   v = 0          -> 0x (paused)
  //   v ∈ (0, 1]     -> log scale from 1x to 31,557,600x
  //   v ∈ [-1, 0)    -> log scale from 1x down to 0.1x
  simTimeScaleMin: 0.1,
  simTimeScaleMax: 31557600, // 1 Earth year per real second (31,557,600 seconds/year)
  simTimeScaleDeadZone: 0.02,
  defaultSpeed: 1,

  // Fixed tutorial pair
  solAc1DistanceLy: 4.37,
} as const;

export type SimSpeed = number; // continuous multiplier, 0 = paused
