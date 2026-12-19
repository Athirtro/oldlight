/**
 * Star-system prototype entry point.
 * Isolated view of the Solar System with black background, floating origin at Sol,
 * and the same logarithmic time slider used by the sector prototype.
 */
import { CONFIG } from './config';
import { Camera } from './camera';
import { SolarRenderer } from './solar-renderer';
import { SOLAR_SYSTEM_BODIES, bodyPositionAt, radiusPxFromKm, type SolarBody } from './solar-system';


const canvas = document.getElementById('system') as HTMLCanvasElement;
const systemTitleEl = document.getElementById('system-title')!;
const viewLabel = document.getElementById('view-label')!;
const simTimeEl = document.getElementById('sim-time')!;
const timeSpeedEl = document.getElementById('time-speed')!;
const galacticTimeEl = document.getElementById('galactic-time')!;
const timeLabel = document.getElementById('time-label')!;
const timeSlider = document.getElementById('time-slider') as HTMLInputElement;
const fpsEl = document.getElementById('fps')!;
const zoomLabel = document.getElementById('zoom-label')!;

const camera = new Camera();
camera.state.mode = 'system';
camera.state.centerX = 0;
camera.state.centerY = 0;
camera.state.zoom = 1;
camera.state.systemId = 0;

const renderer = new SolarRenderer(canvas, camera);

// Start the light ray from Sol to Neptuno at simulation start.
renderer.startLightRay('Neptuno', 0);

let simYears = 0;
let speed: number = CONFIG.defaultSpeed;
let last = performance.now();
let accumulator = 0;

// Smooth auto-zoom target (null when not auto-zooming to a body).
let autoZoomTarget: { zoom: number; centerX: number; centerY: number } | null = null;
const zoomSmoothing = 0.18;

/** Convert slider value [-1, 1] to time multiplier. */
function sliderToMultiplier(v: number): number {
  const dead = CONFIG.simTimeScaleDeadZone;
  if (v >= -dead && v <= dead) return 0;
  if (v > 0) {
    const t = (v - dead) / (1 - dead);
    return Math.exp(Math.log(CONFIG.simTimeScaleMax) * t);
  } else {
    const t = (-v - dead) / (1 - dead);
    return Math.exp(Math.log(CONFIG.simTimeScaleMin) * t);
  }
}

/** Convert multiplier to slider value [-1, 1]. */
function multiplierToSlider(m: number): number {
  const dead = CONFIG.simTimeScaleDeadZone;
  if (m === 0) return 0;
  if (m >= 1) {
    const t = Math.log(m) / Math.log(CONFIG.simTimeScaleMax);
    return dead + t * (1 - dead);
  } else {
    const t = Math.log(m) / Math.log(CONFIG.simTimeScaleMin);
    return -(dead + t * (1 - dead));
  }
}

function updateTimeLabel(mult: number): void {
  if (mult === 0) {
    timeLabel.textContent = 'Velocidad: ⏸ Pausado';
  } else if (mult === 1) {
    timeLabel.textContent = 'Velocidad: 1× (tiempo real)';
  } else if (mult > 1) {
    timeLabel.textContent = `Velocidad: ${mult.toFixed(mult < 10 ? 1 : 0)}×`;
  } else {
    timeLabel.textContent = `Velocidad: ${mult.toFixed(2)}× (ralentizado)`;
  }
}

/** Format time speed as "<value> <unit>/s" for the HUD. */
function formatTimeSpeed(speed: number): string {
  const secsPerMinute = 60;
  const secsPerHour = 3600;
  const secsPerDay = 86400;
  const secsPerWeek = 604800;
  const secsPerMonth = 2592000; // 30 days
  const secsPerYear = 31557600; // 365.25 days

  if (speed === 0) return '0 s/s (pausado)';
  if (speed < secsPerMinute) {
    // Seconds per second.
    return `${speed.toFixed(speed < 1 ? 2 : 0)} s/s`;
  } else if (speed < secsPerHour) {
    return `${(speed / secsPerMinute).toFixed(2)} min/s`;
  } else if (speed < secsPerDay) {
    return `${(speed / secsPerHour).toFixed(2)} h/s`;
  } else if (speed < secsPerWeek) {
    return `${(speed / secsPerDay).toFixed(2)} día/s`;
  } else if (speed < secsPerMonth) {
    return `${(speed / secsPerWeek).toFixed(2)} semana/s`;
  } else if (speed < secsPerYear) {
    return `${(speed / secsPerMonth).toFixed(2)} mes/s`;
  } else {
    return `${(speed / secsPerYear).toFixed(2)} año/s`;
  }
}

timeSlider.value = String(multiplierToSlider(CONFIG.defaultSpeed));
updateTimeLabel(CONFIG.defaultSpeed);
systemTitleEl.textContent = 'Sistema Solar';

timeSlider.addEventListener('input', () => {
  const v = Number(timeSlider.value);
  speed = sliderToMultiplier(v);
  updateTimeLabel(speed);
});

