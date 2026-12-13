import React, { useMemo } from 'react';
import { random } from 'remotion';
import {
  SkyAndLight, TimeOfDay, LIGHT, House, Shop, Tree, Bush, StreetLamp, Car, Mailbox, Hydrant, TrashBin, FlowerBed,
  Balloons, Bunting, StringLights, Picket, HOUSES, SHOPS,
} from './Town';
import { grassTex, asphaltTex, roadTex, paverTex, sidingTex, shingleTex, textTex } from './textures';
import { Crowd } from './Crowd';

type V3 = [number, number, number];

/*
 * SCALE. Characters are 5.3 units tall (R6). The environment pieces in Town.tsx are modelled in
 * "env units" and the whole city is drawn inside <group scale={ENV}>, so 1 env unit = ENV world units.
 * With ENV = 2.6: storey ≈ 8.8, door ≈ 6.5, car ≈ 12 long × 5.2 tall, two traffic lanes + parking ≈ 26 wide,
 * sidewalk ≈ 8.3 wide, lamp ≈ 18 tall, trees ≈ 20 tall, picket fence ≈ 3.4 tall. A person reaches ~60% of a
 * storey and stands a bit taller than a car's roof, like in the reference.
 * Use the helpers below to place characters in world units.
 */
export const ENV = 2.6;
export const W = (v: number) => v * ENV;                 // env → world
export const SIDEWALK = 6.75;                            // env distance of sidewalk centre from a street's centre line
export const CURB_Y = 0.28 * ENV;                        // world height of the sidewalk top (stand characters here)
export const ROAD_HALF = 5;                              // env

// Street network (env units). Z-streets run north–south, X-streets east–west.
export const Z_STREETS = [-64, 0, 64];
export const X_STREETS = [-60, 60];
const CITY = 150;          // lots are placed within ±CITY
const ROAD_EXT = 420;      // roads continue to the horizon so traffic never pops in view
const PARK = { x0: 8, x1: 56, z0: 68, z1: 140 };   // block east of Main St, north of 2nd St

type Lot = { x: number; z: number; ry: number; street: 'z' | 'x'; side: 1 | -1; along: number; c: number; i: number };

function lots(): Lot[] {
  const out: Lot[] = [];
  let i = 0;
  const inPark = (x: number, z: number) => x > PARK.x0 - 6 && x < PARK.x1 + 6 && z > PARK.z0 - 6 && z < PARK.z1 + 6;
  for (const c of Z_STREETS) for (let a = -CITY; a <= CITY; a += 16) {
    if (X_STREETS.some((x) => Math.abs(a - x) < 24)) continue;
    for (const side of [-1, 1] as const) {
      const x = c + side * 18;
      if (inPark(x, a) || Math.abs(x) > CITY) continue;
      out.push({ x, z: a, ry: side > 0 ? -Math.PI / 2 : Math.PI / 2, street: 'z', side, along: a, c, i: i++ });
    }
  }
  for (const c of X_STREETS) for (let a = -CITY; a <= CITY; a += 16) {
    if (Z_STREETS.some((z) => Math.abs(a - z) < 26)) continue;
    for (const side of [-1, 1] as const) {
      const z = c + side * 18;
      if (inPark(a, z) || Math.abs(z) > CITY) continue;
      out.push({ x: a, z, ry: side > 0 ? Math.PI : 0, street: 'x', side, along: a, c, i: i++ });
    }
  }
  return out;
}
const LOTS = lots();

