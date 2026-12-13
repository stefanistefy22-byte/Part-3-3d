import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import { random } from 'remotion';
import {
  textTex, sidingTex, brickTex, shingleTex, clayTileTex, paverTex, grassTex, asphaltTex, leafTex, barkTex, skyTex,
} from './textures';

export type TimeOfDay = 'day' | 'golden' | 'dusk' | 'night';
type V3 = [number, number, number];

// ---------------------------------------------------------------------------
// LIGHT PRESETS – tuned against the reference stills.
//  day    : saturated blue gradient sky, warm-white sun, crisp shadows
//  golden : pastel peach → lavender sky, long warm shadows (reference "party" shots)
//  dusk   : pink/purple horizon, low sun, lamps starting to glow
//  night  : NAVY (never black) sky + stars + flat white moon, readable blue ambient,
//           warm yellow windows / string lights. Characters must stay readable.
// ---------------------------------------------------------------------------
export const LIGHT: Record<TimeOfDay, {
  sky: [string, string, string]; fog: string; hemi: [string, string, number]; warm: [string, number];
  sun: string; sunI: number; sunDir: V3; windows: number; exposure: number;
}> = {
  day: { sky: ['#1a5fd6', '#4a92ec', '#b9dcff'], fog: '#b6d6f6', hemi: ['#eaf3ff', '#a3ad72', 1.55], warm: ['#fff2dc', 0.3], sun: '#fff3df', sunI: 3.3, sunDir: [22, 40, 18], windows: 0, exposure: 1.12 },
  golden: { sky: ['#6f95e2', '#e9b2c6', '#ffd0a0'], fog: '#f1c3b0', hemi: ['#ffe8d6', '#8c7768', 1.4], warm: ['#ffd4a8', 0.35], sun: '#ffc48a', sunI: 2.9, sunDir: [40, 16, -10], windows: 0.3, exposure: 1.12 },
  dusk: { sky: ['#3a46a0', '#b47fc4', '#ffa58f'], fog: '#c595b8', hemi: ['#ead0f0', '#4a4060', 1.25], warm: ['#ffc9a0', 0.4], sun: '#ffa27a', sunI: 1.9, sunDir: [40, 9, -20], windows: 1.0, exposure: 1.12 },
  night: { sky: ['#0d1a48', '#1f3274', '#3b5194'], fog: '#25366a', hemi: ['#a3b7f7', '#3a3858', 1.9], warm: ['#ffcf9a', 0.5], sun: '#c3d1ff', sunI: 1.4, sunDir: [-20, 30, 15], windows: 1.8, exposure: 1.15 },
};

