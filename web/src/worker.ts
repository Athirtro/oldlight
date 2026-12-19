/**
 * Simulation worker.
 * Hosts the deterministic "core" for the prototype and emits snapshots.
 *
 * NOTE: This is a TS mirror of the Rust core's data model for the map prototype.
 * The Rust core (core/) is the authoritative implementation and is built/tested
 * by CI. When wasm-pack/toolchain is available in the dev environment, this
 * worker should be switched to load the real WASM module (see docs/DECISIONS.md).
 */

interface InitMsg {
  type: 'init';
  seed: number;
  starfieldCount: number;
  starfieldRadiusLy: number;
}
interface SpeedMsg { type: 'setSpeed'; speed: 1 | 10 | 100 }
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

// --- deterministic PRNG (xorshift64*) matching core/src/system.rs ---
function makeRng(seed: bigint) {
  let state = seed === 0n ? 0x9E3779B97F4A7C15n : seed;
  const mask = (1n << 64n) - 1n;
  const mul = 0x2545F4914F6CDD1Dn;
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
      const v = this.nextU64() >> 11n; // top 53 bits
      return Number(v) / 2 ** 53;
    },
    range(min: number, max: number): number {
      return min + (max - min) * this.nextF64();
    },
  };
}

function generateStarfield(seed: number, count: number, radiusLy: number): Float32Array<ArrayBuffer> {
  const rng = makeRng(BigInt(seed) ^ 0x535441525f464c44n); // "STAR_FLD"
  const out: Float32Array<ArrayBuffer> = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) {
    const u = rng.nextF64();
    const r = radiusLy * Math.sqrt(u);
    const theta = rng.range(0, Math.PI * 2);
    const x = r * Math.cos(theta);
    const y = r * Math.sin(theta);
    const size = rng.range(0.4, 1.8);
    const alpha = rng.range(0.25, 0.95);
    const hint = Number(rng.nextU64() & 0xffff_ffffn);
    const o = i * 5;
    out[o] = x;
    out[o + 1] = y;
    out[o + 2] = size;
    out[o + 3] = alpha;
    out[o + 4] = hint;
  }
  return out;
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

const systems = [
  { id: 0, name: 'Sol', xLy: 0.0, yLy: 0.0 },
  { id: 1, name: 'Alpha Centauri (AC-1)', xLy: 4.37, yLy: 0.0 },
];

const SOL_AC1_DISTANCE_LY = 4.37;
const LIGHT_DELAY_YEARS = SOL_AC1_DISTANCE_LY; // c = 1 ly/year

let speed: 1 | 10 | 100 = 1;
let simTimeYears = 0;
let last = performance.now();
let starfield: Float32Array<ArrayBuffer> = new Float32Array(0);
let ready = false;

function emitSnapshot() {
  // Copy starfield buffer for transfer to main thread (zero-copy handoff).
  const src: any = starfield;
  const sfBuffer = new ArrayBuffer(src.byteLength);
  new Uint8Array(sfBuffer).set(new Uint8Array(src.buffer, src.byteOffset, src.byteLength));
  const snapshot = {
    systems,
    solBodies: solBodies(),
    ac1Bodies: ac1Bodies(),
    solAc1DistanceLy: SOL_AC1_DISTANCE_LY,
    lightDelaySolAc1Years: LIGHT_DELAY_YEARS,
    simTimeYears,
  };
  (self as unknown as Worker).postMessage({ type: 'snapshot', snapshot, starfieldBuffer: sfBuffer });
}

function tick() {
  const now = performance.now();
  const dtSec = (now - last) / 1000;
  last = now;
  if (ready) {
    // Prototype sim time: advance in years at an exaggerated but controllable rate.
    // 1 real second = 0.001 years at 1x (tunable); speed multiplies it.
    simTimeYears += dtSec * 0.001 * speed;
    emitSnapshot();
  }
  setTimeout(tick, 100); // 10 Hz snapshot rate; rendering is independent at 60 FPS
}

self.onmessage = (ev: MessageEvent<InMsg>) => {
  const msg = ev.data;
  if (msg.type === 'init') {
    starfield = generateStarfield(msg.seed, msg.starfieldCount, msg.starfieldRadiusLy);
    ready = true;
    simTimeYears = 0;
    last = performance.now();
    emitSnapshot();
  } else if (msg.type === 'setSpeed') {
    speed = msg.speed;
  }
};

tick();
