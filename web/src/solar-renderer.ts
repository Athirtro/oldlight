/**
 * Renderer for the isolated star-system view (Solar System prototype).
 * Black background, canvas 2D, floating origin at the star (Sol).
 */
import { Camera } from './camera';
import { SOLAR_SYSTEM_BODIES, bodyPositionAt, lightDelayYears } from './solar-system';

export class SolarRenderer {
  private ctx: CanvasRenderingContext2D;
  private camera: Camera;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, camera: Camera) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context not available');
    this.ctx = ctx;
    this.camera = camera;
    this.canvas = canvas;
  }

  resize(width: number, height: number, dpr: number): void {
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.camera.resize(width, height);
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

    // Draw orbits as faint circles.
    for (const body of SOLAR_SYSTEM_BODIES) {
      if (body.au <= 0) continue;
      const center = this.camera.worldToScreen(0, 0);
      const r = body.au * this.camera.baseScale * this.camera.state.zoom;
      if (r < 0.5 || r > w * 2) continue;
      ctx.strokeStyle = 'rgba(60, 80, 110, 0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw bodies.
    for (const body of SOLAR_SYSTEM_BODIES) {
      const pos = bodyPositionAt(body, simYears);
      const p = this.camera.worldToScreen(pos.xAu, pos.yAu);

      // Orbit line from star to body (only for non-star bodies).
      if (body.au > 0) {
        const center = this.camera.worldToScreen(0, 0);
        ctx.strokeStyle = 'rgba(120, 150, 180, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(center.x, center.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      // Body glow.
      ctx.fillStyle = body.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.5, body.radiusPx), 0, Math.PI * 2);
      ctx.fill();

      // Label.
      ctx.fillStyle = '#d7e1ea';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(body.name, p.x + body.radiusPx + 4, p.y + 4);

      // Distance / light-delay annotation.
      if (body.au > 0) {
        const delay = lightDelayYears(body.au);
        ctx.fillStyle = '#8ea0b2';
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillText(
          `${body.au.toFixed(3)} UA · ${(delay * 365.25 * 24 * 60).toFixed(0)} min luz`,
          p.x + body.radiusPx + 4,
          p.y + 16,
        );
      }
    }

    // HUD: star name at centre.
    const center = this.camera.worldToScreen(0, 0);
    ctx.fillStyle = '#ffd700';
    ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText('Sol (Centro del sistema)', center.x + 16, center.y - 16);
  }
}