/**
 * Bridge between the main thread and the "core" (WASM) running in a Web Worker.
 * The UI never blocks on simulation; it receives flat snapshots via messages.
 *
 * For this prototype the worker hosts a deterministic TS mirror of the Rust core
 * (same data/seed model) so the map runs without a wasm-bindgen toolchain.
 * The Rust core remains the source of truth and is built/tested in CI.
 * See docs/DECISIONS.md.
 */
import { CONFIG } from './config';

export interface SystemView {
  id: number;
  name: string;
  xLy: number;
  yLy: number;
}

export interface BodyView {
  name: string;
  kind: 'star' | 'rocky' | 'gas';
  orbitAu: number;
  angleRad: number;
  radiusPx: number;
  xAu: number;
  yAu: number;
}

export interface WorldSnapshot {
  systems: SystemView[]; // dynamic: Sol and AC-1 rotate around Galactic Center
  starfield: Float32Array; // [x0,y0,size,alpha,omega]* (initial positions + fixed omega)
  solBodies: BodyView[];
  ac1Bodies: BodyView[];
  solAc1DistanceLy: number;
  lightDelaySolAc1Years: number;
  simTimeYears: number;            // Earth years
  simTimeGalacticYears: number;    // Galactic Years (Sol orbit period)
  galacticYearLengthYears: number;
  // Density wave (visual spiral pattern rotating at fixed pattern speed).
  patternAngle: number;
  patternSpeed: number;
  patternPitchRad: number;
  patternWidthLy: number;
  patternContrast: number;
}

type SnapshotHandler = (snap: WorldSnapshot) => void;

export class CoreBridge {
  private worker: Worker;
  private onSnapshot: SnapshotHandler;
  private starfield: Float32Array = new Float32Array(0);

  constructor(onSnapshot: SnapshotHandler) {
    this.onSnapshot = onSnapshot;
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (ev: MessageEvent) => {
      const msg = ev.data;
      if (msg?.type === 'init') {
        // Static galaxy buffer transferred once (no per-tick copy).
        this.starfield = new Float32Array(msg.starfieldBuffer);
        this.onSnapshot({ ...msg.snapshot, starfield: this.starfield } as WorldSnapshot);
      } else if (msg?.type === 'snapshot') {
        this.onSnapshot({ ...msg.snapshot, starfield: this.starfield } as WorldSnapshot);
      }
    };
  }

  init(): void {
    this.worker.postMessage({
      type: 'init',
      masterSeed: CONFIG.seed.toString(),
      galaxySeed: CONFIG.galaxySeed.toString(),
      starCount: CONFIG.starCount,
      radiusLy: CONFIG.galaxyRadiusLy,
      arms: CONFIG.galaxyArms,
      pitchDeg: CONFIG.galaxyPitchDeg,
      armFraction: CONFIG.galaxyArmFraction,
      armDispersionLy: CONFIG.galaxyArmDispersionLy,
      diskScaleLengthLy: CONFIG.galaxyDiskScaleLengthLy,
      coreScaleLy: CONFIG.galaxyCoreScaleLy,
      coreFraction: CONFIG.galaxyCoreFraction,
      centerX: CONFIG.galaxyCenterX,
      centerY: CONFIG.galaxyCenterY,
      solGalacticRadiusLy: CONFIG.solGalacticRadiusLy,
      solGalacticAngleRad: CONFIG.solGalacticAngleRad,
      galacticYearLengthYears: CONFIG.galacticYearLengthYears,
      baseOmega: CONFIG.galaxyBaseOmega,
      omegaFalloffRadiusLy: CONFIG.omegaFalloffRadiusLy,
      localRigidRadiusLy: CONFIG.localRigidRadiusLy,
      solAc1DistanceLy: CONFIG.solAc1DistanceLy,
      yearsPerSecondAt1x: CONFIG.yearsPerSecondAt1x,
      patternSpeed: CONFIG.galaxyPatternSpeed,
      patternPitchRad: (CONFIG.galaxyPitchDeg * Math.PI) / 180,
      patternWidthLy: CONFIG.galaxyPatternWidthLy,
      patternContrast: CONFIG.galaxyPatternContrast,
    });
  }

  setSpeed(speed: number): void {
    this.worker.postMessage({ type: 'setSpeed', speed });
  }

  dispose(): void {
    this.worker.terminate();
  }
}