export const SkyAndLight: React.FC<{ tod: TimeOfDay; focus?: V3; shadowSize?: number; sunDir?: V3 }> = ({ tod, focus = [0, 0, 0], shadowSize = 30, sunDir }) => {
  const L = { ...LIGHT[tod], sunDir: sunDir ?? LIGHT[tod].sunDir };
  const sky = useMemo(() => skyTex(...L.sky), [L]);
  const stars = useMemo(() => {
    const p = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) {
      const th = random(`st${i}`) * Math.PI * 2, ph = 0.08 + random(`sp${i}`) * 1.2;
      p[i * 3] = Math.cos(th) * Math.cos(ph) * 2200; p[i * 3 + 1] = Math.sin(ph) * 2200; p[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * 2200;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g;
  }, []);
  const dl = Math.hypot(...L.sunDir), k = 150 / dl; // sun placed 150 units from focus along its direction
  const sunPos: V3 = [focus[0] + L.sunDir[0] * k, focus[1] + L.sunDir[1] * k, focus[2] + L.sunDir[2] * k];
  return (
    <>
      <fog attach="fog" args={[L.fog, 220, 1500]} />
      <mesh>
        <sphereGeometry args={[2400, 32, 16]} />
        <meshBasicMaterial map={sky ?? undefined} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      {tod === 'night' && (
        <>
          <points geometry={stars}><pointsMaterial color="#ffffff" size={8} sizeAttenuation fog={false} transparent opacity={0.85} /></points>
          {/* flat white disc moon, exactly like the reference */}
          <mesh position={[-700, 950, -1600]}><sphereGeometry args={[75, 32, 16]} /><meshBasicMaterial color="#ffffff" fog={false} /></mesh>
        </>
      )}
      <hemisphereLight args={[L.hemi[0], L.hemi[1], L.hemi[2]]} />
      {/* warm fill keeps skin tones warm (otherwise blue light turns yellow skin grey = 'pucat') */}
      <ambientLight color={L.warm[0]} intensity={L.warm[1]} />
      <directionalLight
        position={sunPos} intensity={L.sunI} color={L.sun} castShadow
        shadow-mapSize={[2048, 2048]} shadow-radius={2} shadow-bias={-0.0004} shadow-normalBias={Math.max(0.04, shadowSize * 0.0016)}
        shadow-camera-left={-shadowSize} shadow-camera-right={shadowSize} shadow-camera-top={shadowSize} shadow-camera-bottom={-shadowSize}
        shadow-camera-near={1} shadow-camera-far={400}
      >
        <object3D attach="target" position={focus} />
      </directionalLight>
    </>
  );
};

// ---------------------------------------------------------------------------
// HOUSE – two-storey suburban house: textured siding/brick, gable shingle roof,
// white trim, white-framed windows with dark shutters, chimney, door, garage.
// ---------------------------------------------------------------------------
export interface HouseSpec { wall: 'siding' | 'brick'; color: string; roof: 'shingle' | 'clay'; roofColor?: string; shutter: string; garage?: boolean; floors?: 1 | 2 }

const Window: React.FC<{ p: V3; shutter: string; glow: number; ry?: number }> = ({ p, shutter, glow, ry = 0 }) => (
  <group position={p} rotation={[0, ry, 0]}>
    <mesh position={[0, 0, 0.02]}><boxGeometry args={[1.5, 1.9, 0.12]} /><meshStandardMaterial color="#f4f4f2" roughness={0.6} /></mesh>
    <mesh position={[0, 0, 0.09]}><planeGeometry args={[1.22, 1.62]} /><meshStandardMaterial color={glow > 0 ? '#ffd27a' : '#2c3a52'} emissive="#ffc964" emissiveIntensity={glow} roughness={0.15} metalness={0.3} /></mesh>
    <mesh position={[0, 0, 0.1]}><boxGeometry args={[0.08, 1.62, 0.04]} /><meshStandardMaterial color="#f4f4f2" /></mesh>
    <mesh position={[0, 0, 0.1]}><boxGeometry args={[1.22, 0.08, 0.04]} /><meshStandardMaterial color="#f4f4f2" /></mesh>
    {[-1, 1].map((s) => <mesh key={s} position={[s * 1.05, 0, 0.04]}><boxGeometry args={[0.5, 1.9, 0.08]} /><meshStandardMaterial color={shutter} roughness={0.6} /></mesh>)}
  </group>
);

export const House: React.FC<{ spec: HouseSpec; position: V3; rotationY?: number; glow?: number }> = ({ spec, position, rotationY = 0, glow = 0 }) => {
  const W = 10, D = 8, fl = spec.floors ?? 2, H = fl * 3.4 + 0.4, RH = 3.6;
  const wallTex = useMemo(() => (spec.wall === 'brick' ? brickTex(spec.color, [3, 2]) : sidingTex(spec.color, [3, 2])), [spec]);
  const roofTex = useMemo(() => (spec.roof === 'clay' ? clayTileTex([4, 3]) : shingleTex(spec.roofColor ?? '#5a4a44', [4, 3])), [spec]);
  const gable = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-D / 2, 0); s.lineTo(D / 2, 0); s.lineTo(0, RH); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: false });
  }, []);
  const slope = Math.hypot(D / 2 + 0.7, RH), ang = Math.atan2(RH, D / 2 + 0.7);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* foundation */}
      <mesh position={[0, 0.2, 0]} receiveShadow><boxGeometry args={[W + 0.3, 0.4, D + 0.3]} /><meshStandardMaterial color="#a7a39a" roughness={0.9} /></mesh>
      <mesh position={[0, H / 2 + 0.2, 0]} castShadow receiveShadow><boxGeometry args={[W, H, D]} /><meshStandardMaterial map={wallTex ?? undefined} roughness={0.8} /></mesh>
      {/* corner trim */}
      {[-1, 1].map((sx) => [-1, 1].map((sz) => <mesh key={`${sx}${sz}`} position={[sx * W / 2, H / 2 + 0.2, sz * D / 2]}><boxGeometry args={[0.3, H, 0.3]} /><meshStandardMaterial color="#f2f2ef" /></mesh>))}
      {/* gable + roof */}
      <mesh geometry={gable} position={[W / 2, H + 0.2, 0]} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow><meshStandardMaterial map={wallTex ?? undefined} roughness={0.8} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, H + 0.2 + RH / 2 - 0.05, s * (D / 4 + 0.17)]} rotation={[s * ang, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[W + 1.2, 0.25, slope]} /><meshStandardMaterial map={roofTex ?? undefined} roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[W / 2 - 2, H + RH - 0.2, -1.2]} castShadow><boxGeometry args={[1.1, 2.6, 1.1]} /><meshStandardMaterial map={brickTex('#9a4a36', [0.5, 1]) ?? undefined} /></mesh>
      {/* front windows (front = +z) */}
      {Array.from({ length: fl }).map((_, f) => [-3, 0, 3].map((x) => (
        (f === 0 && x === 0) ? null : <Window key={`${f}${x}`} p={[x, 1.9 + f * 3.4, D / 2]} shutter={spec.shutter} glow={glow * (random(`w${position[0]}${f}${x}`) > 0.35 ? 1 : 0)} />
      )))}
      {/* door + step */}
      <mesh position={[0, 1.45, D / 2 + 0.06]}><boxGeometry args={[1.4, 2.5, 0.12]} /><meshStandardMaterial color={spec.shutter} roughness={0.5} /></mesh>
      <mesh position={[0, 1.45, D / 2 + 0.03]}><boxGeometry args={[1.75, 2.8, 0.06]} /><meshStandardMaterial color="#f2f2ef" /></mesh>
      <mesh position={[0, 0.15, D / 2 + 0.7]} receiveShadow castShadow><boxGeometry args={[2.6, 0.3, 1.2]} /><meshStandardMaterial color="#cfcac0" /></mesh>
      {spec.garage && (
        <group position={[W / 2 + 3, 0, 0.5]}>
          <mesh position={[0, 1.9, 0]} castShadow receiveShadow><boxGeometry args={[6, 3.8, 7]} /><meshStandardMaterial map={wallTex ?? undefined} /></mesh>
          <mesh position={[0, 1.6, 3.52]}><boxGeometry args={[4.4, 3, 0.05]} /><meshStandardMaterial color="#f1f1ee" roughness={0.5} /></mesh>
          {[0.6, 1.3, 2.0, 2.7].map((y) => <mesh key={y} position={[0, y, 3.56]}><boxGeometry args={[4.3, 0.05, 0.02]} /><meshStandardMaterial color="#c9c9c4" /></mesh>)}
          <mesh position={[0, 3.9, 0]} castShadow><boxGeometry args={[6.4, 0.3, 7.4]} /><meshStandardMaterial map={roofTex ?? undefined} /></mesh>
        </group>
      )}
    </group>
  );
};

