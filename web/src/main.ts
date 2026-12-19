import { CONFIG, type SimSpeed } from './config';
import { Camera } from './camera';
import { CoreBridge, type WorldSnapshot } from './core-bridge';
import { Renderer } from './renderer';

const canvas = document.getElementById('map') as HTMLCanvasElement;
const viewLabel = document.getElementById('view-label')!;
const lightDelayEl = document.getElementById('light-delay')!;
const distanceEl = document.getElementById('distance')!;
const zoomLabel = document.getElementById('zoom-label')!;
const fpsEl = document.getElementById('fps')!;
const simTimeEl = document.getElementById('sim-time')!;

const camera = new Camera();
const renderer = new Renderer(canvas, camera);
camera.attach(canvas);

let latest: WorldSnapshot | null = null;
let speed: SimSpeed = CONFIG.defaultSpeed;

const bridge = new CoreBridge((snap) => {
  latest = snap;
  // Update static-ish HUD fields when snapshot arrives.
  lightDelayEl.textContent = `${snap.lightDelaySolAc1Years.toFixed(2)} años`;
  distanceEl.textContent = `${snap.solAc1DistanceLy.toFixed(2)} ly`;
  simTimeEl.textContent = `${snap.simTimeYears.toFixed(4)} años`;
});

bridge.init();
bridge.setSpeed(speed);

// Speed controls
const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-speed]'));
for (const btn of buttons) {
  btn.addEventListener('click', () => {
    const v = Number(btn.dataset.speed) as SimSpeed;
    speed = v;
    bridge.setSpeed(speed);
    for (const b of buttons) b.classList.toggle('active', b === btn);
  });
}

// Double-click to focus a system (sector view) or go back to sector (system view)
canvas.addEventListener('dblclick', (e) => {
  if (!latest) return;
  if (camera.state.mode === 'system') {
    // Return to sector view centered between systems
    camera.focusSector(2.185, 0);
    return;
  }
  const world = camera.screenToWorld(e.offsetX, e.offsetY);
  let best: { id: number; dist: number; x: number; y: number } | null = null;
  for (const s of latest.systems) {
    const d = Math.hypot(s.xLy - world.x, s.yLy - world.y);
    if (!best || d < best.dist) best = { id: s.id, dist: d, x: s.xLy, y: s.yLy };
  }
  if (best && best.dist < 0.5 / Math.max(0.2, camera.state.zoom)) {
    camera.focusSystem(best.id);
  } else {
    // Generic double-click centers the clicked point.
    camera.focusSector(world.x, world.y);
  }
});

function resize() {
  const dpr = window.devicePixelRatio || 1;
  renderer.resize(window.innerWidth, window.innerHeight, dpr);
}
window.addEventListener('resize', resize);
resize();

// Render loop (60 FPS, independent of sim worker)
let frames = 0;
let lastFpsT = performance.now();
function frame() {
  frames++;
  const now = performance.now();
  if (now - lastFpsT >= 1000) {
    fpsEl.textContent = String(frames);
    frames = 0;
    lastFpsT = now;
  }

  if (latest) {
    renderer.render(latest);
  } else {
    // Loading frame
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0b0f14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  viewLabel.textContent = camera.state.mode === 'sector'
    ? 'Sector galáctico (años luz)'
    : `Sistema local: ${camera.state.systemId === 1 ? 'Alpha Centauri (AC-1)' : 'Sol'} (UA)`;
  const scale = camera.baseScale * camera.state.zoom;
  zoomLabel.textContent = camera.state.mode === 'sector'
    ? `${camera.state.zoom.toFixed(2)}x (${scale.toFixed(1)} px/ly)`
    : `${camera.state.zoom.toFixed(2)}x (${scale.toFixed(1)} px/UA)`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
