import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../store/useStore';
import { COLORS, STATION } from '../theme';
import { Label } from './Label';
import { Platform } from './DataStation';
import type { Agent } from '../ml/optimizers/types';

const S = 9; // plane size (search space extent)
const H = 3.6; // max fitness height

function toLocal(pos: number[], fitnessNorm: number): [number, number, number] {
  return [(pos[0] - 0.5) * S, 0.4 + fitnessNorm * H, (pos[1] - 0.5) * S];
}

const roleColor: Record<Agent['role'], string> = {
  normal: COLORS.structure,
  alpha: COLORS.best,
  beta: COLORS.positive,
  delta: COLORS.agent,
  best: COLORS.best,
  trial: COLORS.negative,
  sample: COLORS.agent,
};

/** The metaheuristic fitness landscape with flying candidate agents. */
export function SearchSpace() {
  const snapshot = useStore((s) => s.snapshot);
  const optimizerKey = useStore((s) => s.optimizerKey);

  const { agents, fmin, fspan, best } = useMemo(() => {
    if (!snapshot) return { agents: [] as Agent[], fmin: 0, fspan: 1, best: null };
    const fits = snapshot.agents.map((a) => a.fitness).concat(snapshot.best.fitness);
    const lo = Math.min(...fits);
    const hi = Math.max(...fits);
    return {
      agents: snapshot.agents,
      fmin: lo,
      fspan: hi - lo || 1,
      best: snapshot.best,
    };
  }, [snapshot]);

  const bestNorm = best ? (best.fitness - fmin) / fspan : 0;
  const bestLocal = best ? toLocal(best.position, bestNorm) : ([0, 0.4, 0] as [number, number, number]);

  return (
    <group position={STATION.search}>
      <Platform radius={7} color={COLORS.agent} />
      <Label position={[0, 5.6, 0]} title="Search Space" subtitle="metaheuristic hyperparameter search" accent={COLORS.agent} />

      <Grid />
      <Label position={[S / 2 + 0.8, 0.2, 0]} title="clauses →" accent={COLORS.textDim} size={0.6} />
      <Label position={[0, 0.2, S / 2 + 0.8]} title="T →" accent={COLORS.textDim} size={0.6} />
      <Label position={[-S / 2 - 0.6, H + 0.6, -S / 2 - 0.6]} title="↑ fitness" accent={COLORS.textDim} size={0.6} />

      {agents.map((a) => {
        const fn = (a.fitness - fmin) / fspan;
        const target = toLocal(a.position, fn);
        const isLeader = a.role !== 'normal';
        return (
          <AgentNode
            key={a.id}
            target={target}
            color={a.role === 'normal' ? mixColor(fn) : roleColor[a.role]}
            scale={a.role === 'best' || a.role === 'alpha' ? 0.34 : isLeader ? 0.26 : 0.2}
            emissive={isLeader ? 1.1 : 0.5 + 0.6 * fn}
          />
        );
      })}

      {/* best-candidate beacon */}
      {best && <Beacon position={bestLocal} />}

      <AlgoFlourish optimizerKey={optimizerKey} bestLocal={bestLocal} />
    </group>
  );
}

/** Slate → green colour ramp for fitness. */
function mixColor(t: number): string {
  const a = new THREE.Color(COLORS.structure);
  const b = new THREE.Color(COLORS.best);
  return a.lerp(b, Math.max(0, Math.min(1, t))).getStyle();
}

function AgentNode({
  target,
  color,
  scale,
  emissive,
}: {
  target: [number, number, number];
  color: string;
  scale: number;
  emissive: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const stem = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!ref.current) return;
    ref.current.position.lerp(new THREE.Vector3(...target), 0.12);
    const y = ref.current.position.y;
    if (stem.current) {
      stem.current.scale.y = Math.max(0.001, y);
      stem.current.position.y = -y / 2;
    }
  });
  return (
    <group ref={ref} position={target}>
      <mesh scale={scale}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissive} roughness={0.3} />
      </mesh>
      <mesh ref={stem} position={[0, -target[1] / 2, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 1, 6]} />
        <meshBasicMaterial color={color} transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

