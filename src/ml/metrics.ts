import type { RegressionMetrics } from './types';

/** Compute the standard regression metrics on held-out predictions. */
export function regressionMetrics(yTrue: number[], yPred: number[]): RegressionMetrics {
  const n = yTrue.length;
  let se = 0;
  let ae = 0;
  for (let i = 0; i < n; i++) {
    const d = yPred[i] - yTrue[i];
    se += d * d;
    ae += Math.abs(d);
  }
  const mse = se / n;
  const mae = ae / n;
  const rmse = Math.sqrt(mse);

  const mean = yTrue.reduce((a, b) => a + b, 0) / n;
  let ssTot = 0;
  for (let i = 0; i < n; i++) ssTot += (yTrue[i] - mean) * (yTrue[i] - mean);
  const r2 = ssTot === 0 ? 0 : 1 - se / ssTot;

  // MAPE only where true values are not (near) zero — otherwise it explodes.
  const scale = Math.max(1e-9, Math.abs(mean));
  const eps = 1e-3 * scale;
  let mapeSum = 0;
  let mapeCount = 0;
  for (let i = 0; i < n; i++) {
    if (Math.abs(yTrue[i]) > eps) {
      mapeSum += Math.abs((yPred[i] - yTrue[i]) / yTrue[i]);
      mapeCount++;
    }
  }
  let mape: number | null = null;
  let mapeNote: string | undefined;
  if (mapeCount >= Math.max(3, n * 0.5)) {
    mape = (mapeSum / mapeCount) * 100;
    if (mapeCount < n) mapeNote = `excluded ${n - mapeCount} near-zero targets`;
  } else {
    mapeNote = 'not appropriate (too many near-zero targets)';
  }

  return { mae, mse, rmse, r2, mape, mapeNote };
}
