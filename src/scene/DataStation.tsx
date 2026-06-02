import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../store/useStore';
import { COLORS, STATION } from '../theme';
import { Label } from './Label';

/**
 * Data station — the dataset rendered as a row of column "cores". Numeric
 * columns glow cyan, categorical amber, and the regression target glows green.
 * A floating summary reports the train/test split and feature count.
 */
export function DataStation() {
  const dataset = useStore((s) => s.dataset);
  const columnStats = dataset?.columnStats ?? [];

  const cols = columnStats.slice(0, 16);
  const spacing = 0.85;
  const width = (cols.length - 1) * spacing;

  return (
    <group position={STATION.data}>
      <Platform radius={5.2} color={COLORS.positive} />
      <Label position={[0, 5.4, 0]} title="Dataset" subtitle="upload · preprocess · split" accent={COLORS.positive} />

      {/* the target core sits slightly forward and taller */}
      {dataset && (
        <TargetCore position={[0, 0, -3]} name={dataset.targetName} />
      )}

      {cols.map((c, i) => (
        <ColumnCore
          key={c.name}
          index={i}
          x={i * spacing - width / 2}
          kind={c.kind}
          name={c.name}
          missing={c.missing}
        />
      ))}

      {dataset && (
        <Label
          position={[0, 3.7, 2.6]}
          title={`${dataset.featureNames.length} features`}
          subtitle={`train ${dataset.nTrain} · test ${dataset.nTest} · target ${dataset.targetName}`}
          accent={COLORS.textDim}
          size={0.85}
        />
      )}

      {!dataset && (
        <Label
          position={[0, 1.6, 0]}
          title="Awaiting data"
          subtitle="upload CSV / Excel or load the demo"
          accent={COLORS.textDim}
          size={0.9}
        />
      )}
    </group>
  );
}

function ColumnCore({
  index,
  x,
  kind,
  name,
  missing,
}: {
  index: number;
  x: number;
  kind: 'numeric' | 'categorical';
  name: string;
  missing: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const color = kind === 'numeric' ? COLORS.positive : COLORS.negative;
  const h = 1.4 + (index % 4) * 0.28;
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const m = ref.current.material as THREE.MeshStandardMaterial;
    m.emissiveIntensity = 0.5 + 0.18 * Math.sin(clock.elapsedTime * 1.5 + index);
  });
  return (
    <group position={[x, 0, 1.4]}>
      <mesh ref={ref} position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.16, 0.2, h, 6]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.55}
          metalness={0.3}
          roughness={0.4}
        />
      </mesh>
      {missing > 0 && (
        <mesh position={[0, h + 0.18, 0]}>
          <octahedronGeometry args={[0.1, 0]} />
          <meshStandardMaterial color={COLORS.error} emissive={COLORS.error} emissiveIntensity={0.8} />
        </mesh>
      )}
      <Label position={[0, -0.45, 0]} title={name.slice(0, 12)} accent={color} size={0.6} />
    </group>
  );
}

function TargetCore({ position, name }: { position: [number, number, number]; name: string }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.elapsedTime * 0.6;
  });
  return (
    <group position={position}>
      <mesh ref={ref} position={[0, 1.2, 0]}>
        <icosahedronGeometry args={[0.6, 0]} />
        <meshStandardMaterial
          color={COLORS.best}
          emissive={COLORS.best}
          emissiveIntensity={0.9}
          metalness={0.4}
          roughness={0.2}
        />
      </mesh>
      <Label position={[0, 2.3, 0]} title="target" subtitle={name.slice(0, 16)} accent={COLORS.best} size={0.7} />
    </group>
  );
}

/** A subtle circular platform used by every station. */
export function Platform({ radius, color }: { radius: number; color: string }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[radius - 0.06, radius, 64]} />
        <meshBasicMaterial color={color} transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
        <circleGeometry args={[radius, 64]} />
        <meshBasicMaterial color={color} transparent opacity={0.04} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
