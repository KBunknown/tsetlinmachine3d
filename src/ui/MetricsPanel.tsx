import { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ScatterChart,
  Scatter,
  ReferenceLine,
  ZAxis,
} from 'recharts';
import { useStore } from '../store/useStore';
import type { RegressionMetrics } from '../ml/types';

const fmt = (v: number, d = 3) =>
  Number.isFinite(v) ? v.toLocaleString(undefined, { maximumFractionDigits: d }) : '—';

const METRIC_ROWS: { key: keyof RegressionMetrics; label: string; lowerBetter: boolean }[] = [
  { key: 'mae', label: 'MAE', lowerBetter: true },
  { key: 'mse', label: 'MSE', lowerBetter: true },
  { key: 'rmse', label: 'RMSE', lowerBetter: true },
  { key: 'r2', label: 'R²', lowerBetter: false },
  { key: 'mape', label: 'MAPE %', lowerBetter: true },
];

/** Right-hand panel: metric comparison, convergence and predicted-vs-true. */
export function MetricsPanel() {
  const baseline = useStore((s) => s.baseline);
  const optimised = useStore((s) => s.optimised);
  const convergence = useStore((s) => s.convergence);
  const vizSource = useStore((s) => s.vizSource);
  const setVizSource = useStore((s) => s.setVizSource);
  const dataset = useStore((s) => s.dataset);

  const activeModel = vizSource === 'optimised' && optimised ? optimised : baseline;

  const scatterData = useMemo(() => {
    if (!activeModel || !dataset) return [];
    return activeModel.preds.map((p, i) => ({ x: dataset.yTest[i], y: p }));
  }, [activeModel, dataset]);

  const scatterDomain = useMemo(() => {
    if (!dataset) return [0, 1];
    return [dataset.yMin, dataset.yMax];
  }, [dataset]);

  if (!baseline) {
    return (
      <div className="panel">
        <h2>Results</h2>
        <div className="panel-sub">Train a baseline to see regression metrics.</div>
        <div className="hint">
          Load the demo or upload a CSV/Excel file, pick a numeric target, then run an optimiser to
          compare baseline vs optimised performance here.
        </div>
      </div>
    );
  }

  return (
    <div className="panel">
      <h2>Regression Results</h2>
      <div className="panel-sub">Held-out test set · baseline vs optimised RTM</div>

      <table className="metrics">
        <thead>
          <tr>
            <th>Metric</th>
            <th>Baseline</th>
            <th>Optimised</th>
            <th>Δ</th>
          </tr>
        </thead>
        <tbody>
          {METRIC_ROWS.map((row) => {
            const b = baseline.metrics[row.key] as number | null;
            const o = optimised ? (optimised.metrics[row.key] as number | null) : null;
            let delta: string = '';
            let good = false;
            if (b !== null && o !== null && Number.isFinite(b) && Number.isFinite(o)) {
              const diff = o - b;
              good = row.lowerBetter ? diff < 0 : diff > 0;
              delta = `${diff >= 0 ? '+' : ''}${fmt(diff)}`;
            }
            return (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td className="metric-base">{b === null ? '—' : fmt(b)}</td>
                <td className="metric-opt">{o === null ? '—' : fmt(o)}</td>
                <td className={good ? 'delta-good' : 'delta-bad'}>{delta}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {optimised && (
        <div className="hint" style={{ marginTop: 6 }}>
          Best hyperparameters — clauses {optimised.hp.clauses}, T {optimised.hp.T}, s{' '}
          {optimised.hp.s}, epochs {optimised.hp.epochs}, bits {optimised.hp.bitsPerFeature}
        </div>
      )}

      <h2 style={{ marginTop: 16 }}>Convergence</h2>
      <div className="panel-sub">Best validation RMSE over search iterations</div>
      <div style={{ height: 130 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={convergence} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="rgba(150,170,220,0.08)" />
            <XAxis dataKey="iter" stroke="#8c97ad" fontSize={10} />
            <YAxis stroke="#8c97ad" fontSize={10} width={42} domain={['auto', 'auto']} />
            <Tooltip
              contentStyle={{
                background: 'rgba(8,10,22,0.92)',
                border: '1px solid rgba(150,170,220,0.2)',
                borderRadius: 8,
                fontSize: 12,
              }}
              labelStyle={{ color: '#8c97ad' }}
            />
            <Line
              type="monotone"
              dataKey="bestRmse"
              stroke="#54ffb0"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="row between" style={{ marginTop: 16, marginBottom: 4 }}>
        <h2 style={{ margin: 0 }}>Predicted vs True</h2>
        <div className="row" style={{ gap: 6 }}>
          <button
            className={`btn ghost ${vizSource === 'baseline' ? 'primary' : ''}`}
            style={{ padding: '4px 9px', fontSize: 11 }}
            onClick={() => setVizSource('baseline')}
          >
            base
          </button>
          <button
            className={`btn ghost ${vizSource === 'optimised' ? 'best' : ''}`}
            style={{ padding: '4px 9px', fontSize: 11 }}
            disabled={!optimised}
            onClick={() => setVizSource('optimised')}
          >
            opt
          </button>
        </div>
      </div>
      <div style={{ height: 150 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="rgba(150,170,220,0.08)" />
            <XAxis
              type="number"
              dataKey="x"
              name="true"
              stroke="#8c97ad"
              fontSize={10}
              domain={scatterDomain}
            />
            <YAxis
              type="number"
              dataKey="y"
              name="predicted"
              stroke="#8c97ad"
              fontSize={10}
              width={42}
              domain={scatterDomain}
            />
            <ZAxis range={[14, 14]} />
            <ReferenceLine
              segment={[
                { x: scatterDomain[0], y: scatterDomain[0] },
                { x: scatterDomain[1], y: scatterDomain[1] },
              ]}
              stroke="#5b6478"
              strokeDasharray="4 4"
            />
            <Scatter
              data={scatterData}
              fill={vizSource === 'optimised' ? '#54ffb0' : '#38e1ff'}
              fillOpacity={0.55}
              isAnimationActive={false}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <div className="legend" style={{ marginTop: 12 }}>
        <span><span className="dot" style={{ background: 'var(--positive)' }} />+ contribution</span>
        <span><span className="dot" style={{ background: 'var(--negative)' }} />− contribution</span>
        <span><span className="dot" style={{ background: 'var(--best)' }} />best / true</span>
        <span><span className="dot" style={{ background: 'var(--error)' }} />error</span>
      </div>
    </div>
  );
}
