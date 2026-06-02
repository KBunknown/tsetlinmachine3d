import { useStore } from '../store/useStore';

/** Bottom transport bar: run / pause / step / reset, speed and sample picker. */
export function Transport() {
  const {
    phase,
    iteration,
    maxIterations,
    speed,
    dataset,
    busy,
    sampleIndex,
    optimizerKey,
    start,
    pause,
    reset,
    tick,
    setSpeed,
    setSampleIndex,
  } = useStore();

  const running = phase === 'running';
  const canRun = !!dataset && !busy;
  const nTest = dataset?.xTest.length ?? 0;

  return (
    <div className="panel transport">
      <button
        className="btn primary"
        disabled={!canRun}
        onClick={() => (running ? pause() : start())}
      >
        {running ? '❚❚ Pause' : phase === 'done' ? '↻ Run again' : '▶ Run'}
      </button>

      <button
        className="btn"
        disabled={!canRun || running || optimizerKey === 'baseline'}
        onClick={() => tick()}
        title="Advance one optimisation iteration"
      >
        ⏭ Step
      </button>

      <button className="btn ghost" disabled={!dataset || busy} onClick={() => reset()}>
        ⟲ Reset
      </button>

      <div className="row" style={{ gap: 8, minWidth: 150 }}>
        <span className="hint" style={{ whiteSpace: 'nowrap' }}>speed</span>
        <input
          type="range"
          min={0.5}
          max={10}
          step={0.5}
          value={speed}
          onChange={(e) => setSpeed(parseFloat(e.target.value))}
        />
      </div>

      <span className="value-pill" style={{ whiteSpace: 'nowrap' }}>
        iter {iteration}/{optimizerKey === 'baseline' ? 1 : maxIterations}
      </span>

      {nTest > 0 && (
        <div className="row" style={{ gap: 8, minWidth: 220 }}>
          <span className="hint" style={{ whiteSpace: 'nowrap' }}>sample</span>
          <button className="btn ghost" style={{ padding: '4px 9px' }} onClick={() => setSampleIndex(sampleIndex - 1)}>
            ◀
          </button>
          <input
            type="range"
            min={0}
            max={nTest - 1}
            step={1}
            value={sampleIndex}
            onChange={(e) => setSampleIndex(parseInt(e.target.value))}
          />
          <button className="btn ghost" style={{ padding: '4px 9px' }} onClick={() => setSampleIndex(sampleIndex + 1)}>
            ▶
          </button>
          <span className="value-pill">#{sampleIndex}</span>
        </div>
      )}
    </div>
  );
}
