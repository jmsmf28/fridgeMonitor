import { useMemo, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import ThreeScene from './ThreeScene';

// Deteta se o browser tem WebGL (para fallback estático se não tiver).
function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export default function Landing3D() {
  const webgl = useMemo(supportsWebGL, []);

  if (!webgl) return null; // hero estático (gradiente) fica visível

  return (
    <div className="lp-hero-canvas" aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0.8, 9], fov: 45 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true }}
      >
        <Suspense fallback={null}>
          <ThreeScene />
        </Suspense>
      </Canvas>
    </div>
  );
}