import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Texto 3D "billboard" via sprite de canvas — sem fontes async (troika).
// drei `<Text>` suspende para sempre quando font ficaria indefinida
// (troika emite defaultFontURL=null → Promise nunca resolve → o Suspense
// do canvas nunca desenha nada). Sprites desenham logo e são super leves.
function makeTextSprite(text, { fill = '#ffffff', glow = '#9fd4f2', size = 512 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glow;
  ctx.shadowBlur = 18;
  ctx.fillStyle = fill;
  ctx.font = `700 ${Math.round(size * 0.12)}px Inter, system-ui, sans-serif`;
  ctx.fillText(text, size / 2, size / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  return new THREE.Sprite(material);
}

/* ------------------------------------------------------------------
 * Cena 3D "cold data stream":
 *  - HUD holográfico central (anel + medidor de temperatura + feed)
 *  - fragmentos de gelo a orbitar (instâncias) + neve/partículas (Sparkles)
 *  - luz fria azulada e brilho de gelo
 *
 *  Feito para ser leve: sem post-processing, instâncias para os shards,
 *  dpr limitado no Canvas e animação parada com "prefers-reduced-motion".
 * ------------------------------------------------------------------ */

const COLD_BLUE = '#9fd4f2';
const COLD_GLOW = '#cfe8f5';

// Nº de pontos do "feed" de leituras de sensor que sobe pelo anel interior
const FEED_POINTS = 16;
// Nº de fragmentos de gelo a orbitar
const SHARD_COUNT = 34;

export default function ThreeScene() {
  const ringRef = useRef(null); // anel exterior (bússola)
  const ringInnerRef = useRef(null); // anel holográfico interior
  const feedRef = useRef(null); // pontos do "feed" do sensor
  const groupRef = useRef(null); // grupo global (leve balanço)
  const shardMeshRef = useRef(null); // instâncias de gelo
  const hologramRef = useRef(null); // grupo dos sprites (bobagem tipo <Float>)

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const ringGeom = useMemo(() => new THREE.TorusGeometry(2.4, 0.02, 12, 120), []);
  const ringInnerGeom = useMemo(() => new THREE.TorusGeometry(1.15, 0.012, 12, 90), []);

  // Geometria do fragmento de gelo (partilhada entre instâncias)
  const shardGeometry = useMemo(() => new THREE.IcosahedronGeometry(0.12, 0), []);
  const shardMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: COLD_BLUE,
        transparent: true,
        opacity: 0.35,
        roughness: 0.2,
        metalness: 0.1,
        emissive: new THREE.Color('#2b6f9e'),
        emissiveIntensity: 0.25,
      }),
    []
  );

  // Velocidades/grupos dos shards (constantes)
  const shardParams = useMemo(() => {
    const params = [];
    for (let i = 0; i < SHARD_COUNT; i++) {
      params.push({
        speed: 0.1 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
        bob: Math.random() * 6,
        baseScale: 0.7 + Math.random() * 0.8,
      });
    }
    return params;
  }, []);

  // Posições iniciais dos pontos do feed (dispostos pelo anel interior)
  const feedPoints = useMemo(() => {
    const pts = [];
    for (let i = 0; i < FEED_POINTS; i++) {
      const angle = (i / FEED_POINTS) * Math.PI * 2;
      pts.push([Math.cos(angle) * 1.15, 0, Math.sin(angle) * 1.15]);
    }
    return pts;
  }, []);

  // Texto holográfico central como sprites (ver makeTextSprite) — criados uma vez.
  const hologramSprites = useMemo(() => {
    return [
      {
        name: 'temp',
        sprite: makeTextSprite('−18.2°C', { fill: '#ffffff', glow: '#9fd4f2' }),
        position: [0, 0.55, 0.25],
      },
      {
        name: 'haccp',
        sprite: makeTextSprite('CONFORME HACCP', { fill: '#9fd4f2', glow: '#2b6f9e', size: 512 }),
        position: [0, -0.42, 0.25],
      },
    ];
  }, []);

  // Posições da "neve" (nuvem de pontos 3D) — substitui <Sparkles> do drei.
  const snowPositions = useMemo(() => {
    const COUNT = 90;
    const arr = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 8;      // x
      arr[i * 3 + 1] = (Math.random() - 0.5) * 5;  // y
      arr[i * 3 + 2] = (Math.random() - 0.5) * 8;  // z
    }
    return arr;
  }, []);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();
    const dummy = new THREE.Object3D();

    // Anel exterior gira lentamente
    if (ringRef.current) ringRef.current.rotation.z = t * 0.15;

    // Anel interior tem um leve balanço + rotação
    if (ringInnerRef.current) {
      ringInnerRef.current.rotation.x = Math.sin(t * 0.3) * 0.1;
      ringInnerRef.current.rotation.y = t * 0.22;
    }

    // "Feed" do sensor gira pelo anel interior
    if (feedRef.current) feedRef.current.rotation.y = t * 0.6;

    // Grupo global: rotação suave 360°
    if (groupRef.current) groupRef.current.rotation.y = t * 0.05;

    // Holograma: deriva vertical + leve rotação (substitui <Float> do drei)
    if (hologramRef.current) {
      hologramRef.current.position.y = Math.sin(t * 0.75) * 0.18;
      hologramRef.current.rotation.y = Math.sin(t * 0.35) * 0.25;
    }

    // Fragmentos de gelo: orbitam o centro com deriva vertical e escala pulsante
    const mesh = shardMeshRef.current;
    if (mesh) {
      for (let i = 0; i < SHARD_COUNT; i++) {
        const p = shardParams[i];
        const angle = t * p.speed + p.phase;
        const radius = 3.4 + Math.sin(i * 1.7 + t * 0.4) * 0.7;
        dummy.position.set(
          Math.cos(angle) * radius,
          Math.sin(i + p.bob * t) * 0.8,
          Math.sin(angle) * radius
        );
        dummy.scale.setScalar(p.baseScale * (1 + Math.sin(i * 3 + t * 0.5) * 0.25));
        dummy.rotation.set(t * 0.4 + i, t * 0.3, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Luzes frias de gelo */}
      <ambientLight intensity={0.5} color="#cfe8f5" />
      <pointLight position={[2, 3, 4]} intensity={1.1} color="#9fd4f2" />
      <pointLight position={[-3, -2, -4]} intensity={0.6} color="#2b6f9e" />
      <directionalLight position={[4, 5, 6]} intensity={0.7} color="#ffffff" />

      {/* Anel exterior da bússola */}
      <mesh ref={ringRef} geometry={ringGeom}>
        <meshStandardMaterial
          color={COLD_BLUE}
          emissive="#2b6f9e"
          emissiveIntensity={0.5}
          transparent
          opacity={0.75}
        />
      </mesh>

      {/* Anel holográfico interior */}
      <mesh ref={ringInnerRef} geometry={ringInnerGeom}>
        <meshStandardMaterial
          color="#dff1fb"
          emissive={COLD_GLOW}
          emissiveIntensity={0.8}
          transparent
          opacity={0.7}
        />
      </mesh>

      {/* Feed do sensor: pontos de luz a subir pelo anel */}
      <group ref={feedRef}>
        {feedPoints.map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[0.05, 8, 8]} />
            <meshBasicMaterial color={COLD_GLOW} transparent opacity={0.8} />
          </mesh>
        ))}
      </group>

      {/* Holograma central com a leitura de temperatura (sprites, sem fontes async).
          "Float" do drei substituído por deriva manual no useFrame (hologramRef). */}
      <group ref={hologramRef}>
        {hologramSprites.map((s) => (
          <primitive key={s.name} object={s.sprite} position={s.position} />
        ))}
      </group>

      {/* Gelo no chão: plano translúcido */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.9, 0]}>
        <circleGeometry args={[3.6, 40]} />
        <meshStandardMaterial color="#bcdff2" transparent opacity={0.25} roughness={0.9} />
      </mesh>

      {/* Neve / partículas de deriva (points, sem drei) */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[snowPositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.045}
          color={COLD_GLOW}
          transparent
          opacity={0.7}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Fragmentos de gelo instanciados */}
      <instancedMesh
        ref={shardMeshRef}
        args={[shardGeometry, shardMaterial, SHARD_COUNT]}
        frustumCulled={false}
      />
    </group>
  );
}