import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../store/useStore';
import { COLORS, STATION } from '../theme';
import { Label } from './Label';
import { Platform } from './DataStation';

const BAR_BASE = 0.6;
const BAR_H = 5.2;

/**
 * Prediction core — the continuous numerical output. A vertical value axis
 * (target range) carries a cyan predicted marker and a green true-value marker;
 * the gap between them is the error, drawn in rose. A crisp readout shows the
 * numbers. This is regression: the output is one real value, never a class.
 */
export function PredictionCore() {
  const view = useStore((s) => s.predictionView);
  const dataset = useStore((s) => s.dataset);

  const yMin = view?.yMin ?? 0;
  const yMax = view?.yMax ?? 1;
  const norm = (v: number) => BAR_BASE + ((v - yMin) / (yMax - yMin || 1)) * BAR_H;

  const predY = view ? norm(view.predicted) : BAR_BASE;
  const trueY = view ? norm(view.trueValue) : BAR_BASE;

  return (
    <group position={STATION.prediction}>
      <Platform radius={4.4} color={COLORS.best} />
      <Label position={[0, 6.2, 0]} title="Prediction" subtitle={dataset ? `${dataset.targetName} (continuous)` : 'numerical output'} accent={COLORS.best} />

      {/* value axis */}
      <mesh position={[0, BAR_BASE + BAR_H / 2, 0]}>
        <cylinderGeometry args={[0.05, 0.05, BAR_H, 12]} />
        <meshBasicMaterial color={COLORS.structure} transparent opacity={0.5} />
      </mesh>
      <Label position={[-0.9, BAR_BASE, 0]} title={yMin.toFixed(1)} accent={COLORS.textDim} size={0.55} />
      <Label position={[-0.9, BAR_BASE + BAR_H, 0]} title={yMax.toFixed(1)} accent={COLORS.textDim} size={0.55} />

      {view && (
        <>
          {/* error segment */}
          <Line
            points={[
              new THREE.Vector3(0, predY, 0),
              new THREE.Vector3(0, trueY, 0),
            ]}
            color={COLORS.error}
            lineWidth={3}
            transparent
            opacity={0.85}
          />
          <Marker y={predY} color={COLORS.positive} label="predicted" pulse />
          <Marker y={trueY} color={COLORS.best} label="true" ring />
          <Readout
            predicted={view.predicted}
            trueValue={view.trueValue}
            error={view.error}
          />
        </>
      )}

      {!view && (
        <Label position={[0, 2.5, 0]} title="—" subtitle="run a prediction" accent={COLORS.textDim} size={1} />
      )}
    </group>
  );
}

function Marker({
  y,
  color,
  label,
  pulse,
  ring,
}: {
  y: number;
  color: string;
  label: string;
  pulse?: boolean;
  ring?: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.position.y += (y - ref.current.position.y) * 0.15;
  });
  return (
    <group ref={ref} position={[0, y, 0]}>
      <mesh>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={pulse ? 1.0 : 0.8} />
      </mesh>
      {ring && (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.34, 0.03, 8, 32]} />
          <meshBasicMaterial color={color} />
        </mesh>
      )}
      <Label position={[1.1, 0, 0]} title={label} accent={color} size={0.55} />
    </group>
  );
}

function Readout({
  predicted,
  trueValue,
  error,
}: {
  predicted: number;
  trueValue: number;
  error: number;
}) {
  return (
    <Html position={[0, BAR_BASE + BAR_H + 1.1, 0]} center distanceFactor={16} pointerEvents="none">
      <div
        style={{
          fontFamily: 'Inter, system-ui, sans-serif',
          textAlign: 'center',
          width: 220,
          padding: '12px 16px',
          borderRadius: 14,
          background: 'rgba(8,10,22,0.72)',
          border: '1px solid rgba(86,255,176,0.25)',
          boxShadow: '0 0 30px rgba(84,255,176,0.18)',
          backdropFilter: 'blur(6px)',
        }}
      >
        <div style={{ fontSize: 11, letterSpacing: '0.18em', color: COLORS.textDim, textTransform: 'uppercase' }}>
          predicted value
        </div>
        <div style={{ fontSize: 38, fontWeight: 700, color: COLORS.positive, textShadow: `0 0 22px ${COLORS.positive}` }}>
          {predicted.toFixed(2)}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 13 }}>
          <span style={{ color: COLORS.best }}>true {trueValue.toFixed(2)}</span>
          <span style={{ color: COLORS.error }}>err {error >= 0 ? '+' : ''}{error.toFixed(2)}</span>
        </div>
      </div>
    </Html>
  );
}