function Beacon({ position }: { position: [number, number, number] }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const s = 0.5 + 0.35 * (1 + Math.sin(clock.elapsedTime * 3));
    ring.current.scale.set(s, s, s);
    (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.5 - 0.18 * s;
  });
  return (
    <group position={position}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.5, 0.62, 32]} />
        <meshBasicMaterial color={COLORS.best} transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** Per-algorithm visual flourish to give each optimiser a personality. */
function AlgoFlourish({
  optimizerKey,
  bestLocal,
}: {
  optimizerKey: string;
  bestLocal: [number, number, number];
}) {
  const snapshot = useStore((s) => s.snapshot);
  const spiral = useRef<THREE.Group>(null);
  const dome = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (spiral.current) spiral.current.rotation.y = clock.elapsedTime * 1.2;
    if (dome.current && snapshot) {
      const u = snapshot.meta.uncertainty ?? 0.3;
      const s = 1 + u * 4;
      dome.current.scale.set(s, s * 0.6, s);
    }
  });

  if (optimizerKey === 'whale') {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 80; i++) {
      const t = i / 80;
      const ang = t * Math.PI * 6;
      const r = 2.4 * (1 - t);
      pts.push(new THREE.Vector3(Math.cos(ang) * r, 0.4 + t * 1.5, Math.sin(ang) * r));
    }
    return (
      <group ref={spiral} position={[bestLocal[0], 0, bestLocal[2]]}>
        <Line points={pts} color={COLORS.positive} lineWidth={1} transparent opacity={0.4} />
      </group>
    );
  }

  if (optimizerKey === 'bayesian') {
    return (
      <mesh ref={dome} position={[0, 0.4, 0]}>
        <sphereGeometry args={[1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial color={COLORS.agent} transparent opacity={0.08} side={THREE.DoubleSide} />
      </mesh>
    );
  }

  if (optimizerKey === 'sa' && snapshot) {
    const r = (snapshot.meta.radius ?? 0.3) * S;
    const temp = snapshot.meta.temperature ?? 0;
    const color = new THREE.Color(COLORS.error).lerp(new THREE.Color(COLORS.positive), 1 - temp);
    return (
      <mesh position={[bestLocal[0], 0.45, bestLocal[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[Math.max(0.1, r - 0.08), r, 48]} />
        <meshBasicMaterial color={color} transparent opacity={0.3} side={THREE.DoubleSide} />
      </mesh>
    );
  }

  if (optimizerKey === 'gwo' && snapshot) {
    const leaders = snapshot.agents.filter((a) => a.role !== 'normal').slice(0, 3);
    const fits = snapshot.agents.map((a) => a.fitness);
    const lo = Math.min(...fits);
    const span = Math.max(...fits) - lo || 1;
    return (
      <group>
        {leaders.map((l, i) => {
          const fn = (l.fitness - lo) / span;
          const p = toLocal(l.position, fn);
          return (
            <Line
              key={i}
              points={[new THREE.Vector3(p[0], p[1], p[2]), new THREE.Vector3(bestLocal[0], bestLocal[1], bestLocal[2])]}
              color={COLORS.agent}
              lineWidth={1}
              transparent
              opacity={0.25}
            />
          );
        })}
      </group>
    );
  }

  return null;
}

function Grid() {
  const lines = useMemo(() => {
    const segs: THREE.Vector3[][] = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const t = (i / n - 0.5) * S;
      segs.push([new THREE.Vector3(-S / 2, 0.01, t), new THREE.Vector3(S / 2, 0.01, t)]);
      segs.push([new THREE.Vector3(t, 0.01, -S / 2), new THREE.Vector3(t, 0.01, S / 2)]);
    }
    return segs;
  }, []);
  return (
    <group>
      {lines.map((p, i) => (
        <Line key={i} points={p} color={COLORS.agent} lineWidth={0.6} transparent opacity={0.12} />
      ))}
    </group>
  );
}
