import React, { useMemo } from 'react';
import * as THREE from 'three';
import { textTex, paverTex, brickTex } from './textures';

type V3 = [number, number, number];
const FONT = "900 {S}px Montserrat, 'Arial Black', Arial, sans-serif";
const font = (s: number) => FONT.replace('{S}', String(Math.round(s)));

const rrect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
};

/** Floating plaque with a nickname above a character's head (faces +z, rotate with ry to face the camera). */
export const NameTag: React.FC<{ text: string; position: V3; ry?: number; scale?: number; spin?: number; color?: string }> =
  ({ text, position, ry = 0, scale = 1, spin = 0, color = '#ffffff' }) => {
    const tex = useMemo(() => textTex(`nametag-${text}-${color}`, 512, 160, (ctx) => {
      ctx.clearRect(0, 0, 512, 160);
      rrect(ctx, 8, 8, 496, 144, 36); ctx.fillStyle = color; ctx.fill();
      ctx.lineWidth = 10; ctx.strokeStyle = '#161616'; ctx.stroke();
      let fs = 70; ctx.font = font(fs); const mw = ctx.measureText(text).width; if (mw > 410) fs = fs * 410 / mw;
      ctx.fillStyle = '#161616'; ctx.font = font(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 84);
    }), [text, color]);
    if (scale <= 0.001) return null;
    return (
      <group position={position} rotation={[0, ry, 0]} scale={scale * 0.58}>
        <group rotation={[0, 0, spin]}>
          <mesh><planeGeometry args={[5.6, 1.75]} /><meshBasicMaterial map={tex ?? undefined} transparent side={THREE.DoubleSide} /></mesh>
        </group>
      </group>
    );
  };

export interface SignLine { t: string; size: number; color?: string }
/** Flat text plane (banner, ID strip, billboard face, stamp). bg = null gives a transparent plane (stamp). */
export const SignPlane: React.FC<{
  id: string; w: number; h: number; lines: SignLine[]; bg?: string | null; border?: string; position: V3; ry?: number; rz?: number; scale?: number; ppu?: number;
}> = ({ id, w, h, lines, bg = '#fdf6e3', border, position, ry = 0, rz = 0, scale = 1, ppu = 24 }) => {
  const cw = Math.min(2048, Math.round(w * ppu)), ch = Math.min(2048, Math.round(h * ppu));
  const tex = useMemo(() => textTex(`sign-${id}`, cw, ch, (ctx) => {
    ctx.clearRect(0, 0, cw, ch);
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, ch); }
    if (border) { ctx.lineWidth = Math.max(6, ch * 0.03); ctx.strokeStyle = border; ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, cw - ctx.lineWidth * 2, ch - ctx.lineWidth * 2); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const maxW = cw * 0.84;
    const fitted = lines.map((l) => { ctx.font = font(l.size); const mw = ctx.measureText(l.t).width; return { ...l, size: mw > maxW ? l.size * maxW / mw : l.size }; });
    const total = fitted.reduce((q, l) => q + l.size * 1.25, 0);
    let y = (ch - total) / 2;
    for (const l of fitted) {
      ctx.font = font(l.size); ctx.fillStyle = l.color ?? '#161616';
      ctx.fillText(l.t, cw / 2, y + l.size * 0.625);
      y += l.size * 1.25;
    }
  }), [id, cw, ch]);
  return (
    <mesh position={position} rotation={[0, ry, rz]} scale={scale}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex ?? undefined} transparent={!bg} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
};

