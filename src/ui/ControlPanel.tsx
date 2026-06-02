import { useRef } from 'react';
import { useStore } from '../store/useStore';
import { OPTIMIZER_INFO } from '../ml/search';
import type { OptimizerKey } from '../ml/optimizers/types';

const OPTIMIZER_ORDER: OptimizerKey[] = ['bat', 'sa', 'whale', 'bayesian', 'gwo', 'de', 'baseline'];

/** Left-hand control panel: data source, target, optimiser and run settings. */
export function ControlPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const {
    phase,
    fileName,
    dataset,
    optimizerKey,
    testSplit,
    seed,
    maxIterations,
    loadSample,
    loadFile,
    setOptimizer,
    setTestSplit,
    setSeed,
    setMaxIterations,
    openPreview,
  } = useStore();

  const hasData = phase !== 'empty';
  const ready = !!dataset;

  return (
    <div className="panel">
      <h2>Pipeline Control</h2>
      <div className="panel-sub">Upload data → choose target → optimise the RTM</div>

      <div className="row" style={{ gap: 8 }}>
        <button className="btn primary" onClick={() => fileRef.current?.click()}>
          ⬆ Upload
        </button>
        <button className="btn" onClick={() => loadSample()}>
          ✦ Demo
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.xlsx,.xls,.txt"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) loadFile(f);
            e.target.value = '';
          }}
        />
      </div>

      {hasData && (
        <div style={{ marginTop: 10 }} className="row between">
          <span className="chip">{fileName}</span>
          <button className="btn ghost" style={{ padding: '4px 8px' }} onClick={openPreview}>
            target ↺
          </button>
        </div>
      )}

      {ready && dataset && (
        <div style={{ marginTop: 8 }} className="row" >
          <span className="chip" style={{ color: 'var(--best)' }}>{dataset.targetName}</span>
          <span className="chip">{dataset.featureNames.length} feats</span>
          <span className="chip">{dataset.nTrain}/{dataset.nTest}</span>
        </div>
      )}

      <label className="field">Optimisation algorithm</label>
      <select value={optimizerKey} onChange={(e) => setOptimizer(e.target.value as OptimizerKey)}>
        {OPTIMIZER_ORDER.map((k) => (
          <option key={k} value={k}>
            {OPTIMIZER_INFO[k].name}
          </option>
        ))}
      </select>
      <div className="hint" style={{ marginTop: 6 }}>{OPTIMIZER_INFO[optimizerKey].blurb}</div>

      <label className="field">Train / test split — test {Math.round(testSplit * 100)}%</label>
      <input
        type="range"
        min={0.1}
        max={0.4}
        step={0.05}
        value={testSplit}
        onChange={(e) => setTestSplit(parseFloat(e.target.value))}
      />

      <label className="field">Search budget — {maxIterations} iterations</label>
      <input
        type="range"
        min={10}
        max={80}
        step={5}
        value={maxIterations}
        onChange={(e) => setMaxIterations(parseInt(e.target.value))}
      />

      <label className="field">Random seed</label>
      <input
        type="number"
        value={seed}
        onChange={(e) => setSeed(parseInt(e.target.value) || 0)}
      />

      <div className="hint" style={{ marginTop: 10 }}>
        Split, budget and seed apply on the next run. Re-pick the target with “target ↺”.
      </div>
    </div>
  );
}
