import { Html } from '@react-three/drei';
import { COLORS } from '../theme';

/**
 * A crisp DOM label rendered in 3D space (no external font fetch, so it works
 * fully offline). Used for station titles and small annotations.
 */
export function Label({
  position,
  title,
  subtitle,
  accent = COLORS.text,
  size = 1,
}: {
  position: [number, number, number];
  title: string;
  subtitle?: string;
  accent?: string;
  size?: number;
}) {
  return (
    <Html position={position} center distanceFactor={18} pointerEvents="none" zIndexRange={[5, 0]}>
      <div style={{ textAlign: 'center', userSelect: 'none', whiteSpace: 'nowrap' }}>
        <div
          style={{
            fontFamily: 'Inter, system-ui, sans-serif',
            fontWeight: 600,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            fontSize: `${13 * size}px`,
            color: accent,
            textShadow: `0 0 18px ${accent}99`,
          }}
        >
          {title}
        </div>
        {subtitle && (
          <div
            style={{
              marginTop: 3,
              fontFamily: 'Inter, system-ui, sans-serif',
              fontSize: `${9.5 * size}px`,
              letterSpacing: '0.04em',
              color: COLORS.textDim,
            }}
          >
            {subtitle}
          </div>
        )}
      </div>
    </Html>
  );
}
