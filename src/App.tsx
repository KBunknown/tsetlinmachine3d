import { Scene } from './scene/Scene';
import { Header } from './ui/Header';
import { ControlPanel } from './ui/ControlPanel';
import { MetricsPanel } from './ui/MetricsPanel';
import { Transport } from './ui/Transport';
import { DatasetPreview } from './ui/DatasetPreview';
import { useStore } from './store/useStore';
import { useSimulationLoop } from './hooks/useSimulationLoop';

export default function App() {
  useSimulationLoop();
  const uiError = useStore((s) => s.uiError);
  const dismissError = useStore((s) => s.dismissError);

  return (
    <>
      <div className="canvas-layer">
        <Scene />
      </div>

      <div className="overlay">
        <Header />
        <div className="col-left">
          <ControlPanel />
        </div>
        <div className="col-right">
          <MetricsPanel />
        </div>
        <Transport />
      </div>

      <DatasetPreview />

      {uiError && (
        <div className="toast" onClick={dismissError}>
          ⚠ {uiError} <span style={{ opacity: 0.6, marginLeft: 8 }}>(dismiss)</span>
        </div>
      )}
    </>
  );
}
