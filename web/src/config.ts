/**
 * Central tuning knobs for the map prototype.
 * Adjust these during playtests (scale/zoom feel).
 */
export const CONFIG = {
  seed: 0x4f4c444c49544754n, // "OLDLIGHT" (conceptual u64)
  seedNumber: 1337, // numeric seed passed to WASM for starfield

  // Galaxy/sector view
  starfieldCount: 1200,
  starfieldRadiusLy: 40,
  sectorPixelsPerLy: 60, // base scale at zoom=1 in sector view
  sectorMinZoom: 0.2,
  sectorMaxZoom: 80,

  // Local system view (AU)
  auPixels: 140, // base scale at zoom=1 in local view
  localMinZoom: 0.2,
  localMaxZoom: 20,

  // Camera
  zoomWheelFactor: 1.12, // multiplicative per wheel step (log/perceptual feel)
  panDragFactor: 1.0,

  // Simulation
  defaultSpeed: 1 as 1 | 10 | 100,
  // Light
  solAc1DistanceLy: 4.37,
} as const;

export type SimSpeed = 1 | 10 | 100;
