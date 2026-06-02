import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../store/useStore';
import { COLORS, STATION } from '../theme';
import { Label } from './Label';
import { Platform } from './DataStation';
import type { ClauseView } from '../ml/types';

const AGG = new THREE.Vector3(4.6, 1.6, 0); // aggregator position (local)

/**
 * RTM clause chamber — the "logic constellation". Feature literals enter as a
 * column of signal lights on the left; clauses are crystalline prisms that
 * ignite when their included literals are all satisfied and fire a weighted
 * beam (cyan = +, amber = −) into the aggregator, which sums them.
 */
export function ClauseChamber() {
  const view = useStore((s) => s.predictionView);
  const vizSource = useStore((s) => s.vizSource);

  // Pick a readable subset of clauses: prefer active & high-magnitude.
  const clauses = useMemo(() => {
    if (!view) return [] as ClauseView[];
    return [...view.clauses]
      .sort((a, b) => Number(b.active) - Number(a.active) || Math.abs(b.weight) - Math.abs(a.weight))
      .slice(0, 18);
  }, [view]);

  // Literals to show as signals (base bits region tends to be most meaningful).
  const signals = useMemo(() => {
    if (!view) return [] as { name: string; on: number }[];
    return view.literalNames
      .map((name, i) => ({ name, on: view.literals[i] }))
      .slice(0, Math.min(20, view.literalNames.length));
  }, [view]);

  return (
    <group position={STATION.clauses}>
      <Platform radius={5.4} color={COLORS.positive} />
      <Label
        position={[0, 5.4, 0]}
        title="Clause Chamber"
        subtitle={`Regression Tsetlin Machine · ${vizSource}`}
        accent={COLORS.positive}
      />

      {/* signal column */}
      <group position={[-3.6, 0, 0]}>
        <Label position={[0, 4.2, 0]} title="literals" subtitle="features → bits" accent={COLORS.textDim} size={0.62} />
        {signals.map((s, i) => (
          <SignalNode key={i} y={0.6 + i * 0.34} on={s.on} name={s.name} />
        ))}
      </group>

      {/* clause prisms */}
      {clauses.map((c, i) => (
        <ClausePrism key={c.index} clause={c} slot={i} total={clauses.length} />
      ))}

      {/* aggregator */}
      <Aggregator />

      {!view && (
        <Label position={[0, 1.8, 0]} title="No model yet" subtitle="confirm a target to build the RTM" accent={COLORS.textDim} size={0.85} />
      )}
    </group>
  );
}

function SignalNode({ y, on, name }: { y: number; on: number; name: string }) {
  const color = on ? COLORS.positive : COLORS.structure;
  return (
    <group position={[0, y, 0]}>
      <mesh>
        <sphereGeometry args={[on ? 0.12 : 0.08, 12, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={on ? 1.0 : 0.15} />
      </mesh>
      {on === 1 && name.length < 22 && (
        <Label position={[-1.4, 0, 0]} title={name.slice(0, 18)} accent={COLORS.positive} size={0.5} />
      )}
    </group>
  );
}

function clauseSlot(slot: number, total: number): [number, number, number] {
  // Arrange clauses on a gentle arc grid facing the aggregator.
  const cols = 3;
  const rows = Math.ceil(total / cols);
  const col = slot % cols;
  const row = Math.floor(slot / cols);
  const x = -1.0 + col * 1.0;
  const y = 0.9 + (rows - 1 - row) * 0.95;
  const z = (col - 1) * 0.9;
  return [x, y, z];
}

function ClausePrism({ clause, slot, total }: { clause: ClauseView; slot: number; total: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const pos = clauseSlot(slot, total);
  const positive = clause.weight >= 0;
  const color = clause.active ? (positive ? COLORS.positive : COLORS.negative) : COLORS.structure;
  const mag = Math.min(1, Math.abs(clause.contribution) / 6 + 0.25);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const m = ref.current.material as THREE.MeshStandardMaterial;
    const target = clause.active ? 0.7 + 0.4 * Math.sin(clock.elapsedTime * 2 + slot) : 0.08;
    m.emissiveIntensity += (target - m.emissiveIntensity) * 0.1;
    ref.current.rotation.y = clock.elapsedTime * (clause.active ? 0.5 : 0.1) + slot;
  });

  return (
    <group position={pos}>
      <mesh ref={ref} scale={clause.active ? 0.32 + mag * 0.18 : 0.24}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={clause.active ? 0.8 : 0.08}
          metalness={0.4}
          roughness={0.25}
          transparent
          opacity={clause.active ? 0.95 : 0.4}
        />
      </mesh>
      {clause.active && <ContributionBeam from={pos} positive={positive} mag={mag} />}
    </group>
  );
}

function ContributionBeam({
  from,
  positive,
  mag,
}: {
  from: [number, number, number];
  positive: boolean;
  mag: number;
}) {
  const color = positive ? COLORS.positive : COLORS.negative;
  const start = new THREE.Vector3(0, 0, 0);
  const end = new THREE.Vector3(AGG.x - from[0], AGG.y - from[1], AGG.z - from[2]);
  const dot = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!dot.current) return;
    const t = (clock.elapsedTime * 0.8 + from[0]) % 1;
    dot.current.position.lerpVectors(start, end, t);
  });
  return (
    <group>
      <Line points={[start, end]} color={color} lineWidth={0.5 + mag * 2.5} transparent opacity={0.5} />
      <mesh ref={dot}>
        <sphereGeometry args={[0.06 + mag * 0.06, 10, 10]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

function Aggregator() {
  const view = useStore((s) => s.predictionView);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      const s = 1 + 0.06 * Math.sin(clock.elapsedTime * 3);
      ref.current.scale.set(s, s, s);
    }
  });
  const sum = view ? view.clauses.reduce((a, c) => a + c.contribution, 0) : 0;
  return (
    <group position={AGG.toArray()}>
      <mesh ref={ref}>
        <icosahedronGeometry args={[0.5, 1]} />
        <meshStandardMaterial color={COLORS.best} emissive={COLORS.best} emissiveIntensity={1.0} roughness={0.2} />
      </mesh>
      <Label position={[0, 1.0, 0]} title="Σ aggregate" subtitle={view ? `votes → ${sum >= 0 ? '+' : ''}${sum.toFixed(1)}` : ''} accent={COLORS.best} size={0.62} />
    </group>
  );
}
