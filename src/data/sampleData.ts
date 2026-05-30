import type { RawTable } from '../ml/types';
import { RNG } from '../ml/rng';

/**
 * A built-in, learnable demo dataset so the app is meaningful before the user
 * uploads anything. It mimics a building "energy efficiency" study: numeric
 * design features plus a categorical orientation drive a continuous heating
 * load. The relationship is real (a known function + mild noise), so the RTM
 * can genuinely learn it and metaheuristic tuning visibly improves R².
 */
export function makeSampleDataset(): RawTable {
  const rng = new RNG(20260530);
  const n = 360;
  const orientations = ['North', 'East', 'South', 'West'];
  const orientationEffect: Record<string, number> = { North: 4, East: 1.5, South: -2, West: 1 };
  const columns = [
    'compactness',
    'surface_area',
    'wall_area',
    'roof_area',
    'glazing_area',
    'orientation',
    'heating_load',
  ];
  const rows: (string | number | null)[][] = [];
  for (let i = 0; i < n; i++) {
    const compactness = +rng.range(0.62, 0.98).toFixed(3);
    const surface = +rng.range(510, 810).toFixed(1);
    const wall = +rng.range(245, 420).toFixed(1);
    const roof = +rng.range(110, 220).toFixed(1);
    const glazing = +rng.range(0, 0.4).toFixed(3);
    const orientation = orientations[rng.int(0, orientations.length - 1)];

    const load =
      8 +
      55 * (compactness - 0.6) +
      0.02 * (wall - 300) +
      0.05 * (roof - 160) +
      40 * glazing +
      orientationEffect[orientation] +
      rng.gaussian(0, 1.4);

    // Sprinkle a few missing values to exercise imputation.
    const glazingCell = rng.next() < 0.04 ? null : glazing;
    const wallCell = rng.next() < 0.03 ? null : wall;

    rows.push([
      compactness,
      surface,
      wallCell,
      roof,
      glazingCell,
      orientation,
      +load.toFixed(2),
    ]);
  }
  return { columns, rows };
}

export const SAMPLE_TARGET = 'heating_load';
