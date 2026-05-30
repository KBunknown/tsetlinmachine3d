import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { COLORS, STATION } from '../theme';

/** Faint flow lines linking the stations in pipeline order, with travelling dots. */
export function Pipeline({ active }: { active: boolean }) {
  const segments = useMemo(
    () => [
      [STATION.data, STATION.search],
      [STATION.search, STATION.clauses],
      [STATION.clauses, STATION.prediction],
    ] as [number, number, number][][],
    [],
  );

  return (
    <group>
      {segments.map((seg, i) => (
        <FlowSegment key={i} a={seg[0]} b={seg[1]} active={active} phase={i * 0.33} />
      ))}
    </group>
  );
}

function FlowSegment({
  a,
  b,
  active,
  phase,
}: {
  a: [number, number, number];
  b: [number, number, number];
  active: boolean;
  phase: number;
}) {
  const dot = useRef<THREE.Mesh>(null);
  const start = useMemo(() => new THREE.Vector3(a[0], 0.4, a[2]), [a]);
  const end = useMemo(() => new THREE.Vector3(b[0], 0.4, b[2]), [b]);

  useFrame(({ clock }) => {
    if (!dot.current) return;
    const t = ((clock.elapsedTime * 0.25 + phase) % 1);
    dot.current.position.lerpVectors(start, end, t);
    const mat = dot.current.material as THREE.MeshBasicMaterial;
    mat.opacity = active ? 0.9 : 0.25;
  });

  return (
    <group>
      <Line
        points={[start, end]}
        color={COLORS.structure}
        lineWidth={1}
        transparent
        opacity={0.35}
        dashed
        dashSize={0.3}
        gapSize={0.25}
      />
      <mesh ref={dot}>
        <sphereGeometry args={[0.12, 12, 12]} />
        <meshBasicMaterial color={COLORS.positive} transparent opacity={0.6} />
      </mesh>
    </group>
  );
}