// Resize.
function resize() {
  const dpr = window.devicePixelRatio || 1;
  renderer.resize(window.innerWidth, window.innerHeight, dpr);
}
window.addEventListener('resize', resize);
resize();

// Camera drag.
let dragging = false;
let lastX = 0;
let lastY = 0;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  dragging = true;
  lastX = e.offsetX;
  lastY = e.offsetY;
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.offsetX - lastX;
  const dy = e.offsetY - lastY;
  lastX = e.offsetX;
  lastY = e.offsetY;
  const s = camera.baseScale * camera.state.zoom;
  camera.state.centerX -= dx / s;
  camera.state.centerY -= dy / s;
});
canvas.addEventListener('pointerup', () => (dragging = false));
canvas.addEventListener('pointerleave', () => (dragging = false));

// Zoom: normal or auto-zoom to the body under the cursor.
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? CONFIG.zoomWheelFactor : 1 / CONFIG.zoomWheelFactor;
  const before = camera.screenToWorld(e.offsetX, e.offsetY);

  // Detect if the cursor is over a body.
  const targetBody = findBodyUnderCursor(e.offsetX, e.offsetY, simYears);

  if (e.deltaY < 0 && targetBody) {
    // Zooming in on a body: set smooth auto-zoom target (fit to 80% of screen).
    const rPx = radiusPxFromKm(targetBody.radiusKm);
    const screenMin = Math.min(window.innerWidth, window.innerHeight);
    const targetZoom = (0.8 * screenMin) / (2 * rPx);
    const bodyPos = bodyPositionAt(targetBody, simYears);
    autoZoomTarget = {
      zoom: Math.min(Math.max(targetZoom, camera.minZoom), camera.maxZoom),
      centerX: bodyPos.xAu,
      centerY: bodyPos.yAu,
    };
  } else {
    camera.state.zoom = Math.min(
      Math.max(camera.state.zoom * factor, camera.minZoom),
      camera.maxZoom
    );
    const after = camera.screenToWorld(e.offsetX, e.offsetY);
    camera.state.centerX += before.x - after.x;
    camera.state.centerY += before.y - after.y;
  }
}, { passive: false });

/** Find the body under the cursor, if any. */
function findBodyUnderCursor(
  screenX: number,
  screenY: number,
  simYears: number
): SolarBody | null {
  const cursorWorld = camera.screenToWorld(screenX, screenY);
  let best: { body: SolarBody; dist: number } | null = null;

  for (const body of SOLAR_SYSTEM_BODIES) {
    const pos = bodyPositionAt(body, simYears);
    const dx = pos.xAu - cursorWorld.x;
    const dy = pos.yAu - cursorWorld.y;
    const dist = Math.hypot(dx, dy);
    // Hit radius in AU (constant, independent of zoom).
    const rPx = radiusPxFromKm(body.radiusKm);
    const radiusAu = rPx / camera.baseScale;
    if (dist <= radiusAu * 2) {
      // Prefer smaller bodies (more precise hit).
      if (!best || dist < best.dist) {
        best = { body, dist };
      }
    }
  }
  return best ? best.body : null;
}

// Render loop.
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

  // Fixed-step simulation time.
  // yearsPerSecondAt1x = 1 / 31557600  (1 Earth year = 31,557,600 seconds).
  // At speed = 1: 1 real second = 1 simulated second (1:1).
  const dtSec = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (speed > 0) {
    accumulator += dtSec;
    const fixedStep = 1 / 60;
    while (accumulator >= fixedStep) {
      simYears += fixedStep * CONFIG.yearsPerSecondAt1x * speed;
      accumulator -= fixedStep;
    }
  }

  // Smoothly interpolate zoom and camera center toward auto-zoom target.
  if (autoZoomTarget) {
    camera.state.zoom +=
      (autoZoomTarget.zoom - camera.state.zoom) * zoomSmoothing;
    camera.state.centerX +=
      (autoZoomTarget.centerX - camera.state.centerX) * zoomSmoothing;
    camera.state.centerY +=
      (autoZoomTarget.centerY - camera.state.centerY) * zoomSmoothing;

    // Clear target when we've essentially arrived.
    if (
      Math.abs(autoZoomTarget.zoom - camera.state.zoom) < 0.001 &&
      Math.abs(autoZoomTarget.centerX - camera.state.centerX) < 0.001 &&
      Math.abs(autoZoomTarget.centerY - camera.state.centerY) < 0.001
    ) {
      autoZoomTarget = null;
    }
  }

  renderer.render(simYears);

  // HUD.
  viewLabel.textContent = 'Sistema Solar (UA)';
  simTimeEl.textContent = `${simYears.toFixed(4)} años`;
  timeSpeedEl.textContent = formatTimeSpeed(speed);
  const yearsGalactic = simYears / CONFIG.galacticYearLengthYears;
  galacticTimeEl.textContent = `${yearsGalactic.toFixed(9)} Años Galácticos`;
  const scale = camera.baseScale * camera.state.zoom;
  zoomLabel.textContent = `${camera.state.zoom.toFixed(2)}x (${scale.toFixed(2)} px/UA)`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);