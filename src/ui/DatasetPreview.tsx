import { useStore } from '../store/useStore';

/** Modal: preview the parsed dataset and choose the regression target column. */
export function DatasetPreview() {
  const {
    showPreview,
    rawTable,
    targetIndex,
    targetValidation,
    dataset,
    busy,
    setTargetIndex,
    confirmTarget,
    closePreview,
  } = useStore();

  if (!showPreview || !rawTable) return null;
  const previewRows = rawTable.rows.slice(0, 8);
  const valid = targetValidation?.ok ?? false;

  return (
    <div className="modal-backdrop" onClick={() => dataset && closePreview()}>
      <div className="panel modal" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <div>
            <h2 style={{ marginBottom: 4 }}>Dataset Preview</h2>
            <div className="panel-sub">
              {rawTable.rows.length} rows · {rawTable.columns.length} columns. Click a column
              header or use the selector to set the regression target.
            </div>
          </div>
          {dataset && (
            <button className="btn ghost" onClick={closePreview}>
              ✕
            </button>
          )}
        </div>

        <div className="row" style={{ gap: 12, margin: '6px 0 12px', alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label className="field" style={{ marginTop: 0 }}>
              Target column (regression)
            </label>
            <select
              value={targetIndex ?? 0}
              onChange={(e) => setTargetIndex(parseInt(e.target.value))}
            >
              {rawTable.columns.map((c, i) => (
                <option key={i} value={i}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button
            className="btn best"
            disabled={!valid || busy}
            onClick={() => confirmTarget()}
          >
            {busy ? 'Processing…' : 'Preprocess & Train Baseline →'}
          </button>
        </div>

        {targetValidation && (
          <div
            className="hint"
            style={{ color: valid ? 'var(--best)' : 'var(--error)', marginBottom: 10 }}
          >
            {valid
              ? `✓ Suitable target — ${targetValidation.distinct} distinct numeric values.`
              : `✕ ${targetValidation.reason}`}
          </div>
        )}

        {busy && <div className="loading-bar" style={{ marginBottom: 10 }} />}

        <div className="table-scroll">
          <table className="preview">
            <thead>
              <tr>
                {rawTable.columns.map((c, i) => (
                  <th
                    key={i}
                    className={i === targetIndex ? 'target' : ''}
                    onClick={() => setTargetIndex(i)}
                    title="Set as target"
                  >
                    {c}
                    {i === targetIndex ? ' ◎' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {previewRows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className={c === targetIndex ? 'target' : ''}>
                      {cell === null ? <span style={{ color: 'var(--error)' }}>∅</span> : String(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
