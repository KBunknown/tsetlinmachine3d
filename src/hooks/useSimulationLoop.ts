import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';

/**
 * Drives the optimisation forward while the phase is `running`, at the chosen
 * speed (steps per second). Each tick performs one optimiser iteration (which
 * trains a batch of candidate RTMs), so the loop is naturally chunked and keeps
 * the UI responsive without a web worker.
 */
export function useSimulationLoop() {
  const phase = useStore((s) => s.phase);
  const speed = useStore((s) => s.speed);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (phase !== 'running') {
      if (timer.current !== null) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      return;
    }
    const interval = Math.max(60, 1000 / Math.max(0.5, speed));
    let cancelled = false;

    const run = () => {
      if (cancelled) return;
      const more = useStore.getState().tick();
      if (!more) return; // finished -> phase changes to done
      timer.current = window.setTimeout(run, interval);
    };
    timer.current = window.setTimeout(run, interval);

    return () => {
      cancelled = true;
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [phase, speed]);
}
