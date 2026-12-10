import { useEffect, type RefObject } from 'react';

interface LookTargets {
  /** Whole head group: tilts and shifts toward the cursor. */
  head: RefObject<SVGGElement>;
  /** Pupils group: moves inside the eyes. */
  eyes: RefObject<SVGGElement>;
}

const IDLE_MS = 2500;
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * Turns the cursor position into smooth head and eye movement relative to `anchor`.
 * Values are written straight to the SVG transforms, so React does not re-render on mouse moves.
 * After IDLE_MS without movement the figure eases back to neutral and the loop stops.
 * Does nothing when the user prefers reduced motion.
 */
export function useCursorLook(anchor: RefObject<HTMLElement>, { head, eyes }: LookTargets) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;
    let lastMove = -Infinity;
    let frame = 0;

    const render = (now: number) => {
      if (now - lastMove > IDLE_MS) {
        targetX = 0;
        targetY = 0;
      }
      x += (targetX - x) * 0.08;
      y += (targetY - y) * 0.08;
      if (head.current) head.current.style.transform = `translate(${x * 3}px, ${y * 2}px) rotate(${x * 6}deg)`;
      if (eyes.current) eyes.current.style.transform = `translate(${x * 3.5}px, ${y * 2.5}px)`;

      const neutral = targetX === 0 && targetY === 0 && Math.abs(x) < 0.001 && Math.abs(y) < 0.001;
      frame = neutral ? 0 : requestAnimationFrame(render);
    };

    const start = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };

    const onMove = (e: PointerEvent) => {
      const el = anchor.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const ox = r.left + r.width / 2;
      const oy = r.top + r.height * 0.3;
      targetX = clamp((e.clientX - ox) / Math.max(r.width * 2, 240));
      targetY = clamp((e.clientY - oy) / Math.max(r.height * 2, 240));
      lastMove = performance.now();
      start();
    };

    const onLeave = () => {
      lastMove = -Infinity;
      start();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('blur', onLeave);
    document.documentElement.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('blur', onLeave);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      cancelAnimationFrame(frame);
    };
  }, [anchor, head, eyes]);
}