/** Post clock showing 8:00 – the "TIING!" insert. */
export const StreetClock: React.FC<{ position: V3; ry?: number }> = ({ position, ry = 0 }) => {
  const tex = useMemo(() => textTex('clock-8', 512, 512, (ctx) => {
    ctx.fillStyle = '#fdf8ea'; ctx.beginPath(); ctx.arc(256, 256, 250, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 16; ctx.strokeStyle = '#1b1b22'; ctx.stroke();
    ctx.strokeStyle = '#1b1b22'; ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, r1 = i % 3 === 0 ? 190 : 215;
      ctx.lineWidth = i % 3 === 0 ? 18 : 9;
      ctx.beginPath(); ctx.moveTo(256 + Math.sin(a) * r1, 256 - Math.cos(a) * r1); ctx.lineTo(256 + Math.sin(a) * 235, 256 - Math.cos(a) * 235); ctx.stroke();
    }
    const hand = (deg: number, len: number, wd: number, col: string) => {
      const a = (deg / 360) * Math.PI * 2; ctx.lineWidth = wd; ctx.strokeStyle = col;
      ctx.beginPath(); ctx.moveTo(256, 256); ctx.lineTo(256 + Math.sin(a) * len, 256 - Math.cos(a) * len); ctx.stroke();
    };
    hand(240, 120, 24, '#1b1b22'); hand(0, 175, 16, '#1b1b22');
    ctx.fillStyle = '#d7262b'; ctx.beginPath(); ctx.arc(256, 256, 20, 0, Math.PI * 2); ctx.fill();
  }), []);
  return (
    <group position={position} rotation={[0, ry, 0]}>
      <mesh position={[0, 7, 0]} castShadow><cylinderGeometry args={[0.45, 0.6, 14, 12]} /><meshStandardMaterial color="#2a2d36" roughness={0.5} /></mesh>
      <mesh position={[0, 16.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[4.8, 4.8, 1.1, 32]} /><meshStandardMaterial color="#2a2d36" roughness={0.5} /></mesh>
      <mesh position={[0, 16.2, 0.6]}><circleGeometry args={[4.4, 32]} /><meshBasicMaterial map={tex ?? undefined} toneMapped={false} /></mesh>
      <mesh position={[0, 16.2, -0.6]} rotation={[0, Math.PI, 0]}><circleGeometry args={[4.4, 32]} /><meshBasicMaterial map={tex ?? undefined} toneMapped={false} /></mesh>
    </group>
  );
};

/** Bread stall with striped awning; faces +z in local space. */
export const BreadStand: React.FC<{ position: V3; ry?: number }> = ({ position, ry = 0 }) => {
  const stripes = useMemo(() => textTex('breadawn', 256, 32, (ctx) => { for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#e0457b'; ctx.fillRect(i * 32, 0, 32, 32); } }), []);
  return (
    <group position={position} rotation={[0, ry, 0]}>
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow><boxGeometry args={[9, 3, 3.2]} /><meshStandardMaterial color="#c98a4b" roughness={0.7} /></mesh>
      {[-4.2, 4.2].map((x) => <mesh key={x} position={[x, 5, -1.3]} castShadow><boxGeometry args={[0.35, 10, 0.35]} /><meshStandardMaterial color="#6b4a2c" /></mesh>)}
      <mesh position={[0, 9.4, 0.2]} rotation={[0.28, 0, 0]} castShadow><boxGeometry args={[10, 0.25, 4.6]} /><meshStandardMaterial map={stripes ?? undefined} roughness={0.7} /></mesh>
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={i} position={[-3.6 + i * 1.2, 3.35, 0.2 + (i % 2) * 0.5]} scale={[1, 0.55, 0.6]} castShadow><sphereGeometry args={[0.7, 12, 10]} /><meshStandardMaterial color={i % 3 === 0 ? '#e2a64f' : '#d18a3a'} roughness={0.8} /></mesh>
      ))}
      <SignPlane id="roti" w={7} h={1.8} lines={[{ t: 'ROTI HANGAT', size: 70, color: '#e0457b' }]} border="#e0457b" position={[0, 7.4, 0.55]} />
    </group>
  );
};

/** Comic impact burst. */
export const Burst: React.FC<{ text: string; position: V3; ry?: number; scale?: number; rz?: number; fill?: string; ink?: string }> = ({ text, position, ry = 0, scale = 1, rz = 0, fill = '#ffd21f', ink = '#d7262b' }) => {
  const tex = useMemo(() => textTex(`burst-${text}-${fill}-${ink}`, 512, 512, (ctx) => {
    ctx.clearRect(0, 0, 512, 512);
    ctx.beginPath();
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = i % 2 ? 150 : 250; ctx.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 14; ctx.strokeStyle = '#161616'; ctx.stroke();
    let fs = 96; ctx.font = font(fs); const mw = ctx.measureText(text).width; if (mw > 330) fs = fs * 330 / mw; ctx.font = font(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 14; ctx.strokeStyle = '#161616'; ctx.strokeText(text, 256, 262);
    ctx.fillStyle = ink; ctx.fillText(text, 256, 262);
  }), [text, fill, ink]);
  if (scale <= 0.001) return null;
  return <mesh position={position} rotation={[0, ry, rz]} scale={scale}><planeGeometry args={[14, 14]} /><meshBasicMaterial map={tex ?? undefined} transparent side={THREE.DoubleSide} toneMapped={false} /></mesh>;
};

/** Floating "?" above a confused head. */
export const QMark: React.FC<{ position: V3; ry?: number; t?: number; size?: number }> = ({ position, ry = 0, t = 0, size = 2.6 }) => {
  const tex = useMemo(() => textTex('qmark', 128, 160, (ctx) => {
    ctx.clearRect(0, 0, 128, 160); ctx.font = font(130); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 14; ctx.strokeStyle = '#161616'; ctx.strokeText('?', 64, 84); ctx.fillStyle = '#ffd21f'; ctx.fillText('?', 64, 84);
  }), []);
  return (
    <mesh position={[position[0], position[1] + Math.sin(t * 0.18 + position[0]) * 0.25, position[2]]} rotation={[0, ry, Math.sin(t * 0.12 + position[2]) * 0.18]}>
      <planeGeometry args={[size * 0.8, size]} /><meshBasicMaterial map={tex ?? undefined} transparent side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
};

/** Paved plaza in front of the hall. */
export const Plaza: React.FC<{ position: V3; w: number; d: number }> = ({ position, w, d }) => {
  const pav = useMemo(() => paverTex('#a9aeb3', [w / 8, d / 8]), [w, d]);
  return <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={pav ?? undefined} roughness={0.85} /></mesh>;
};

/** City hall (balai kota): faces +z. Front face of the body is at local z = +13, steps reach z = +22. */
export const CityHall: React.FC<{ position: V3; glow?: number }> = ({ position, glow = 0 }) => {
  const brick = useMemo(() => brickTex('#c9b79a', [6, 3]), []);
  const cream = '#efe7d4';
  const win = (x: number, y: number, k: string) => (
    <group key={k} position={[x, y, 13.05]}>
      <mesh><planeGeometry args={[3.4, 5.2]} /><meshStandardMaterial color={glow > 0 ? '#ffe6a8' : '#8fb8e0'} emissive="#ffd98a" emissiveIntensity={glow} roughness={0.2} /></mesh>
      <mesh position={[0, 0, 0.02]}><boxGeometry args={[3.9, 0.35, 0.1]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position={[0, 0, 0.02]}><boxGeometry args={[0.3, 5.6, 0.1]} /><meshStandardMaterial color="#ffffff" /></mesh>
    </group>
  );
  const clock = useMemo(() => textTex('hallclock', 256, 256, (ctx) => {
    ctx.fillStyle = '#fdf8ea'; ctx.beginPath(); ctx.arc(128, 128, 124, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = '#1b1b22'; ctx.stroke();
    ctx.lineCap = 'round'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128, 50); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(170, 150); ctx.stroke();
  }), []);
  return (
    <group position={position}>
      {/* body */}
      <mesh position={[0, 11, 0]} castShadow receiveShadow><boxGeometry args={[64, 22, 26]} /><meshStandardMaterial map={brick ?? undefined} color="#f1e4cd" roughness={0.85} /></mesh>
      <mesh position={[0, 22.4, 0]} castShadow><boxGeometry args={[66, 1.2, 28]} /><meshStandardMaterial color={cream} /></mesh>
      <mesh position={[0, 0.6, 13.6]} castShadow><boxGeometry args={[66, 1.2, 1.2]} /><meshStandardMaterial color={cream} /></mesh>
      {/* hip roof */}
      {[-1, 1].map((s) => <mesh key={s} position={[0, 26.2, s * 6.2]} rotation={[s * 0.62, 0, 0]} castShadow><boxGeometry args={[66, 0.7, 16.4]} /><meshStandardMaterial color="#8c3b34" roughness={0.8} /></mesh>)}
      {/* pilasters */}
      {[-30, -22, -14, 14, 22, 30].map((x) => <mesh key={x} position={[x, 10.5, 13.9]} castShadow><cylinderGeometry args={[1.25, 1.35, 21, 14]} /><meshStandardMaterial color={cream} roughness={0.6} /></mesh>)}
      {/* windows */}
      {[-26, -18, 18, 26].flatMap((x) => [win(x, 6.5, `a${x}`), win(x, 16, `b${x}`)])}
      {/* door + steps */}
      <mesh position={[0, 4.2, 13.1]}><boxGeometry args={[7, 8.4, 0.3]} /><meshStandardMaterial color="#5a3a22" roughness={0.6} /></mesh>
      {[0, 1, 2].map((i) => <mesh key={i} position={[0, 0.3 + i * 0.3, 16.4 + (2 - i) * 1.9]} castShadow receiveShadow><boxGeometry args={[24, 0.6 + i * 0.6, 4 + (2 - i) * 0.0]} /><meshStandardMaterial color="#d8d2c4" /></mesh>)}
      {/* balcony above the door */}
      <mesh position={[0, 11, 15.6]} castShadow><boxGeometry args={[16, 0.8, 5]} /><meshStandardMaterial color={cream} /></mesh>
      {Array.from({ length: 11 }).map((_, i) => <mesh key={i} position={[-7.4 + i * 1.48, 12.2, 17.9]} castShadow><boxGeometry args={[0.35, 1.7, 0.35]} /><meshStandardMaterial color="#ffffff" /></mesh>)}
      <mesh position={[0, 13.2, 17.9]}><boxGeometry args={[16, 0.35, 0.5]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position={[0, 12.4, 13.2]}><boxGeometry args={[5, 9, 0.2]} /><meshStandardMaterial color={glow > 0 ? '#ffe6a8' : '#2a2d36'} emissive="#ffd98a" emissiveIntensity={glow * 0.6} /></mesh>
      {/* clock tower */}
      <mesh position={[0, 31, 2]} castShadow><boxGeometry args={[12, 16, 12]} /><meshStandardMaterial color={cream} roughness={0.7} /></mesh>
      <mesh position={[0, 31.6, 8.05]}><circleGeometry args={[4.4, 32]} /><meshBasicMaterial map={clock ?? undefined} toneMapped={false} /></mesh>
      <mesh position={[0, 43.5, 2]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[9.2, 9, 4]} /><meshStandardMaterial color="#8c3b34" roughness={0.8} /></mesh>
      {/* flag */}
      <mesh position={[20, 33, 4]} castShadow><cylinderGeometry args={[0.2, 0.25, 16, 8]} /><meshStandardMaterial color="#d9d9d9" metalness={0.6} roughness={0.3} /></mesh>
      <mesh position={[23, 38, 4]}><planeGeometry args={[6, 3.6]} /><meshStandardMaterial color="#d7262b" side={THREE.DoubleSide} /></mesh>
      <mesh position={[23, 36.2, 4]}><planeGeometry args={[6, 1.8]} /><meshStandardMaterial color="#ffffff" side={THREE.DoubleSide} /></mesh>
    </group>
  );
};

/** The giant announcement board on two posts (faces +z): portrait 18 x 26 so the whole text fits a 9:16 frame.
 *  show = how many text lines are visible (0..6); stamp = scale of the red DISITA stamp (0 = none). */
export const BOARD_W = 18, BOARD_H = 26, BOARD_CY = 17;
export const Billboard: React.FC<{ position: V3; show?: number; stamp?: number }> = ({ position, show = 6, stamp = 0 }) => {
  const all: SignLine[] = [
    { t: 'PENGUMUMAN', size: 62, color: '#d7262b' },
    { t: 'MULAI HARI INI,', size: 70 },
    { t: 'NAMA', size: 120, color: '#d7262b' },
    { t: 'PANGGILAN', size: 100, color: '#d7262b' },
    { t: 'DISITA.', size: 140, color: '#d7262b' },
    { t: 'Tertanda: Pak Lurah', size: 56, color: '#3a3a44' },
  ];
  const lines = all.map((l, i) => (i < show ? l : { ...l, t: ' ' }));
  return (
    <group position={position}>
      {[-7, 7].map((x) => <mesh key={x} position={[x, 8, -0.6]} castShadow><boxGeometry args={[1.4, 16, 1.2]} /><meshStandardMaterial color="#5a3a22" roughness={0.8} /></mesh>)}
      <mesh position={[0, BOARD_CY, 0]} castShadow><boxGeometry args={[BOARD_W + 1.2, BOARD_H + 1.2, 1.2]} /><meshStandardMaterial color="#3d2a18" roughness={0.8} /></mesh>
      <SignPlane id={`board-${show}`} w={BOARD_W} h={BOARD_H} bg="#fff7df" border="#d7262b" ppu={44} lines={lines} position={[0, BOARD_CY, 0.65]} />
      {stamp > 0 && <SignPlane id="stamp" w={15} h={5} bg={null} lines={[{ t: 'DISITA!', size: 150, color: '#d7262b' }]} border="#d7262b" position={[1.5, BOARD_CY - 3.2, 0.8]} rz={-0.22} scale={stamp} ppu={44} />}
    </group>
  );
};

/** Speech balloon with a tail (faces +z; rotate with ry toward the camera). */
export const Bubble: React.FC<{ text: string; position: V3; ry?: number; scale?: number; tail?: 'l' | 'r'; bg?: string }> = ({ text, position, ry = 0, scale = 1, tail = 'l', bg = '#ffffff' }) => {
  const tex = useMemo(() => textTex(`bubble-${text}-${tail}-${bg}`, 512, 256, (ctx) => {
    ctx.clearRect(0, 0, 512, 256);
    rrect(ctx, 12, 12, 488, 170, 56); ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = '#161616'; ctx.stroke();
    const tx = tail === 'l' ? 120 : 392;
    ctx.beginPath(); ctx.moveTo(tx - 34, 176); ctx.lineTo(tx + (tail === 'l' ? -22 : 22), 246); ctx.lineTo(tx + 30, 176); ctx.closePath();
    ctx.fillStyle = bg; ctx.fill(); ctx.stroke();
    ctx.fillStyle = bg; ctx.fillRect(tx - 30, 168, 56, 14);
    let fs = 64; ctx.font = font(fs); const mw = ctx.measureText(text).width; if (mw > 430) fs = fs * 430 / mw;
    ctx.fillStyle = '#161616'; ctx.font = font(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 100);
  }), [text, tail, bg]);
  if (scale <= 0.001) return null;
  return <mesh position={position} rotation={[0, ry, 0]} scale={scale}><planeGeometry args={[7.2, 3.6]} /><meshBasicMaterial map={tex ?? undefined} transparent side={THREE.DoubleSide} toneMapped={false} /></mesh>;
};

/** Ring of little stars that fly outwards: lf = frames since the burst began. */
export const Sparks: React.FC<{ position: V3; lf: number; n?: number; radius?: number; color?: string }> = ({ position, lf, n = 10, radius = 7, color = '#ffd21f' }) => {
  if (lf < 0 || lf > 26) return null;
  const k = 1 - Math.pow(1 - lf / 26, 2), sc = 1 - lf / 26;
  return (
    <group position={position}>
      {Array.from({ length: n }).map((_, i) => {
        const a = (i / n) * Math.PI * 2 + i * 0.4, r = radius * k * (0.6 + (i % 3) * 0.25);
        return <mesh key={i} position={[Math.cos(a) * r, Math.sin(a) * r * 0.8, (i % 2) * 0.4]} rotation={[lf * 0.15, lf * 0.2, lf * 0.3]} scale={0.55 * sc + 0.05}><octahedronGeometry args={[1, 0]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>;
      })}
    </group>
  );
};
