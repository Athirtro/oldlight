import { CONFIG } from './config';

export type ViewMode = 'sector' | 'system';

export interface CameraState {
  mode: ViewMode;
  // World focus (floating origin target). In sector mode: light-years. In system mode: AU.
  centerX: number;
  centerY: number;
  zoom: number; // multiplicative; applied on top of base scale
  // For system view
  systemId: number;
}

/**
 * Camera handles pan/zoom and Floating Origin.
 * It never mutates simulation state; it only transforms world -> screen.
 */
export class Camera {
  state: CameraState;
  private width = 1;
  private height = 1;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  constructor() {
    this.state = {
      mode: 'sector',
      centerX: 2.185, // midpoint between Sol(0) and AC-1(4.37) for initial framing
      centerY: 0,
      zoom: 1,
      systemId: 0,
    };
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  get baseScale(): number {
    return this.state.mode === 'sector' ? CONFIG.sectorPixelsPerLy : CONFIG.auPixels;
  }

  get minZoom(): number {
    return this.state.mode === 'sector' ? CONFIG.sectorMinZoom : CONFIG.localMinZoom;
  }

  get maxZoom(): number {
    return this.state.mode === 'sector' ? CONFIG.sectorMaxZoom : CONFIG.localMaxZoom;
  }

  /** World units per screen pixel (inverse of scale). */
  get worldPerPixel(): number {
    return 1 / (this.baseScale * this.state.zoom);
  }

  worldToScreen(x: number, y: number): { x: number; y: number } {
    const s = this.baseScale * this.state.zoom;
    // Floating origin: subtract camera center before scaling.
    return {
      x: (x - this.state.centerX) * s + this.width / 2,
      y: (y - this.state.centerY) * s + this.height / 2,
    };
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const s = this.baseScale * this.state.zoom;
    return {
      x: (sx - this.width / 2) / s + this.state.centerX,
      y: (sy - this.height / 2) / s + this.state.centerY,
    };
  }

  zoomAt(screenX: number, screenY: number, factor: number): void {
    const before = this.screenToWorld(screenX, screenY);
    const next = clamp(this.state.zoom * factor, this.minZoom, this.maxZoom);
    this.state.zoom = next;
    const after = this.screenToWorld(screenX, screenY);
    // Keep the world point under the cursor fixed.
    this.state.centerX += before.x - after.x;
    this.state.centerY += before.y - after.y;
  }

  beginDrag(screenX: number, screenY: number): void {
    this.dragging = true;
    this.lastX = screenX;
    this.lastY = screenY;
  }

  dragTo(screenX: number, screenY: number): void {
    if (!this.dragging) return;
    const dx = screenX - this.lastX;
    const dy = screenY - this.lastY;
    this.lastX = screenX;
    this.lastY = screenY;
    // Move the world focus opposite to drag.
    this.state.centerX -= dx * this.worldPerPixel * CONFIG.panDragFactor;
    this.state.centerY -= dy * this.worldPerPixel * CONFIG.panDragFactor;
  }

  endDrag(): void {
    this.dragging = false;
  }

  focusSector(xLy: number, yLy: number): void {
    this.state.mode = 'sector';
    this.state.centerX = xLy;
    this.state.centerY = yLy;
    this.state.systemId = -1;
    this.state.zoom = clamp(this.state.zoom, this.minZoom, this.maxZoom);
  }

  focusSystem(systemId: number): void {
    this.state.mode = 'system';
    this.state.systemId = systemId;
    this.state.centerX = 0;
    this.state.centerY = 0;
    this.state.zoom = 1;
  }

  attach(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? CONFIG.zoomWheelFactor : 1 / CONFIG.zoomWheelFactor;
      this.zoomAt(e.offsetX, e.offsetY, factor);
    }, { passive: false });

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.beginDrag(e.offsetX, e.offsetY);
    });
    canvas.addEventListener('pointermove', (e) => this.dragTo(e.offsetX, e.offsetY));
    canvas.addEventListener('pointerup', () => this.endDrag());
    canvas.addEventListener('pointerleave', () => this.endDrag());
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