export const Tree: React.FC<{ position: V3; s?: number; color?: string }> = ({ position, s = 1, color = '#3f7d2b' }) => {
  const lt = useMemo(() => leafTex(color, [2, 2]), [color]);
  const bt = useMemo(() => barkTex([1, 2]), []);
  const seed = position[0] * 13 + position[2] * 7;
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 2.2, 0]} castShadow><cylinderGeometry args={[0.28, 0.4, 4.4, 10]} /><meshStandardMaterial map={bt ?? undefined} roughness={0.9} /></mesh>
      {Array.from({ length: 7 }).map((_, i) => {
        const a = random(`ta${seed}${i}`) * Math.PI * 2, r = i === 0 ? 0 : 1.1 + random(`tr${seed}${i}`) * 0.6;
        const sz = i === 0 ? 2.1 : 1.3 + random(`ts${seed}${i}`) * 0.5;
        return <mesh key={i} position={[Math.cos(a) * r, 5.2 + (i === 0 ? 0.6 : random(`ty${seed}${i}`) * 1.4 - 0.4), Math.sin(a) * r]} castShadow receiveShadow>
          <icosahedronGeometry args={[sz, 1]} /><meshStandardMaterial map={lt ?? undefined} roughness={0.85} flatShading />
        </mesh>;
      })}
    </group>
  );
};