/** One straight street: asphalt, double yellow dashes, white parking edge lines, curbs, herringbone sidewalks (broken at crossings). */
const Street: React.FC<{ axis: 'z' | 'x'; c: number; cross: number[] }> = ({ axis, c, cross }) => {
  const segs: [number, number][] = [];
  const cuts = [-ROAD_EXT, ...cross.flatMap((x) => [x - ROAD_HALF - 3.3, x + ROAD_HALF + 3.3]), ROAD_EXT].sort((p, q) => p - q);
  for (let k = 0; k < cuts.length; k += 2) segs.push([cuts[k], cuts[k + 1]]);
  const rot: V3 = axis === 'z' ? [0, 0, 0] : [0, Math.PI / 2, 0];
  const pos = (along: number, across: number, y: number): V3 => (axis === 'z' ? [c + across, y, along] : [along, y, c + across]);
  return (
    <group>
      {segs.map(([a, b], k) => {
        const len = b - a, mid = (a + b) / 2;
        const asph = roadTex([1, len / 8]);
        const pav = paverTex('#9ea3a8', [1.5, len / 2]);
        return (
          <group key={k}>
            <mesh rotation={[-Math.PI / 2, 0, axis === 'z' ? 0 : Math.PI / 2]} position={pos(mid, 0, 0.02)} receiveShadow>
              <planeGeometry args={[ROAD_HALF * 2, len + (k === 0 || k === segs.length - 1 ? 0 : 0)]} /><meshStandardMaterial map={asph ?? undefined} roughness={0.9} />
            </mesh>
            {[-1, 1].map((s) => (
              <group key={s} rotation={rot} position={axis === 'z' ? [c, 0, 0] : [0, 0, c]}>
                <mesh position={axis === 'z' ? [s * 5.1, 0.15, mid] : [-s * 5.1, 0.15, -mid]} receiveShadow castShadow><boxGeometry args={[0.3, 0.3, len]} /><meshStandardMaterial color="#c8c6c0" /></mesh>
                <mesh position={axis === 'z' ? [s * SIDEWALK, 0.14, mid] : [-s * SIDEWALK, 0.14, -mid]} receiveShadow><boxGeometry args={[3.2, 0.28, len]} /><meshStandardMaterial map={pav ?? undefined} roughness={0.85} /></mesh>
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
};

/** Intersection: plain asphalt square + zebra crossings on all four sides. */
const Intersection: React.FC<{ x: number; z: number }> = ({ x, z }) => {
  const asph = asphaltTex([1.5, 1.5]);
  const w = ROAD_HALF * 2 + 6.6;
  return (
    <group position={[x, 0, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.021, 0]} receiveShadow><planeGeometry args={[w, w]} /><meshStandardMaterial map={asph ?? undefined} roughness={0.9} /></mesh>
      {[0, 1, 2, 3].map((r) => (
        <group key={r} rotation={[0, (r * Math.PI) / 2, 0]}>
          {Array.from({ length: 8 }).map((_, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-4.2 + i * 1.2, 0.035, ROAD_HALF + 1.6]}><planeGeometry args={[0.6, 2.4]} /><meshStandardMaterial color="#f1f1ec" /></mesh>)}
        </group>
      ))}
      {/* corner sidewalk squares */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => <mesh key={i} position={[a * SIDEWALK, 0.14, b * SIDEWALK]} receiveShadow><boxGeometry args={[3.4, 0.28, 3.4]} /><meshStandardMaterial map={paverTex('#9ea3a8', [0.6, 0.6]) ?? undefined} /></mesh>)}
    </group>
  );
};

/** Cheap far-away house (no windows/door details) – used beyond LOD distance. */
const HouseLite: React.FC<{ position: V3; ry: number; i: number; glow: number }> = ({ position, ry, i, glow }) => {
  const spec = HOUSES[i % HOUSES.length];
  const wall = sidingTex(spec.color, [3, 2]);
  const roof = shingleTex(spec.roofColor ?? '#5a4a44', [4, 3]);
  return (
    <group position={position} rotation={[0, ry, 0]}>
      <mesh position={[0, 3.6, 0]} castShadow receiveShadow><boxGeometry args={[10, 7.2, 8]} /><meshStandardMaterial map={wall ?? undefined} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[0, 9, s * 2.17]} rotation={[s * 0.79, 0, 0]} castShadow><boxGeometry args={[11.2, 0.25, 6.4]} /><meshStandardMaterial map={roof ?? undefined} /></mesh>)}
      {glow > 0 && [-3, 3].map((x) => <mesh key={x} position={[x, 5.3, 4.02]}><planeGeometry args={[1.3, 1.6]} /><meshStandardMaterial color="#ffd27a" emissive="#ffc964" emissiveIntensity={glow} /></mesh>)}
    </group>
  );
};

/** Distant apartment blocks on the horizon so the town reads as part of a bigger city. */
const Skyline: React.FC<{ glow: number }> = ({ glow }) => {
  const win = textTex(`skywin-${glow > 0 ? 1 : 0}`, 128, 256, (ctx) => {
    ctx.fillStyle = '#d9d2c4'; ctx.fillRect(0, 0, 128, 256);
    for (let y = 8; y < 256; y += 32) for (let x = 8; x < 128; x += 30) { ctx.fillStyle = glow > 0 && (x * y) % 7 < 4 ? '#ffd77a' : '#3c4a63'; ctx.fillRect(x, y, 18, 20); }
  });
  return (
    <group>
      {Array.from({ length: 34 }).map((_, i) => {
        const a = (i / 34) * Math.PI * 2 + 0.2, r = 230 + random(`sk${i}`) * 60, h = 14 + random(`skh${i}`) * 26;
        return <mesh key={i} position={[Math.cos(a) * r, h / 2, Math.sin(a) * r]} rotation={[0, -a, 0]}><boxGeometry args={[14 + random(`skw${i}`) * 10, h, 12]} /><meshStandardMaterial map={win ?? undefined} emissive="#ffd77a" emissiveIntensity={0} roughness={0.8} /></mesh>;
      })}
    </group>
  );
};

/** City park: lawn, paths, fountain, basketball court with hoops + bleachers, trees, benches. */
const Park: React.FC<{ tod: TimeOfDay }> = ({ tod }) => {
  const cx = (PARK.x0 + PARK.x1) / 2, cz = (PARK.z0 + PARK.z1) / 2;
  const court = textTex('court', 256, 512, (ctx) => {
    ctx.fillStyle = '#2f62c9'; ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = '#e8743a'; ctx.fillRect(88, 0, 80, 110); ctx.fillRect(88, 402, 80, 110);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.strokeRect(6, 6, 244, 500);
    ctx.beginPath(); ctx.moveTo(6, 256); ctx.lineTo(250, 256); ctx.stroke();
    ctx.beginPath(); ctx.arc(128, 256, 40, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(128, 20, 100, 0, Math.PI); ctx.stroke(); ctx.beginPath(); ctx.arc(128, 492, 100, Math.PI, 0); ctx.stroke();
  });
  return (
    <group>
      <mesh position={[cx, 0.05, cz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[PARK.x1 - PARK.x0, PARK.z1 - PARK.z0]} /><meshStandardMaterial map={grassTex(tod === 'night' ? '#2c5a28' : '#52973a', [8, 12]) ?? undefined} /></mesh>
      {/* paths */}
      <mesh position={[cx, 0.07, cz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[3, PARK.z1 - PARK.z0]} /><meshStandardMaterial map={paverTex('#b7b2a6', [1, 20]) ?? undefined} /></mesh>
      <mesh position={[cx, 0.07, cz - 14]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow><planeGeometry args={[3, PARK.x1 - PARK.x0]} /><meshStandardMaterial map={paverTex('#b7b2a6', [1, 14]) ?? undefined} /></mesh>
      {/* fountain */}
      <group position={[cx, 0, cz - 14]}>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow><cylinderGeometry args={[4, 4.2, 1, 32]} /><meshStandardMaterial color="#d8d3c8" /></mesh>
        <mesh position={[0, 1.01, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[3.6, 32]} /><meshStandardMaterial color="#4fb3e8" roughness={0.1} metalness={0.2} /></mesh>
        <mesh position={[0, 2, 0]} castShadow><cylinderGeometry args={[0.4, 0.6, 2, 16]} /><meshStandardMaterial color="#d8d3c8" /></mesh>
        <mesh position={[0, 3.1, 0]} castShadow><cylinderGeometry args={[1.6, 1.2, 0.4, 24]} /><meshStandardMaterial color="#d8d3c8" /></mesh>
      </group>
      {/* basketball court */}
      <group position={[cx, 0, cz + 14]}>
        <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[14, 28]} /><meshStandardMaterial map={court ?? undefined} roughness={0.7} /></mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[0, 0, s * 13.2]} rotation={[0, s > 0 ? Math.PI : 0, 0]}>
            <mesh position={[0, 2.2, 0]} castShadow><cylinderGeometry args={[0.12, 0.12, 4.4, 8]} /><meshStandardMaterial color="#222" /></mesh>
            <mesh position={[0, 4.4, 0.4]} castShadow><boxGeometry args={[2.4, 1.5, 0.1]} /><meshStandardMaterial color="#f5f5f5" /></mesh>
            <mesh position={[0, 3.9, 1.0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.38, 0.05, 8, 20]} /><meshStandardMaterial color="#e8541c" /></mesh>
          </group>
        ))}
        {/* bleachers */}
        {[0, 1, 2].map((r) => <mesh key={r} position={[9.5 + r * 1.1, 0.4 + r * 0.6, 0]} castShadow receiveShadow><boxGeometry args={[1.1, 0.8 + r * 1.2, 18]} /><meshStandardMaterial color="#9aa1aa" /></mesh>)}
      </group>
      {Array.from({ length: 10 }).map((_, i) => <Tree key={i} position={[PARK.x0 + 3 + (i % 2) * (PARK.x1 - PARK.x0 - 6), 0, PARK.z0 + 4 + Math.floor(i / 2) * 15]} s={1 + random(`pt${i}`) * 0.3} />)}
      {[-1, 1].map((s) => <mesh key={s} position={[cx + s * 4, 0.5, cz - 4]} castShadow><boxGeometry args={[3, 0.25, 0.9]} /><meshStandardMaterial color="#8a5a33" /></mesh>)}
    </group>
  );
};

/** Traffic on every street, in lanes that never overlap the parked cars. Range is huge so wrap-around happens in the fog. */
const Traffic: React.FC<{ t: number; clear: [number, number, number][]; near: (x: number, z: number) => boolean }> = ({ t, clear, near }) => {
  const cars: React.ReactNode[] = [];
  const cols = ['#c8282e', '#f2f2f2', '#2f8f4e', '#2a4fa8', '#e8c22e', '#ff7a1a', '#7b3fb8'];
  const L = ROAD_EXT * 2;
  const lane = (axis: 'z' | 'x', c: number, key: string) => {
    for (let i = 0; i < 10; i++) {
      const dir = i % 2 ? 1 : -1, speed = 0.12 + (i % 3) * 0.03;
      const a = ((((i * (L / 10) + 13 + t * speed * dir) % L) + L) % L) - L / 2;
      const across = dir * 1.4;
      const x = axis === 'z' ? c + across : a, z = axis === 'z' ? a : c - across;
      if (!near(x, z)) continue;
      if (clear.some(([kx, kz, r]) => Math.hypot(kx - x, kz - z) < r + 4)) continue;
      if ((axis === 'z' ? X_STREETS : Z_STREETS).some((p) => Math.abs(p - a) < 9)) continue; // never park inside an intersection
      const ry = axis === 'z' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      cars.push(<Car key={`${key}${i}`} position={[x, 0, z]} rotationY={ry} color={cols[(i + c) % cols.length]} />);
    }
  };
  Z_STREETS.forEach((c) => lane('z', c, `z${c}`));
  X_STREETS.forEach((c) => lane('x', c, `x${c}`));
  return <group>{cars}</group>;
};

/**
 * CITY – a wide, busy town: 3 north–south streets × 2 east–west streets with intersections and zebra crossings,
 * houses + shops on every block (shops downtown on Main St), a park with fountain and basketball court,
 * parked and moving cars, pedestrians, street props, a ring of apartment blocks and hills on the horizon.
 *
 * World units everywhere in the props (focus, keepClear). Main St is x = 0; downtown is |z| < 60·ENV.
 */
export const City: React.FC<{
  tod: TimeOfDay; focus?: V3; t?: number; party?: boolean; busy?: boolean; sunDir?: V3; shadowSize?: number;
  keepClear?: [number, number, number][]; detail?: number;
}> = ({ tod, focus = [0, 0, 0], t = 0, party = false, busy = true, sunDir, shadowSize = 45, keepClear = [], detail = 75 }) => {
  const night = tod === 'night' || tod === 'dusk';
  const glow = LIGHT[tod].windows;
  const f: [number, number] = [focus[0] / ENV, focus[2] / ENV];
  const clear = keepClear.map(([x, z, r]) => [x / ENV, z / ENV, r / ENV] as [number, number, number]);
  const dist = (x: number, z: number) => Math.hypot(x - f[0], z - f[1]);
  const near = (x: number, z: number) => dist(x, z) < detail * 1.6;
  const grass = useMemo(() => grassTex(tod === 'night' ? '#2f5a2a' : '#467d30', [160, 160]), [tod]);

  return (
    <group>
      <SkyAndLight tod={tod} focus={focus} sunDir={sunDir} shadowSize={shadowSize} />
      <group scale={ENV}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[1600, 1600]} /><meshStandardMaterial map={grass ?? undefined} roughness={0.95} /></mesh>
        {Z_STREETS.map((c) => <Street key={`z${c}`} axis="z" c={c} cross={X_STREETS} />)}
        {X_STREETS.map((c) => <Street key={`x${c}`} axis="x" c={c} cross={Z_STREETS} />)}
        {Z_STREETS.flatMap((x) => X_STREETS.map((z) => <Intersection key={`${x}${z}`} x={x} z={z} />))}
        <Park tod={tod} />

        {LOTS.map((l) => {
          const d = dist(l.x, l.z);
          const downtown = l.street === 'z' && l.c === 0 && Math.abs(l.z) < 60;
          // the strip between street and building, in lot-local coordinates (x across, z along)
          const toW = (across: number, along: number): V3 => (l.street === 'z'
            ? [l.c + l.side * across, 0, l.along + along]
            : [l.along + along, 0, l.c + l.side * across]);
          if (d > detail) return <HouseLite key={l.i} position={[l.x, 0, l.z]} ry={l.ry} i={l.i} glow={glow} />;
          const shop = downtown || (l.i % 7 === 3);
          const sp = SHOPS[l.i % SHOPS.length];
          return (
            <group key={l.i}>
              {shop
                ? <Shop position={toW(16, 0)} rotationY={l.ry} glow={glow} name={sp[0]} color={sp[1]} awning={sp[2]} />
                : <House spec={HOUSES[l.i % HOUSES.length]} position={[l.x, 0, l.z]} rotationY={l.ry} glow={glow} />}
              <Tree position={toW(10.6, 5.5)} s={0.9 + random(`tr${l.i}`) * 0.3} />
              {d < detail * 0.7 && <>
                {!shop && <Bush position={toW(13.5, -4)} s={0.9} />}
                {!shop && <Picket from={toW(9.4, -7.5)} len={5} ry={l.street === 'z' ? -Math.PI / 2 * l.side : (l.side > 0 ? Math.PI : 0)} />}
                {l.i % 2 === 0 && <StreetLamp position={toW(9.6, 0)} on={night} />}
                {!shop && <group scale={0.75}><Mailbox position={toW(10.2, 3).map((v) => v / 0.75) as V3} ry={l.ry} color={['#2f5fbf', '#1f1f1f', '#c8282e'][l.i % 3]} /></group>}
                {!shop && <FlowerBed position={toW(13.6, 2)} len={5} ry={l.street === 'z' ? Math.PI / 2 : 0} />}
                {l.i % 3 === 1 && <group scale={0.8}><Hydrant position={toW(5.8, -4).map((v, k) => (k === 1 ? 0.35 : v / 0.8)) as V3} /></group>}
                {l.i % 3 === 2 && <TrashBin position={toW(9.8, -5)} color={['#2f7d46', '#3a4ea8', '#555b66'][l.i % 3]} />}
                {party && l.i % 2 === 0 && <Balloons position={toW(9.6, -6.5)} t={t} />}
                {/* parked car on the curb lane – never overlaps the traffic lanes (±1.4) */}
                {random(`pk${l.i}`) > 0.5 && !clear.some(([kx, kz, r]) => { const p = toW(3.8, 2); return Math.hypot(kx - p[0], kz - p[2]) < r + 4; }) &&
                  <Car position={toW(3.8, 2)} color={['#c8282e', '#f2f2f2', '#2f8f4e', '#2a4fa8', '#e8c22e'][l.i % 5]} rotationY={l.street === 'z' ? (l.side > 0 ? Math.PI : 0) : (l.side > 0 ? -Math.PI / 2 : Math.PI / 2)} />}
              </>}
            </group>
          );
        })}

        {busy && !party && <Traffic t={t} clear={clear} near={near} />}
        {party && [-30, -10, 10, 30].map((z) => {
          const zz = Math.round((f[1] + z) / 10) * 10;
          return <group key={z}>
            <Bunting a={[-8.4, 6.8, zz]} b={[8.4, 6.8, zz]} sag={1.0} n={24} />
            {night && <StringLights a={[-8.4, 7.3, zz + 5]} b={[8.4, 7.3, zz + 5]} n={20} />}
          </group>;
        })}
        <Skyline glow={glow} />
        {/* hills far on the horizon (low – they must never become a green wall) */}
        {[[-300, -480, 140], [120, -520, 170], [420, -380, 120], [-520, 120, 150], [520, 160, 150], [-200, 520, 140], [260, 520, 150]].map(([x, z, r], i) => (
          <mesh key={i} position={[x, -r * 0.72, z]} scale={[1.8, 1, 1]}><sphereGeometry args={[r, 32, 16]} /><meshStandardMaterial color={tod === 'night' ? '#1f3a2a' : '#5f9a45'} roughness={1} /></mesh>
        ))}
      </group>

      {/* pedestrians on sidewalks near the camera (world units) */}
      {busy && LOTS.filter((l) => dist(l.x, l.z) < detail * 0.55).map((l) => {
        const sx = l.street === 'z' ? W(l.c + l.side * SIDEWALK) : W(l.along);
        const sz = l.street === 'z' ? W(l.along) : W(l.c + l.side * SIDEWALK);
        if (keepClear.some(([kx, kz, r]) => Math.hypot(kx - sx, kz - sz) < r + 14)) return null;
        const area: [number, number, number, number] = l.street === 'z' ? [sx - 2, sx + 2, sz - 14, sz + 14] : [sx - 14, sx + 14, sz - 2, sz + 2];
        return <Crowd key={`p${l.i}`} seed={`p${l.i}`} count={2} area={area} y={CURB_Y} t={t} party={party} minGap={5}
          lookAt={[sx + (random(`pl${l.i}`) - 0.5) * 40, 0, sz + (random(`pm${l.i}`) - 0.5) * 40]} actions={['talk', 'idle', 'wave', 'shrug']} />;
      })}
    </group>
  );
};
