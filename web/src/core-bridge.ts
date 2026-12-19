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
  systems: SystemView[];
  starfield: Float32Array; // [x,y,size,alpha,hint]*
  solBodies: BodyView[];
  ac1Bodies: BodyView[];
  solAc1DistanceLy: number;
  lightDelaySolAc1Years: number;
  simTimeYears: number;
}

type SnapshotHandler = (snap: WorldSnapshot) => void;

export class CoreBridge {
  private worker: Worker;
  private onSnapshot: SnapshotHandler;

  constructor(onSnapshot: SnapshotHandler) {
    this.onSnapshot = onSnapshot;
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (ev: MessageEvent) => {
      const msg = ev.data;
      if (msg?.type === 'snapshot') {
        // starfield arrives as a transferred ArrayBuffer for zero-copy.
        const starfield = new Float32Array(msg.starfieldBuffer);
        this.onSnapshot({ ...msg.snapshot, starfield } as WorldSnapshot);
      }
    };
  }

  init(): void {
    this.worker.postMessage({
      type: 'init',
      seed: CONFIG.seedNumber,
      starfieldCount: CONFIG.starfieldCount,
      starfieldRadiusLy: CONFIG.starfieldRadiusLy,
    });
  }

  setSpeed(speed: 1 | 10 | 100): void {
    this.worker.postMessage({ type: 'setSpeed', speed });
  }

  dispose(): void {
    this.worker.terminate();
  }
}
