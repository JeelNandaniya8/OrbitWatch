import { useEffect, useRef } from 'react';
import { ELEVATION_MASK, formatTime, PASS, positionAt, REPLAY_END, REPLAY_START } from './mission';

const samples = Array.from({ length: 133 }, (_, index) => ({
  time: REPLAY_START + index * 5,
  elevation: positionAt(REPLAY_START + index * 5).elevation,
}));

export default function ElevationChart({ time, deadline }: { time: number; deadline: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const currentTime = useRef(time);
  const paintCursor = useRef<(() => void) | null>(null);
  currentTime.current = time;

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const plot = document.createElement('canvas');
    const draw = () => {
      const width = element.clientWidth, height = element.clientHeight;
      if (width <= 0 || height <= 0) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(width * scale), pixelHeight = Math.round(height * scale);
      if (element.width !== pixelWidth) element.width = pixelWidth;
      if (element.height !== pixelHeight) element.height = pixelHeight;
      plot.width = pixelWidth;
      plot.height = pixelHeight;
      const theme = getComputedStyle(element);
      const color = (role: string, fallback: string) => theme.getPropertyValue('--color-' + role).trim() || fallback;
      const ctx = plot.getContext('2d');
      const visible = element.getContext('2d');
      if (!ctx || !visible) return;
      ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      const left = 34, right = width - 15, top = 10, bottom = height - 25;
      const x = (value: number) => left + (value - REPLAY_START) / (REPLAY_END - REPLAY_START) * (right - left);
      const y = (value: number) => bottom - value / 25 * (bottom - top);
      ctx.fillStyle = 'rgba(84,193,216,0.06)';
      ctx.fillRect(x(PASS.rise), top, x(PASS.set) - x(PASS.rise), bottom - top);
      ctx.font = '11px "IBM Plex Mono", monospace';
      for (const value of [0, 10, 20]) {
        ctx.strokeStyle = color('line', '#304156');
        ctx.setLineDash(value === ELEVATION_MASK ? [3, 4] : []);
        ctx.beginPath(); ctx.moveTo(left, y(value)); ctx.lineTo(right, y(value)); ctx.stroke();
        ctx.fillStyle = color('muted', '#b2c0cf'); ctx.fillText(value + '°', 0, y(value) + 4);
      }
      ctx.setLineDash([]);
      ctx.beginPath();
      samples.forEach((sample, index) => {
        if (index === 0) ctx.moveTo(x(sample.time), y(sample.elevation));
        else ctx.lineTo(x(sample.time), y(sample.elevation));
      });
      ctx.strokeStyle = color('accent', '#a1d9ea'); ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.setLineDash([3, 4]);
      ctx.moveTo(x(deadline), top); ctx.lineTo(x(deadline), bottom);
      ctx.strokeStyle = color('amber', '#f1c58a'); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = color('amber', '#f1c58a');
      const label = 'BRIEFING ' + formatTime(deadline, false);
      ctx.fillText(label, Math.min(x(deadline) + 6, right - ctx.measureText(label).width), top + 10);
      ctx.fillStyle = color('muted', '#b2c0cf'); ctx.textAlign = 'center';
      for (const second of [REPLAY_START, REPLAY_START + 180, REPLAY_START + 360, REPLAY_START + 540]) {
        ctx.fillText(formatTime(second, false), x(second), height - 5);
      }
      paintCursor.current = () => {
        visible.setTransform(1, 0, 0, 1, 0, 0);
        visible.clearRect(0, 0, pixelWidth, pixelHeight);
        visible.drawImage(plot, 0, 0);
        visible.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
        const current = currentTime.current;
        visible.beginPath(); visible.moveTo(x(current), top); visible.lineTo(x(current), bottom);
        visible.strokeStyle = color('text', '#edf1f5'); visible.lineWidth = 1; visible.stroke();
        visible.beginPath(); visible.arc(x(current), y(positionAt(current).elevation), 4, 0, Math.PI * 2);
        visible.fillStyle = color('accent-hover', '#c4ebf5'); visible.fill();
      };
      paintCursor.current();
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    const themeObserver=new MutationObserver(draw);themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    return () => { observer.disconnect(); themeObserver.disconnect(); paintCursor.current = null; };
  }, [deadline]);

  useEffect(() => { paintCursor.current?.(); }, [time]);

  return <canvas ref={canvas} className="elevation-chart" role="img"
    aria-label={'Calculated elevation over time. The satellite crosses 10 degrees at ' + formatTime(PASS.rise)
      + ' UTC and sets below the mask at ' + formatTime(PASS.set) + ' UTC. Peak elevation is ' + PASS.peakElevation.toFixed(1) + ' degrees.'} />;
}
