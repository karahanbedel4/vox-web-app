import React, { useEffect, useRef } from 'react';

export type AmbientEffectType = 'off' | 'motes' | 'stars' | 'rain' | 'bubbles' | 'snow';

interface ZenAmbientCanvasProps {
  effect: AmbientEffectType;
  accentHex?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  speed: number;
  length?: number;
}

function hexToRgb(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '16, 185, 129';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '16, 185, 129';
  return `${r}, ${g}, ${b}`;
}

export const ZenAmbientCanvas: React.FC<ZenAmbientCanvasProps> = ({
  effect,
  accentHex = '#10b981',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (effect === 'off') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    const accentRgb = hexToRgb(accentHex);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const count =
      effect === 'rain'
        ? 85
        : effect === 'stars'
        ? 95
        : effect === 'snow'
        ? 58
        : effect === 'bubbles'
        ? 26
        : 48; // motes

    const particles: Particle[] = Array.from({ length: count }, () => {
      if (effect === 'rain') {
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: -1.1 - Math.random() * 0.6,
          vy: 7.5 + Math.random() * 5.5,
          size: 0.7 + Math.random() * 0.6,
          length: 14 + Math.random() * 18,
          alpha: 0.14 + Math.random() * 0.22,
          phase: Math.random() * Math.PI * 2,
          speed: 0,
        };
      }
      if (effect === 'stars') {
        return {
          x: Math.random() * width,
          y: Math.random() * height * 0.85,
          vx: 0,
          vy: 0,
          size: 0.8 + Math.random() * 1.6,
          alpha: 0.2 + Math.random() * 0.55,
          phase: Math.random() * Math.PI * 2,
          speed: 0.008 + Math.random() * 0.016,
        };
      }
      if (effect === 'bubbles') {
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.22 - Math.random() * 0.35,
          size: 6 + Math.random() * 18,
          alpha: 0.04 + Math.random() * 0.09,
          phase: Math.random() * Math.PI * 2,
          speed: 0.01 + Math.random() * 0.01,
        };
      }
      if (effect === 'snow') {
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.35,
          vy: 0.45 + Math.random() * 0.75,
          size: 1.2 + Math.random() * 2.4,
          alpha: 0.22 + Math.random() * 0.4,
          phase: Math.random() * Math.PI * 2,
          speed: 0.012 + Math.random() * 0.015,
        };
      }
      // motes
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -0.12 - Math.random() * 0.22,
        size: 1.1 + Math.random() * 2.1,
        alpha: 0.16 + Math.random() * 0.36,
        phase: Math.random() * Math.PI * 2,
        speed: 0.014 + Math.random() * 0.018,
      };
    });

    const render = () => {
      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);

        for (const p of particles) {
          p.phase += p.speed;

          if (effect === 'rain') {
            p.x += p.vx;
            p.y += p.vy;
            if (p.y > height + 24) {
              p.y = -24;
              p.x = Math.random() * (width + 120);
            }
            if (p.x < -30) {
              p.x = width + 20;
            }
            ctx.beginPath();
            ctx.strokeStyle = `rgba(210, 232, 245, ${p.alpha})`;
            ctx.lineWidth = p.size;
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + p.vx * 1.8, p.y + (p.length || 16));
            ctx.stroke();
          } else if (effect === 'stars') {
            const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.phase));
            ctx.beginPath();
            ctx.fillStyle = `rgba(255, 255, 255, ${(p.alpha * twinkle).toFixed(3)})`;
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          } else if (effect === 'bubbles') {
            p.x += p.vx + Math.sin(p.phase) * 0.18;
            p.y += p.vy;
            if (p.y < -p.size * 2) {
              p.y = height + p.size * 2;
              p.x = Math.random() * width;
            }
            ctx.beginPath();
            ctx.fillStyle = `rgba(${accentRgb}, ${p.alpha})`;
            ctx.strokeStyle = `rgba(255, 255, 255, ${(p.alpha * 1.4).toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (effect === 'snow') {
            p.x += p.vx + Math.sin(p.phase) * 0.3;
            p.y += p.vy;
            if (p.y > height + 10) {
              p.y = -10;
              p.x = Math.random() * width;
            }
            if (p.x < -10) p.x = width + 10;
            if (p.x > width + 10) p.x = -10;
            ctx.beginPath();
            ctx.fillStyle = `rgba(241, 245, 249, ${p.alpha})`;
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // motes
            p.x += p.vx + Math.cos(p.phase) * 0.14;
            p.y += p.vy;
            if (p.y < -12) {
              p.y = height + 12;
              p.x = Math.random() * width;
            }
            if (p.x < -12) p.x = width + 12;
            if (p.x > width + 12) p.x = -12;
            const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase));
            ctx.beginPath();
            ctx.fillStyle = `rgba(${accentRgb}, ${(p.alpha * pulse).toFixed(3)})`;
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [effect, accentHex]);

  if (effect === 'off') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none z-[2]"
    />
  );
};