export const Bush: React.FC<{ position: V3; s?: number }> = ({ position, s = 1 }) => {
  const lt = useMemo(() => leafTex('#2f6b26', [1, 1]), []);
  return <mesh position={[position[0], position[1] + 0.6 * s, position[2]]} scale={[1.3 * s, 0.85 * s, 1.1 * s]} castShadow receiveShadow><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial map={lt ?? undefined} roughness={0.9} /></mesh>;
};

export const StreetLamp: React.FC<{ position: V3; on: boolean }> = ({ position, on }) => (
  <group position={position}>
    <mesh position={[0, 3, 0]} castShadow><cylinderGeometry args={[0.1, 0.16, 6, 10]} /><meshStandardMaterial color="#1d1f22" roughness={0.4} metalness={0.4} /></mesh>
    <mesh position={[0, 6.3, 0]}><boxGeometry args={[0.55, 0.8, 0.55]} /><meshStandardMaterial color={on ? '#fff1c4' : '#e6e0c8'} emissive="#ffd77a" emissiveIntensity={on ? 2.2 : 0} /></mesh>
    <mesh position={[0, 6.8, 0]}><coneGeometry args={[0.5, 0.35, 4]} /><meshStandardMaterial color="#1d1f22" /></mesh>
    {on && <pointLight position={[0, 5.8, 0]} color="#ffcf7a" intensity={18} distance={14} decay={2} />}
  </group>
);

export const Car: React.FC<{ position: V3; color: string; rotationY?: number }> = ({ position, color, rotationY = 0 }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <RoundedBox args={[2.3, 1.0, 4.6]} radius={0.18} position={[0, 0.85, 0]} castShadow receiveShadow><meshStandardMaterial color={color} roughness={0.3} metalness={0.15} /></RoundedBox>
    <RoundedBox args={[2.0, 0.85, 2.4]} radius={0.15} position={[0, 1.65, -0.2]} castShadow><meshStandardMaterial color={color} roughness={0.3} /></RoundedBox>
    <mesh position={[0, 1.65, 1.0]} rotation={[-0.35, 0, 0]}><planeGeometry args={[1.8, 0.75]} /><meshStandardMaterial color="#26303d" roughness={0.1} metalness={0.5} /></mesh>
    {[[-1.1, 1.5], [1.1, 1.5], [-1.1, -1.5], [1.1, -1.5]].map(([x, z], i) => (
      <mesh key={i} position={[x, 0.42, z]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.42, 0.42, 0.32, 18]} /><meshStandardMaterial color="#151515" roughness={0.8} /></mesh>
    ))}
    <mesh position={[0, 0.9, 2.31]}><boxGeometry args={[1.8, 0.25, 0.02]} /><meshStandardMaterial color="#f2f2f2" emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
  </group>
);

/** Triangle pennant string (bunting) hung between two points – reference party/festival dressing. */
export const Bunting: React.FC<{ a: V3; b: V3; sag?: number; n?: number }> = ({ a, b, sag = 1, n = 16 }) => {
  const cols = ['#e84a5f', '#f6a23a', '#f4d03f', '#4cc26a', '#3fa7e0', '#8e5cd9', '#ff7ab6'];
  const geo = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-0.32, 0); s.lineTo(0.32, 0); s.lineTo(0, -0.7); s.closePath(); return new THREE.ShapeGeometry(s); }, []);
  return (
    <group>
      {Array.from({ length: n }).map((_, i) => {
        const k = (i + 0.5) / n; const p: V3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k];
        return <mesh key={i} geometry={geo} position={p} rotation={[0, Math.atan2(b[0] - a[0], b[2] - a[2]) + Math.PI / 2, 0]}><meshStandardMaterial color={cols[i % cols.length]} side={THREE.DoubleSide} roughness={0.7} /></mesh>;
      })}
    </group>
  );
};

