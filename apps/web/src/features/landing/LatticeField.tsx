import { useEffect, useRef } from "react";

/**
 * The hero's backdrop: a lattice receding to the horizon. ML-DSA and ML-KEM are
 * lattice schemes, so the plane is a skewed lattice (two non-orthogonal basis
 * vectors) drifting toward the viewer. Now and then a "signature" lands: a seal-
 * coloured wave spreads across the points. The cursor lights the lattice it
 * passes over.
 *
 * Canvas 2D, one draw per frame. Stops when off screen or in a hidden tab, and
 * draws one still frame for reduced motion.
 */

const INK = [239, 235, 227] as const;
const SEAL = [232, 128, 95] as const;

interface Wave {
  x: number;
  z: number;
  born: number;
}

export function LatticeField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const g: CanvasRenderingContext2D = ctx;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let visible = true;
    let running = false;
    let last = performance.now();
    let drift = 0;
    let nextWave = performance.now() + 900;
    const waves: Wave[] = [];
    const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, px: 0, tpx: 0 };

    // Lattice basis (world units) and the camera.
    const S = 0.56;
    const B1 = { x: 1 * S, z: 0 };
    const B2 = { x: 0.46 * S, z: 0.88 * S };
    const CAM_H = 1.1;
    const NEAR = 0.5;
    const FAR = 24;
    const BUCKETS = 24;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!running) draw(performance.now());
    };

    const project = (x: number, z: number) => {
      const f = Math.min(w, 1400) * 0.62;
      const horizon = h * 0.36;
      return { sx: w * 0.5 + (x * f) / z, sy: horizon + (CAM_H * f) / z, scale: f / z };
    };

    function draw(now: number) {
      const dt = Math.min(64, now - last);
      last = now;
      if (!reduce) drift = (drift + dt * 0.00016) % 1;
      pointer.x += (pointer.tx - pointer.x) * 0.12;
      pointer.y += (pointer.ty - pointer.y) * 0.12;
      pointer.px += (pointer.tpx - pointer.px) * 0.04;

      if (!reduce && now > nextWave) {
        waves.push({ x: (Math.random() - 0.5) * 8, z: 3 + Math.random() * 7, born: now });
        nextWave = now + 2600 + Math.random() * 2600;
      }
      while (waves.length && now - waves[0]!.born > 5200) waves.shift();

      g.clearRect(0, 0, w, h);
      const span = Math.ceil((FAR * 0.9) / S);
      const jMax = Math.ceil(FAR / B2.z) + 2;
      const lens = Math.max(120, Math.min(w, h) * 0.22);
      const offX = -pointer.px * 0.9 - drift * B2.x;
      const offZ = -drift * B2.z;

      // Rows of projected points (lattice coords i, j), so edges can join neighbours.
      type P = { sx: number; sy: number; a: number; heat: number; scale: number } | null;
      const rows: { start: number; pts: P[] }[] = [];
      for (let j = 0; j <= jMax; j++) {
        // Centre each row: start i where the row's points come back on screen.
        const start = -span - Math.floor(j * B2.x);
        const pts: P[] = [];
        for (let i = start; i <= start + 2 * span; i++) {
          const x = i * B1.x + j * B2.x + offX;
          const z = j * B2.z + offZ;
          if (z < NEAR || z > FAR) {
            pts.push(null);
            continue;
          }
          const p = project(x, z);
          if (p.sx < -40 || p.sx > w + 40 || p.sy > h + 40) {
            pts.push(null);
            continue;
          }
          const depth = 1 - z / FAR;
          let a = Math.pow(depth, 1.6) * 0.55;
          // Fade the nearest rows so the copy above them stays calm.
          a *= Math.min(1, (z - NEAR) / 1.6);
          let heat = 0;
          for (const wv of waves) {
            const age = (now - wv.born) / 5200;
            const r = age * 13;
            const d = Math.hypot(x - wv.x, z - wv.z);
            const band = Math.exp(-((d - r) ** 2) / 0.9);
            heat = Math.max(heat, band * (1 - age) * (1 - age));
          }
          const pd = Math.hypot(p.sx - pointer.x, p.sy - pointer.y);
          if (pd < lens) heat = Math.max(heat, (1 - pd / lens) ** 2 * 0.9);
          pts.push({ sx: p.sx, sy: p.sy, a, heat, scale: p.scale });
        }
        rows.push({ start, pts });
      }

      // Lattice edges along both basis vectors: (i,j)→(i+1,j) and (i,j)→(i,j+1).
      // Cool edges are batched into alpha buckets (one stroke each); warm ones are drawn singly.
      const cool: number[][] = Array.from({ length: BUCKETS }, () => []);
      const warm: { x1: number; y1: number; x2: number; y2: number; heat: number; alpha: number }[] = [];
      for (let j = 0; j < rows.length; j++) {
        const { start, pts } = rows[j]!;
        const up = rows[j + 1];
        for (let k = 0; k < pts.length; k++) {
          const p = pts[k];
          if (!p) continue;
          const right = pts[k + 1];
          const above = up ? up.pts[k + start - up.start] : undefined;
          for (const q of [right, above]) {
            if (!q) continue;
            const heat = Math.max(p.heat, q.heat);
            const alpha = Math.min(p.a, q.a) * 0.22 + heat * 0.38;
            if (alpha < 0.01) continue;
            if (heat > 0.05) warm.push({ x1: p.sx, y1: p.sy, x2: q.sx, y2: q.sy, heat, alpha });
            else cool[Math.min(BUCKETS - 1, Math.floor((alpha / 0.16) * BUCKETS))]!.push(p.sx, p.sy, q.sx, q.sy);
          }
        }
      }
      g.lineWidth = 1;
      cool.forEach((segs, b) => {
        if (!segs.length) return;
        g.strokeStyle = `rgba(${INK[0]},${INK[1]},${INK[2]},${((b + 0.5) / BUCKETS) * 0.16})`;
        g.beginPath();
        for (let i = 0; i < segs.length; i += 4) {
          g.moveTo(segs[i]!, segs[i + 1]!);
          g.lineTo(segs[i + 2]!, segs[i + 3]!);
        }
        g.stroke();
      });
      for (const e of warm) {
        const c = mix(INK, SEAL, Math.min(1, e.heat * 1.4));
        g.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${Math.min(0.7, e.alpha)})`;
        g.beginPath();
        g.moveTo(e.x1, e.y1);
        g.lineTo(e.x2, e.y2);
        g.stroke();
      }

      // Points, the same way.
      const dots: number[][] = Array.from({ length: BUCKETS }, () => []);
      for (const row of rows) {
        for (const p of row.pts) {
          if (!p) continue;
          const size = Math.max(0.9, Math.min(2.8, p.scale * 0.0042)) * (1 + p.heat * 1.1);
          if (p.heat > 0.02) {
            const c = mix(INK, SEAL, Math.min(1, p.heat * 1.3));
            g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${Math.min(1, p.a + p.heat * 0.9)})`;
            g.fillRect(p.sx - size / 2, p.sy - size / 2, size, size);
          } else {
            dots[Math.min(BUCKETS - 1, Math.floor((p.a / 0.6) * BUCKETS))]!.push(p.sx - size / 2, p.sy - size / 2, size);
          }
        }
      }
      dots.forEach((list, b) => {
        if (!list.length) return;
        g.fillStyle = `rgba(${INK[0]},${INK[1]},${INK[2]},${((b + 0.5) / BUCKETS) * 0.6})`;
        for (let i = 0; i < list.length; i += 3) g.fillRect(list[i]!, list[i + 1]!, list[i + 2]!, list[i + 2]!);
      });
    }

    const loop = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(loop);
    };

    const play = () => {
      if (running || reduce || !visible || document.hidden) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };

    const pause = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.tx = e.clientX - r.left;
      pointer.ty = e.clientY - r.top;
      pointer.tpx = (e.clientX / window.innerWidth - 0.5) * 2;
    };
    const onLeave = () => {
      pointer.tx = -9999;
      pointer.ty = -9999;
    };
    const onVisibility = () => (document.hidden ? pause() : play());

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      if (visible) play();
      else pause();
    });
    io.observe(canvas);
    if (!reduce) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    document.addEventListener("visibilitychange", onVisibility);
    resize();
    play();

    return () => {
      pause();
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden />;
}

function mix(a: readonly number[], b: readonly number[], t: number): number[] {
  return [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * t));
}
