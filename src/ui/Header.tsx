import { useStore } from '../store/useStore';

/** Top header: title and the running narration caption (3B1B-style guidance). */
export function Header() {
  const caption = useStore((s) => s.caption);
  const busy = useStore((s) => s.busy);

  return (
    <div className="header">
      <div className="brand">
        <div className="brand-title">Tsetlin Machine 3D</div>
        <div className="brand-sub">
          Hybridising a Regression Tsetlin Machine with metaheuristic search for hyperparameter
          optimisation — an interactive 3D explainer.
        </div>
        {busy && <div className="loading-bar" style={{ marginTop: 8, width: 220 }} />}
      </div>
      <div className="caption">{caption}</div>
    </div>
  );
}
