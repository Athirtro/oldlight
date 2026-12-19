import { Camera } from './camera';
import { CONFIG } from './config';
import type { WorldSnapshot } from './core-bridge';

export class Renderer {
  private ctx: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement, private camera: Camera) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context not available');
    this.ctx = ctx;
  }

  resize(width: number, height: number, dpr: number): void {
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.camera.resize(width, height);
  }

  render(world: WorldSnapshot): void {
    const { ctx } = this;
    const w = this.camera['width'] as number;
    const h = this.camera['height'] as number;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.restore();

    ctx.fillStyle = '#0b0f14';
    ctx.fillRect(0, 0, w, h);

    if (this.camera.state.mode === 'sector') {
      this.drawSector(world, w, h);
    } else {
      this.drawSystem(world, w, h);
    }
  }

  private drawSector(world: WorldSnapshot, w: number, h: number): void {
    const { ctx, camera } = this;

    // Galaxy points: positions relative to Galactic Center (origin).
    // Each star rotates by its fixed omega around (0,0).
    // Layout: [x0, y0, size, alpha, omega] per star.
    const sf = world.starfield;
    const t = world.simTimeYears;

    // Density wave parameters.
    const m = CONFIG.galaxyArms;
    const patternAngle = world.patternAngle ?? 0;
    const patternPitchRad = world.patternPitchRad ?? 0;
    const patternWidthLy = world.patternWidthLy ?? 1;
    const patternContrast = world.patternContrast ?? 0;
    const tanPitch = Math.tan(patternPitchRad);
    const rRef = 0;

    for (let i = 0; i < sf.length; i += 5) {
      const a = sf[i + 4] * t;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const x = sf[i] * c - sf[i + 1] * s;
      const y = sf[i] * s + sf[i + 1] * c;

      const p = camera.worldToScreen(x, y);
      if (p.x < -5 || p.y < -5 || p.x > w + 5 || p.y > h + 5) continue;

      let size = sf[i + 2];
      let alpha = sf[i + 3];

      // Density wave modulation: logarithmic spiral pattern rotating at patternSpeed.
      const r = Math.hypot(x, y);
      if (r > 0 && m > 0 && patternContrast > 0) {
        const thetaStar = Math.atan2(y, x);
        let minDelta = Math.PI;
        for (let k = 0; k < m; k++) {
          const armCenter = patternAngle + (2 * Math.PI * k) / m + (r - rRef) * tanPitch;
          let delta = thetaStar - armCenter;
          delta = ((delta + Math.PI) % (2 * Math.PI)) - Math.PI;
          const absDelta = Math.abs(delta);
          if (absDelta < minDelta) minDelta = absDelta;
        }
        const halfWidthAng = patternWidthLy / Math.max(0.1, r);
        if (minDelta < halfWidthAng * 3) {
          const falloff = Math.exp(-0.5 * (minDelta / halfWidthAng) ** 2);
          const boost = patternContrast * falloff;
          size = Math.min(3.5, size * (1 + boost * 0.8));
          alpha = Math.min(0.98, alpha * (1 + boost * 0.6));
        }
      }

      ctx.fillStyle = `rgba(210,225,255,${alpha.toFixed(3)})`;
      ctx.fillRect(p.x, p.y, Math.max(1, size), Math.max(1, size));
    }

    // Galactic Center marker (Sagittarius A* at origin).
    const gc = camera.worldToScreen(0, 0);
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.arc(gc.x, gc.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.5)';
    ctx.beginPath();
    ctx.arc(gc.x, gc.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd700';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText('Sgr A*', gc.x + 12, gc.y - 10);

    // Known systems (Sol/AC-1 rotate rigidly around Galactic Center with same omega).
    for (const sys of world.systems) {
      const p = camera.worldToScreen(sys.xLy, sys.yLy);
      ctx.fillStyle = sys.id === 0 ? '#ffe7a3' : '#a9d8ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, sys.id === 0 ? 6 : 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(140, 190, 255, 0.45)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#d7e1ea';
      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(sys.name, p.x + 13, p.y - 10);

      ctx.fillStyle = '#8ea0b2';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(`(${sys.xLy.toFixed(1)}, ${sys.yLy.toFixed(1)}) ly`, p.x + 13, p.y + 4);
    }

    // Distance line Sol -> AC-1
    const sol = world.systems.find((s) => s.id === 0);
    const ac1 = world.systems.find((s) => s.id === 1);
    if (sol && ac1) {
      const a = camera.worldToScreen(sol.xLy, sol.yLy);
      const b = camera.worldToScreen(ac1.xLy, ac1.yLy);
      ctx.strokeStyle = 'rgba(143, 211, 255, 0.4)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);

      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      ctx.fillStyle = '#8fd3ff';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(`${world.solAc1DistanceLy.toFixed(2)} ly`, midX + 6, midY - 6);
    }
  }

  private drawSystem(world: WorldSnapshot, _w: number, _h: number): void {
    const { ctx, camera } = this;
    const system = world.systems.find((s) => s.id === camera.state.systemId) ?? world.systems[0];
    const bodies = system.id === 1 ? world.ac1Bodies : world.solBodies;

    for (const b of bodies) {
      if (b.orbitAu <= 0) continue;
      const center = camera.worldToScreen(0, 0); // floating origin at star
      const r = b.orbitAu * camera.baseScale * camera.state.zoom;
      ctx.strokeStyle = 'rgba(120, 150, 180, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const b of bodies) {
      const p = camera.worldToScreen(b.xAu, b.yAu);
      const color = b.kind === 'star' ? '#ffd98a' : b.kind === 'rocky' ? '#9fc6ff' : '#f6b26b';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, b.radiusPx), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d7e1ea';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(b.name, p.x + 8, p.y - 6);
      if (b.orbitAu > 0) {
        ctx.fillStyle = '#8ea0b2';
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillText(`${b.orbitAu.toFixed(3)} UA`, p.x + 8, p.y + 7);
      }
    }

    ctx.fillStyle = '#8ea0b2';
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText(`Sistema local: ${system.name} (origen flotante en la estrella)`, 14, (camera as any).height - 36);
  }
}