/** String of round white bulbs (night party lights). */
export const StringLights: React.FC<{ a: V3; b: V3; sag?: number; n?: number; on?: boolean }> = ({ a, b, sag = 0.8, n = 14, on = true }) => (
  <group>{Array.from({ length: n }).map((_, i) => {
    const k = (i + 0.5) / n; return <mesh key={i} position={[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k]}>
      <sphereGeometry args={[0.16, 12, 10]} /><meshStandardMaterial color="#fffbe8" emissive="#fff2c2" emissiveIntensity={on ? 2.5 : 0.2} />
    </mesh>;
  })}</group>
);


// ---------------- street props (make every frame feel lived-in) ----------------
export const Mailbox: React.FC<{ position: V3; ry?: number; color?: string }> = ({ position, ry = 0, color = '#2f5fbf' }) => (
  <group position={position} rotation={[0, ry, 0]}>
    <mesh position={[0, 0.7, 0]} castShadow><boxGeometry args={[0.15, 1.4, 0.15]} /><meshStandardMaterial color="#6b4a2f" /></mesh>
    <RoundedBox args={[0.55, 0.5, 0.9]} radius={0.12} position={[0, 1.55, 0]} castShadow><meshStandardMaterial color={color} roughness={0.4} /></RoundedBox>
    <mesh position={[0.3, 1.7, -0.2]}><boxGeometry args={[0.04, 0.35, 0.12]} /><meshStandardMaterial color="#e33b3b" /></mesh>
  </group>
);
export const Hydrant: React.FC<{ position: V3 }> = ({ position }) => (
  <group position={position}>
    <mesh position={[0, 0.45, 0]} castShadow><cylinderGeometry args={[0.22, 0.26, 0.9, 14]} /><meshStandardMaterial color="#e2312f" roughness={0.35} /></mesh>
    <mesh position={[0, 0.95, 0]} castShadow><sphereGeometry args={[0.24, 14, 10]} /><meshStandardMaterial color="#e2312f" roughness={0.35} /></mesh>
    <mesh position={[0, 0.6, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.09, 0.09, 0.7, 10]} /><meshStandardMaterial color="#e2312f" /></mesh>
  </group>
);
export const TrashBin: React.FC<{ position: V3; color?: string }> = ({ position, color = '#2f7d46' }) => (
  <group position={position}>
    <RoundedBox args={[0.8, 1.2, 0.8]} radius={0.08} position={[0, 0.6, 0]} castShadow><meshStandardMaterial color={color} roughness={0.5} /></RoundedBox>
    <RoundedBox args={[0.9, 0.14, 0.9]} radius={0.05} position={[0, 1.25, 0]} castShadow><meshStandardMaterial color={color} roughness={0.5} /></RoundedBox>
  </group>
);
export const FlowerBed: React.FC<{ position: V3; len?: number; ry?: number }> = ({ position, len = 6, ry = 0 }) => {
  const cols = ['#ff4f7b', '#ffd23f', '#ffffff', '#b45cff', '#ff8a2a'];
  return (
    <group position={position} rotation={[0, ry, 0]}>
      <mesh position={[0, 0.15, 0]} receiveShadow><boxGeometry args={[len, 0.3, 1]} /><meshStandardMaterial color="#5a3a24" roughness={1} /></mesh>
      {Array.from({ length: Math.floor(len * 2.5) }).map((_, i) => (
        <mesh key={i} position={[-len / 2 + 0.2 + i * 0.4, 0.42 + random(`fb${position[0]}${i}`) * 0.12, (random(`fz${position[2]}${i}`) - 0.5) * 0.6]} castShadow>
          <sphereGeometry args={[0.17, 8, 6]} /><meshStandardMaterial color={cols[i % cols.length]} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
};
/** Cluster of glossy balloons on strings (party/festival). */
export const Balloons: React.FC<{ position: V3; t?: number; n?: number }> = ({ position, t = 0, n = 5 }) => {
  const cols = ['#ff3b5c', '#2fbf5f', '#ffd23f', '#3fa7ff', '#b45cff', '#ff8a2a'];
  return (
    <group position={position}>
      {Array.from({ length: n }).map((_, i) => {
        const a = (i / n) * Math.PI * 2, sway = Math.sin(t * 0.05 + i) * 0.15;
        const p: V3 = [Math.cos(a) * 0.55 + sway, 3.2 + (i % 2) * 0.5, Math.sin(a) * 0.55];
        return (
          <group key={i}>
            <mesh position={p} scale={[1, 1.15, 1]} castShadow><sphereGeometry args={[0.45, 18, 14]} /><meshStandardMaterial color={cols[(i + Math.floor(position[0])) % cols.length]} roughness={0.2} /></mesh>
            <mesh position={[p[0] / 2, p[1] / 2 - 0.2, p[2] / 2]} rotation={[Math.atan2(p[2], p[1]) * 0.5, 0, -Math.atan2(p[0], p[1]) * 0.5]}><cylinderGeometry args={[0.012, 0.012, p[1], 4]} /><meshStandardMaterial color="#f2f2f2" /></mesh>
          </group>
        );
      })}
    </group>
  );
};


/** Single-storey storefront: big glass window, striped awning, sign board (reference "BRAIN BANK" style). */
export const Shop: React.FC<{ position: V3; rotationY?: number; name: string; color: string; awning: string; glow?: number }> = ({ position, rotationY = 0, name, color, awning, glow = 0 }) => {
  const sign = useMemo(() => textTex(`shop-${name}-${color}`, 512, 128, (ctx) => {
    ctx.fillStyle = '#fdf6e3'; ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = color; ctx.font = '900 78px Montserrat, Arial Black, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(name.toUpperCase(), 256, 68);
  }), [name, color]);
  const stripes = useMemo(() => textTex(`awn-${awning}`, 256, 32, (ctx) => { for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : awning; ctx.fillRect(i * 32, 0, 32, 32); } }), [awning]);
  const W = 10, D = 8, H = 5;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, H / 2, 0]} castShadow receiveShadow><boxGeometry args={[W, H, D]} /><meshStandardMaterial map={brickTex(color === '#ffffff' ? '#b9643f' : '#a65a42', [3, 1.5]) ?? undefined} roughness={0.8} /></mesh>
      <mesh position={[0, H / 2, 0]} scale={[1.001, 1, 1.001]}><boxGeometry args={[W, 0.01, D]} /><meshStandardMaterial color={color} /></mesh>
      {/* flat roof: cream cornice, dark tar top, a little AC unit – no blank white slab from above */}
      <mesh position={[0, H + 0.2, 0]} castShadow><boxGeometry args={[W + 0.3, 0.4, D + 0.3]} /><meshStandardMaterial color="#efe6d2" /></mesh>
      <mesh position={[0, H + 0.41, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[W - 0.3, D - 0.3]} /><meshStandardMaterial color="#5d6168" roughness={0.95} /></mesh>
      <mesh position={[-2, H + 0.85, -1.5]} castShadow><boxGeometry args={[1.6, 0.9, 1.2]} /><meshStandardMaterial color="#b8bcc2" metalness={0.3} roughness={0.5} /></mesh>
      <mesh position={[0, 1.9, D / 2 + 0.02]}><planeGeometry args={[7.6, 2.9]} /><meshStandardMaterial color={glow > 0 ? '#ffe6a8' : '#9fc6e8'} emissive="#ffd98a" emissiveIntensity={glow} roughness={0.1} metalness={0.4} /></mesh>
      <mesh position={[0, 0.25, D / 2 + 0.04]}><boxGeometry args={[7.8, 0.5, 0.1]} /><meshStandardMaterial color={color} /></mesh>
      <mesh position={[0, 4.35, D / 2 + 0.06]}><planeGeometry args={[8, 1.4]} /><meshStandardMaterial map={sign ?? undefined} emissive="#ffffff" emissiveMap={sign ?? undefined} emissiveIntensity={glow * 0.3} /></mesh>
      <mesh position={[0, 3.55, D / 2 + 0.75]} rotation={[0.45, 0, 0]} castShadow><boxGeometry args={[8.4, 0.08, 1.7]} /><meshStandardMaterial map={stripes ?? undefined} roughness={0.7} /></mesh>
    </group>
  );
};

/** Cars that actually drive along the road (deterministic from t). */
export const Traffic: React.FC<{ t: number; length: number; n?: number; keepClear?: [number, number, number][] }> = ({ t, length, n = 6, keepClear = [] }) => (
  <group>{Array.from({ length: n }).map((_, i) => {
    const dir = i % 2 ? 1 : -1, speed = 0.18 + (i % 3) * 0.05;
    const z = ((((i * 37 + t * speed) % length) + length) % length) - length / 2;
    // never drive through the hero area or right past the lens
    if (keepClear.some(([kx, kz, r]) => Math.hypot(kx - dir * 2.4, kz - dir * z) < r + 3)) return null;
    return <Car key={i} position={[dir * 2.4, 0, dir * z]} rotationY={dir > 0 ? 0 : Math.PI} color={['#c8282e', '#f2f2f2', '#2f8f4e', '#2a4fa8', '#e8c22e', '#ff7a1a'][i % 6]} />;
  })}</group>
);

export const Picket: React.FC<{ from: V3; len: number; ry?: number }> = ({ from, len, ry = 0 }) => (
  <group position={from} rotation={[0, ry, 0]}>
    {Array.from({ length: Math.floor(len / 0.6) }).map((_, i) => <mesh key={i} position={[i * 0.6, 0.65, 0]} castShadow><boxGeometry args={[0.32, 1.3, 0.08]} /><meshStandardMaterial color="#f3f3f0" roughness={0.6} /></mesh>)}
    <mesh position={[len / 2, 0.9, -0.06]}><boxGeometry args={[len, 0.14, 0.06]} /><meshStandardMaterial color="#f3f3f0" /></mesh>
  </group>
);

// ---------------------------------------------------------------------------
// SUBURB – street along Z. Road x∈[-5,5]; curbs; herringbone sidewalks x∈[5,8];
// lawns; houses at x=±17 facing the road; trees, lamps, fences, parked cars;
// rolling hills + aerial fog in the distance.
// ---------------------------------------------------------------------------
export const SHOPS: [string, string, string][] = [['Toko Roti', '#e0457b', '#e0457b'], ['Pizza', '#d7262b', '#2f9e5a'], ['Es Krim', '#3fa7e0', '#ff7ab6'], ['Mainan', '#8e5cd9', '#f2b632'], ['Kopi', '#7a4a24', '#2f9e5a'], ['Salon', '#ec4899', '#8e5cd9']];

export const HOUSES: HouseSpec[] = [
  { wall: 'siding', color: '#8c9aa6', roof: 'shingle', roofColor: '#4d4a4c', shutter: '#2b3548', garage: true },
  { wall: 'brick', color: '#a65a42', roof: 'shingle', roofColor: '#3f3a3a', shutter: '#244d2c' },
  { wall: 'siding', color: '#e9e6df', roof: 'shingle', roofColor: '#6a4b3c', shutter: '#2b3548' },
  { wall: 'siding', color: '#c9b79a', roof: 'clay', shutter: '#5a2e22', garage: true },
  { wall: 'siding', color: '#9fb2c2', roof: 'shingle', roofColor: '#57514d', shutter: '#1f2a3a' },
  { wall: 'brick', color: '#b9643f', roof: 'clay', shutter: '#f2f2ef' },
];

/**
 * busy (default true): pedestrians on both sidewalks, street props, balloons when party.
 * keepClear: [x, z, radius] spots where no extras spawn (keep the hero area free).
 */
