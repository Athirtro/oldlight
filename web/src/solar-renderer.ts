/**
 * Renderer for the isolated star-system view (Solar System prototype).
 * Black background, canvas 2D, floating origin at the star (Sol).
 */
import { Camera } from './camera';
import {
  SOLAR_SYSTEM_BODIES,
  bodyPositionAt,
  lightDelayYears,
  LightRay,
  findBody,
  radiusPxFromKm,
} from './solar-system';

export class SolarRenderer {
  private ctx: CanvasRenderingContext2D;
  private camera: Camera;
  private canvas: HTMLCanvasElement;
  private lightRay: LightRay;

  constructor(canvas: HTMLCanvasElement, camera: Camera) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context not available');
    this.ctx = ctx;
    this.camera = camera;
    this.canvas = canvas;
    this.lightRay = new LightRay();
  }

  resize(width: number, height: number, dpr: number): void {
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.camera.resize(width, height);
  }

  /** Start the light ray from Sol to the given body at the given sim time. */
  startLightRay(targetName: string, simYears: number): void {
    const target = findBody(targetName);
    if (target) this.lightRay.start(target, simYears);
  }

  render(simYears: number): void {
    const { ctx } = this;
    const w = (this.camera as any).width as number;
    const h = (this.camera as any).height as number;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();

    ctx.fillStyle = '#020205';
    ctx.fillRect(0, 0, w, h);

    // Draw elliptical orbits as faint polylines.
    for (const body of SOLAR_SYSTEM_BODIES) {
      if (body.au <= 0) continue;
      const maxR =
        (body.au * (1 + body.eccentricity)) *
        this.camera.baseScale *
        this.camera.state.zoom;
      if (maxR < 0.5 || maxR > w * 2) continue;

      ctx.strokeStyle = 'rgba(60, 80, 110, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      // Sample the ellipse: r = a*(1-e^2)/(1+e*cos(theta)).
      const steps = 96;
      let first = true;
      for (let s = 0; s <= steps; s++) {
        const theta = (s / steps) * Math.PI * 2;
        const r =
          (body.au * (1 - body.eccentricity ** 2)) /
          (1 + body.eccentricity * Math.cos(theta));
        const p = this.camera.worldToScreen(r * Math.cos(theta), r * Math.sin(theta));
        if (first) {
          ctx.moveTo(p.x, p.y);
          first = false;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
    }

    // Draw light ray from Sol to Neptuno (active when not completed).
    const neptuno = findBody('Neptuno');
    if (neptuno) {
      const rayPos = this.lightRay.getPosition(simYears);
      if (rayPos) {
        const p = this.camera.worldToScreen(rayPos.xAu, rayPos.yAu);
        // Glow trail.
        ctx.strokeStyle = 'rgba(255, 240, 180, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.camera.worldToScreen(0, 0).x, this.camera.worldToScreen(0, 0).y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        // Light front: tiny dot, independent of zoom so it stays small.
        ctx.fillStyle = '#fffde5';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Ray completed: restart it.
        this.lightRay.start(neptuno, simYears);
      }
    }

    // Draw bodies.
    for (const body of SOLAR_SYSTEM_BODIES) {
      const pos = bodyPositionAt(body, simYears);
      const p = this.camera.worldToScreen(pos.xAu, pos.yAu);

      // Orbit line from star to body (only for non-star bodies).
      if (body.au > 0) {
        const center = this.camera.worldToScreen(0, 0);
        ctx.strokeStyle = 'rgba(120, 150, 180, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(center.x, center.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      // Body glow (real size, scaled by zoom so it grows when zooming in).
      const rPx = radiusPxFromKm(body.radiusKm);
      const scaledRadius = rPx * this.camera.state.zoom;
      ctx.fillStyle = body.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.5, scaledRadius), 0, Math.PI * 2);
      ctx.fill();

      // Label offset uses the scaled radius so text stays outside the body.
      ctx.fillStyle = '#d7e1ea';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(body.name, p.x + scaledRadius + 4, p.y + 4);

      // Distance / light-delay annotation.
      if (body.au > 0) {
        const delay = lightDelayYears(body.au);
        ctx.fillStyle = '#8ea0b2';
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillText(
          `${body.au.toFixed(3)} UA · ${(delay * 365.25 * 24 * 60).toFixed(0)} min luz`,
          p.x + scaledRadius + 4,
          p.y + 16,
        );
      }
    }
  }
}