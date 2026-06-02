import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { COLORS } from '../theme';
import { Starfield } from './Starfield';
import { Pipeline } from './Pipeline';
import { DataStation } from './DataStation';
import { SearchSpace } from './SearchSpace';
import { ClauseChamber } from './ClauseChamber';
import { PredictionCore } from './PredictionCore';
import { useStore } from '../store/useStore';

/** The full 3D stage: a spacious observatory of linked stations. */
export function Scene() {
  const phase = useStore((s) => s.phase);
  const active = phase === 'running';

  return (
    <Canvas
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      camera={{ position: [1, 12, 25], fov: 48, near: 0.1, far: 250 }}
      dpr={[1, 2]}
    >
      <color attach="background" args={[COLORS.bgDeep]} />
      <fog attach="fog" args={[COLORS.bgDeep, 30, 95]} />

      <ambientLight intensity={0.45} />
      <directionalLight position={[10, 20, 8]} intensity={0.7} color="#bcd0ff" />
      <pointLight position={[-12, 8, 4]} intensity={40} color={COLORS.agent} distance={45} />
      <pointLight position={[14, 8, 4]} intensity={40} color={COLORS.best} distance={45} />

      <Starfield />
      <Pipeline active={active} />

      <DataStation />
      <SearchSpace />
      <ClauseChamber />
      <PredictionCore />

      <OrbitControls
        target={[1.5, 1.5, -1]}
        enablePan
        minDistance={8}
        maxDistance={60}
        maxPolarAngle={Math.PI * 0.49}
        enableDamping
        dampingFactor={0.08}
      />

      <EffectComposer>
        <Bloom
          intensity={0.85}
          luminanceThreshold={0.22}
          luminanceSmoothing={0.5}
          mipmapBlur
        />
        <Vignette eskil={false} offset={0.25} darkness={0.85} />
      </EffectComposer>
    </Canvas>
  );
}
