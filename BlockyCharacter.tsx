import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import { faceTexture, FaceExpression, FaceOptions } from './Face';
import { textTex } from './textures';

/*
 * R6 blocky avatar matching the reference: proportions in studs
 *   torso 2 x 2 x 1, arms 1 x 2 x 1, legs 1 x 2 x 1, cylinder head Ø1.25 x 1.2
 *   → total height ≈ 5.3 units. Hips at y = 2.
 * All parts are ROUNDED boxes (bevel ≈ 0.08) – sharp cubes look wrong.
 * Sleeves are shirt-coloured, only the last 0.5 of each arm is skin (the "hand").
 * Plastic look: roughness 0.45–0.6, metalness 0.
 */

export type Action =
  | 'idle' | 'talk' | 'walk' | 'run' | 'wave' | 'cheer' | 'holdOut' | 'point'
  | 'shrug' | 'panic' | 'sit' | 'headScratch' | 'dance' | 'tPose';
export type Hat = 'none' | 'beanie' | 'party' | 'tophat' | 'cap' | 'beret' | 'crown';
export type Hair = 'none' | 'short' | 'swoop' | 'curly' | 'afro' | 'bun' | 'puff' | 'slick';
export type Print = 'none' | 'hoodie' | 'suit' | 'overalls' | 'vest' | 'labcoat' | 'jersey'
  | 'stripes' | 'plaid' | 'polka' | 'polo' | 'graphic' | 'jacket' | 'raglan' | 'flannel';

export interface Look {
  skin: string;
  shirt: string;
  pants: string;
  shoes?: string;
  hair?: Hair; hairColor?: string;
  hat?: Hat; hatColor?: string; hatAccent?: string;
  print?: Print; printColor?: string; shirtText?: string; number?: string;
  face?: FaceOptions;
  accessory?: 'none' | 'pearls' | 'medallion' | 'cape';
}

const R = 0.08; // bevel radius used on every limb
const plastic = (color: string, rough = 0.55) => <meshStandardMaterial color={color} roughness={rough} metalness={0} />;

// Rounded cylinder head (Roblox classic) built with a lathe profile.
const headGeo = (() => {
  const Rh = 0.62, Hh = 0.6, c = 0.24, pts: THREE.Vector2[] = [];
  pts.push(new THREE.Vector2(0, -Hh));
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2); pts.push(new THREE.Vector2(Rh - c + Math.cos(a) * c, -Hh + c + Math.sin(a) * c)); }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); pts.push(new THREE.Vector2(Rh - c + Math.cos(a) * c, Hh - c + Math.sin(a) * c)); }
  pts.push(new THREE.Vector2(0, Hh));
  return new THREE.LatheGeometry(pts, 40);
})();
// Front patch of the head that carries the 2D face decal.
const faceGeo = new THREE.CylinderGeometry(0.623, 0.623, 0.91, 32, 1, true, -1.1, 2.2);
const starGeo = (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.055 : 0.13; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  sh.closePath(); return new THREE.ShapeGeometry(sh);
})();

function printTexture(look: Look) {
  const p = look.print ?? 'none';
  if (p === 'none' && !look.shirtText && !look.number) return null;
  const key = `${p}-${look.shirt}-${look.printColor}-${look.shirtText}-${look.number}`;
  return textTex(key, 256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    const pc = look.printColor ?? '#f5c542';
    if (p === 'hoodie') {
      // drawstrings + aglets + kangaroo-pocket seam + tiny star sprinkles
      ctx.strokeStyle = pc; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(100, 0); ctx.lineTo(100, 70); ctx.moveTo(156, 0); ctx.lineTo(156, 70); ctx.stroke();
      ctx.fillStyle = pc; ctx.fillRect(94, 66, 12, 14); ctx.fillRect(150, 66, 12, 14);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3; ctx.strokeRect(58, 170, 140, 70);
      for (let i = 0; i < 26; i++) { ctx.fillStyle = ['#ffffff', '#f5c542', '#f472b6'][i % 3]; const x = (i * 97) % 250, y = (i * 61) % 250; ctx.fillRect(x, y, 4, 4); }
    } else if (p === 'suit') {
      ctx.fillStyle = '#f4f4f4'; ctx.beginPath(); ctx.moveTo(86, 0); ctx.lineTo(128, 120); ctx.lineTo(170, 0); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(128, 150); ctx.lineTo(100, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(186, 0); ctx.lineTo(128, 150); ctx.lineTo(156, 0); ctx.fill();
      ctx.fillStyle = '#222'; [160, 190, 220].forEach((y) => { ctx.beginPath(); ctx.arc(128, y, 7, 0, 7); ctx.fill(); });
    } else if (p === 'overalls') {
      ctx.fillStyle = pc; ctx.fillRect(40, 0, 26, 120); ctx.fillRect(190, 0, 26, 120); ctx.fillRect(40, 110, 176, 146);
      ctx.fillStyle = '#e5e5e5'; ctx.beginPath(); ctx.arc(53, 112, 8, 0, 7); ctx.arc(203, 112, 8, 0, 7); ctx.fill();
    } else if (p === 'vest') {
      ctx.fillStyle = pc; ctx.fillRect(30, 0, 196, 256);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(30, 200, 196, 24);
      ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.clearRect(98, 0, 60, 60);
    } else if (p === 'stripes') {
      ctx.fillStyle = pc; for (let y = 10; y < 256; y += 44) ctx.fillRect(0, y, 256, 20);
    } else if (p === 'plaid' || p === 'flannel') {
      ctx.globalAlpha = 0.45; ctx.fillStyle = pc;
      for (let x = 0; x < 256; x += 64) ctx.fillRect(x + 8, 0, 26, 256);
      for (let y = 0; y < 256; y += 64) ctx.fillRect(0, y + 8, 256, 26);
      ctx.globalAlpha = 0.5; ctx.fillStyle = 'rgba(0,0,0,0.5)';
      for (let x = 0; x < 256; x += 64) ctx.fillRect(x + 44, 0, 4, 256);
      for (let y = 0; y < 256; y += 64) ctx.fillRect(0, y + 44, 256, 4);
      ctx.globalAlpha = 1;
      if (p === 'flannel') { ctx.fillStyle = '#f4f4f4'; [70, 130, 190].forEach((y) => { ctx.beginPath(); ctx.arc(128, y, 6, 0, 7); ctx.fill(); }); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(126, 0, 4, 256); }
    } else if (p === 'polka') {
      ctx.fillStyle = pc; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { ctx.beginPath(); ctx.arc(20 + x * 46 + (y % 2) * 23, 20 + y * 46, 9, 0, 7); ctx.fill(); }
    } else if (p === 'polo') {
      ctx.fillStyle = pc; ctx.beginPath(); ctx.moveTo(60, 0); ctx.lineTo(128, 40); ctx.lineTo(118, 0); ctx.fill(); ctx.beginPath(); ctx.moveTo(196, 0); ctx.lineTo(128, 40); ctx.lineTo(138, 0); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(118, 30, 20, 70);
      ctx.fillStyle = '#f4f4f4'; [50, 80].forEach((y) => { ctx.beginPath(); ctx.arc(128, y, 5, 0, 7); ctx.fill(); });
      ctx.fillStyle = pc; ctx.fillRect(160, 120, 34, 6);
    } else if (p === 'graphic') {
      // tee with a big simple front graphic (heart / star / smiley / lightning chosen from the colour)
      const kind = (look.shirt.charCodeAt(2) + (look.printColor ?? '').charCodeAt(3 % Math.max(1, (look.printColor ?? 'x').length))) % 4;
      ctx.fillStyle = pc; ctx.strokeStyle = '#141414'; ctx.lineWidth = 6;
      ctx.beginPath();
      if (kind === 0) { ctx.moveTo(128, 200); ctx.bezierCurveTo(40, 140, 60, 70, 128, 105); ctx.bezierCurveTo(196, 70, 216, 140, 128, 200); }
      else if (kind === 1) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 30 : 70; ctx.lineTo(128 + Math.cos(a) * r, 135 + Math.sin(a) * r); } ctx.closePath(); }
      else if (kind === 2) { ctx.arc(128, 135, 62, 0, 7); }
      else { ctx.moveTo(140, 60); ctx.lineTo(90, 145); ctx.lineTo(125, 145); ctx.lineTo(110, 215); ctx.lineTo(170, 120); ctx.lineTo(135, 120); ctx.closePath(); }
      ctx.fill(); ctx.stroke();
      if (kind === 2) { ctx.fillStyle = '#141414'; ctx.fillRect(105, 110, 10, 22); ctx.fillRect(141, 110, 10, 22); ctx.beginPath(); ctx.arc(128, 140, 32, 0.3, Math.PI - 0.3); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(128, -10, 46, 0.2, Math.PI - 0.2); ctx.stroke();
    } else if (p === 'jacket') {
      // open zip jacket in the shirt colour over a contrasting tee
      ctx.fillStyle = pc; ctx.fillRect(84, 0, 88, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(80, 0, 6, 256); ctx.fillRect(170, 0, 6, 256);
      ctx.fillStyle = '#d9d9d9'; ctx.fillRect(84, 0, 3, 256); ctx.fillRect(169, 0, 3, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(20, 160, 50, 6); ctx.fillRect(186, 160, 50, 6);
    } else if (p === 'raglan') {
      ctx.fillStyle = pc; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(70, 0); ctx.lineTo(0, 110); ctx.fill(); ctx.beginPath(); ctx.moveTo(256, 0); ctx.lineTo(186, 0); ctx.lineTo(256, 110); ctx.fill();
      ctx.fillRect(0, 236, 256, 20);
      ctx.font = '900 64px Montserrat, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String((look.shirt.charCodeAt(1) * 7) % 90 + 10), 128, 160);
    } else if (p === 'labcoat') {
      ctx.fillStyle = '#e8e8e8'; ctx.fillRect(124, 0, 8, 256);
      ctx.fillStyle = '#c7a27a'; ctx.fillRect(160, 160, 60, 60);
      ['#2b59c3', '#d32f2f', '#2b59c3'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(40 + i * 14, 70, 8, 40); });
    }
    if (look.shirtText) {
      ctx.save(); ctx.translate(128, 150); ctx.rotate(-0.06);
      ctx.font = '900 34px Montserrat, Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = pc; ctx.fillText(look.shirtText, 0, 0);
      ctx.restore();
    }
    if (look.number) {
      ctx.font = '800 90px Montserrat, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = pc; ctx.fillText(look.number, 128, 170);
    }
  });
}

const HairMesh: React.FC<{ hair: Hair; color: string }> = ({ hair, color }) => {
  const m = <meshStandardMaterial color={color} roughness={0.6} />;
  const blob = (p: [number, number, number], s: [number, number, number], k: number) => (
    <mesh key={k} position={p} scale={s} castShadow><sphereGeometry args={[1, 20, 14]} />{m}</mesh>
  );
  switch (hair) {
    case 'short': return <group>{blob([0, 0.42, -0.05], [0.66, 0.32, 0.66], 0)}{blob([0.2, 0.5, 0.35], [0.32, 0.18, 0.25], 1)}{blob([-0.18, 0.5, 0.36], [0.3, 0.17, 0.24], 2)}</group>;
    case 'swoop': return <group>{blob([0, 0.44, -0.05], [0.67, 0.34, 0.67], 0)}{blob([0.15, 0.62, 0.28], [0.5, 0.2, 0.34], 1)}{blob([-0.35, 0.56, 0.3], [0.28, 0.2, 0.25], 2)}</group>;
    case 'slick': return <group>{blob([0, 0.45, -0.05], [0.66, 0.3, 0.66], 0)}{blob([0.05, 0.62, 0.3], [0.48, 0.16, 0.3], 1)}{blob([0, 0.38, 0.52], [0.22, 0.16, 0.1], 2)}</group>;
    case 'curly': return <group>{Array.from({ length: 11 }).map((_, i) => { const a = (i / 11) * Math.PI * 2; return blob([Math.cos(a) * 0.48, 0.48 + (i % 2) * 0.1, Math.sin(a) * 0.48 - 0.05], [0.3, 0.28, 0.3], i); })}{blob([0, 0.66, 0], [0.5, 0.3, 0.5], 99)}</group>;
    case 'afro': return <group>{blob([0, 0.62, -0.08], [0.92, 0.72, 0.88], 0)}</group>;
    case 'puff': return <group>{blob([0, 0.5, -0.05], [0.68, 0.36, 0.68], 0)}{blob([-0.55, 0.15, 0], [0.28, 0.34, 0.3], 1)}{blob([0.55, 0.15, 0], [0.28, 0.34, 0.3], 2)}{blob([0, 0.82, -0.1], [0.35, 0.28, 0.35], 3)}</group>;
    case 'bun': return <group>{blob([0, 0.44, -0.05], [0.66, 0.32, 0.66], 0)}{blob([0, 0.85, -0.2], [0.3, 0.26, 0.3], 1)}</group>;
    default: return null;
  }
};

const HatMesh: React.FC<{ hat: Hat; color: string; accent: string }> = ({ hat, color, accent }) => {
  if (hat === 'beanie') return (
    // knit cap: soft dome + folded cuff that sits just ABOVE the eyes, star badge on the cuff
    <group>
      <mesh position={[0, 0.3, -0.02]} scale={[1, 0.78, 1]} castShadow><sphereGeometry args={[0.7, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />{plastic(color, 0.85)}</mesh>
      <mesh position={[0, 0.33, -0.02]} castShadow><cylinderGeometry args={[0.715, 0.7, 0.3, 40]} />{plastic(color, 0.85)}</mesh>
      <mesh geometry={starGeo} position={[0, 0.36, 0.7]} scale={1.15}><meshStandardMaterial color={accent} roughness={0.5} /></mesh>
    </group>
  );
  if (hat === 'party') {
    const tex = textTex(`party-${color}-${accent}`, 64, 256, (ctx) => { for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? accent : color; ctx.fillRect(0, i * 32, 64, 32); } });
    return (
      <group position={[0.1, 0.78, 0]} rotation={[0, 0, -0.18]}>
        <mesh castShadow><coneGeometry args={[0.36, 0.95, 32]} /><meshStandardMaterial map={tex ?? undefined} roughness={0.6} /></mesh>
        <mesh position={[0, 0.5, 0]}><sphereGeometry args={[0.11, 16, 12]} />{plastic('#ffffff', 0.9)}</mesh>
      </group>
    );
  }
  if (hat === 'tophat') return (
    <group position={[0, 0.58, 0]}>
      <mesh castShadow><cylinderGeometry args={[0.88, 0.88, 0.06, 40]} />{plastic(color, 0.35)}</mesh>
      <mesh position={[0, 0.42, 0]} castShadow><cylinderGeometry args={[0.52, 0.52, 0.84, 40]} />{plastic(color, 0.35)}</mesh>
      <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.535, 0.535, 0.16, 40]} />{plastic(accent, 0.5)}</mesh>
    </group>
  );
  if (hat === 'cap') return (
    <group position={[0, 0.3, 0]}>
      <mesh castShadow scale={[1, 0.6, 1]}><sphereGeometry args={[0.68, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />{plastic(color, 0.7)}</mesh>
      <mesh position={[0, 0.02, 0.72]} castShadow><boxGeometry args={[0.9, 0.05, 0.55]} />{plastic(accent, 0.7)}</mesh>
    </group>
  );
  if (hat === 'beret') return <mesh position={[0, 0.58, 0]} scale={[1, 0.32, 1]} castShadow><sphereGeometry args={[0.75, 28, 16]} />{plastic(color, 0.85)}</mesh>;
  if (hat === 'crown') return (
    <group position={[0, 0.62, 0]}>
      <mesh castShadow><cylinderGeometry args={[0.58, 0.58, 0.3, 40, 1, true]} /><meshStandardMaterial color="#e8b53a" metalness={0.9} roughness={0.25} side={THREE.DoubleSide} /></mesh>
    </group>
  );
  return null;
};

const Arm: React.FC<{ side: 1 | -1; rot: [number, number, number]; y0: number; look: Look }> = ({ side, rot, y0, look }) => (
  <group position={[side * 1.5, y0 + 1.5, 0]} rotation={rot}>
    <RoundedBox args={[0.98, 1.5, 0.98]} radius={R} smoothness={3} position={[0, -0.25, 0]} castShadow receiveShadow>{plastic(look.shirt)}</RoundedBox>
    <RoundedBox args={[0.96, 0.56, 0.96]} radius={R} smoothness={3} position={[0, -1.22, 0]} castShadow receiveShadow>{plastic(look.skin, 0.5)}</RoundedBox>
  </group>
);
const Leg: React.FC<{ side: 1 | -1; rot: number; y0: number; look: Look }> = ({ side, rot, y0, look }) => (
  <group position={[side * 0.5, y0, 0]} rotation={[rot, 0, 0]}>
    <RoundedBox args={[0.98, 2, 0.98]} radius={R} smoothness={3} position={[0, -1, 0]} castShadow receiveShadow>{plastic(look.pants, 0.62)}</RoundedBox>
    {look.shoes && <RoundedBox args={[1.0, 0.36, 1.02]} radius={R} smoothness={3} position={[0, -1.82, 0.01]} castShadow>{plastic(look.shoes, 0.5)}</RoundedBox>}
  </group>
);

// Soft dark blob under every character: grounds them so nobody looks like they float.
const blobTex = (() => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!; const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();

const smooth = (x: number) => x * x * (3 - 2 * x);
/** 0..1 pulse that rises and falls smoothly (sin² shaped) – used for gestures so they ease in and out. */
const pulse = (f: number, k: number) => { const v = Math.sin(f * k); return v * v; };

export const BlockyCharacter: React.FC<{
  look: Look;
  expression?: FaceExpression;
  action?: Action;
  t?: number;               // time in frames (drive with useCurrentFrame)
  position?: [number, number, number];
  rotationY?: number;
  headYaw?: number;         // extra head turn (e.g. to look at someone)
  scale?: number;
  phase?: number;           // offset so crowds don't move in sync
  talking?: boolean;        // flap the mouth (defaults to true for action 'talk')
  blink?: boolean;          // natural blinking (default true)
}> = ({ look, expression = 'smile', action = 'idle', t = 0, position = [0, 0, 0], rotationY = 0, headYaw = 0, scale = 1, phase = 0, talking, blink = true }) => {
  const f = t + phase * 37;
  const s = (k: number, o = 0) => Math.sin(f * k + o);

  // ---- face life: blink every ~3.5 s (3 frames), mouth flap while talking ----
  const blinkCycle = 105 + Math.floor(phase * 13) % 30;
  const isBlink = blink && ((f % blinkCycle) + blinkCycle) % blinkCycle < 3;
  const isTalking = talking ?? action === 'talk';
  const mouth: 0 | 1 | 2 = isTalking ? ([2, 1, 2, 0, 1, 2, 1, 0] as const)[Math.floor(((f / 3) % 8 + 8) % 8)] : 0;
  const face = useMemo(() => faceTexture(expression, look.face, { blink: isBlink, mouth }), [expression, look.face, isBlink, mouth]);
  const print = useMemo(() => printTexture(look), [look]);

  // ---- layered, non-stiff motion. R6 limbs stay rigid, but the body breathes, shifts weight,
  //      twists and leans, the head nods/tilts/looks around, and gestures ease in and out. ----
  let la: [number, number, number] = [0, 0, -0.06], ra: [number, number, number] = [0, 0, 0.06];
  let ll = 0, rl = 0, bodyY = 0, hipY = 2;
  let lean = 0, twist = 0, sway = 0;                 // upper body (pivot at hips)
  let nod = 0, tilt = 0, gaze = 0;                   // head
  const breathe = 1 + s(0.09) * 0.012;
  // idle base layer shared by everyone
  sway = s(0.035, 1) * 0.025; tilt = s(0.05, 2) * 0.05; gaze = s(0.022, 3) * 0.18; nod = s(0.07) * 0.02;
  la = [s(0.06) * 0.05, 0, -0.06 - pulse(f, 0.03) * 0.04]; ra = [-s(0.06) * 0.05, 0, 0.06 + pulse(f, 0.03) * 0.04];

  switch (action) {
    case 'talk': {
      const g1 = pulse(f, 0.11), g2 = pulse(f + 20, 0.09);
      la = [-0.15 - g1 * 0.55, 0.1, -0.12 - g1 * 0.15]; ra = [-0.05 - g2 * 0.35, -0.1, 0.1 + g2 * 0.12];
      nod = s(0.22) * 0.06; tilt = s(0.06) * 0.08; twist = s(0.05) * 0.08; lean = 0.03; break;
    }
    case 'walk': {
      const w = s(0.3) * 0.6;
      la = [w, 0, -0.05]; ra = [-w, 0, 0.05]; ll = -w; rl = w;
      bodyY = Math.abs(Math.cos(f * 0.3)) * 0.1; twist = -s(0.3) * 0.09; nod = Math.cos(f * 0.6) * 0.03; lean = 0.05; gaze = s(0.02) * 0.12; break;
    }
    case 'run': {
      const w = s(0.5) * 1.0;
      la = [w, 0, -0.1]; ra = [-w, 0, 0.1]; ll = -w * 0.85; rl = w * 0.85;
      bodyY = Math.abs(Math.cos(f * 0.5)) * 0.2; twist = -s(0.5) * 0.14; lean = 0.18; nod = 0.08; break;
    }
    case 'wave': {
      const w = s(0.35);
      ra = [-0.2, 0, 2.55 + w * 0.32]; la = [0.05, 0, -0.08];
      sway = -0.05 + w * 0.02; tilt = 0.1 + w * 0.04; twist = 0.08; break;
    }
    case 'cheer': {
      const a1 = pulse(f, 0.16), a2 = pulse(f + 10, 0.16);
      la = [-0.2, 0, -2.4 - a1 * 0.45]; ra = [-0.2, 0, 2.4 + a2 * 0.45];
      nod = -0.08 + s(0.32) * 0.06; sway = s(0.16) * 0.05; tilt = s(0.16) * 0.08; break;
    }
    case 'holdOut': la = [-1.45 + s(0.08) * 0.04, 0, -0.05]; ra = [-1.45 - s(0.08) * 0.04, 0, 0.05]; lean = 0.04; break;
    case 'point': ra = [-1.5 + s(0.1) * 0.03, 0.15, 0]; twist = 0.12; lean = 0.04; nod = 0.04; break;
    case 'shrug': { const k = smooth(pulse(f, 0.07)); la = [-0.35, 0, -0.35 - k * 0.3]; ra = [-0.35, 0, 0.35 + k * 0.3]; tilt = 0.12 * k; bodyY = k * 0.06; break; }
    case 'panic': la = [-2.8 + s(0.7) * 0.35, 0, -0.35]; ra = [-2.8 - s(0.7) * 0.35, 0, 0.35]; ll = s(0.7) * 0.45; rl = -s(0.7) * 0.45; bodyY = Math.abs(s(0.7)) * 0.12; tilt = s(0.35) * 0.15; gaze = s(0.2) * 0.4; break;
    case 'sit': ll = -1.5; rl = -1.5; hipY = 1.25; la = [-0.6, 0, -0.05]; ra = [-0.6, 0, 0.05]; break;
    case 'headScratch': ra = [-2.5, 0, 0.85 + s(0.6) * 0.08]; tilt = -0.14; gaze = 0.1; break;
    case 'dance': {
      const b = s(0.25);
      la = [-0.3, 0, -1.6 - b * 0.8]; ra = [-0.3, 0, 1.6 - b * 0.8];
      sway = b * 0.1; twist = s(0.125) * 0.18; nod = Math.abs(s(0.25)) * 0.1 - 0.05; tilt = -b * 0.1; ll = Math.max(0, b) * 0.25; rl = Math.max(0, -b) * 0.25; break;
    }
    case 'tPose': la = [0, 0, -Math.PI / 2]; ra = [0, 0, Math.PI / 2]; break;
  }
  const y0 = hipY + bodyY;

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {blobTex && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}><planeGeometry args={[3.4, 2.4]} /><meshBasicMaterial map={blobTex} transparent depthWrite={false} opacity={0.8} /></mesh>}
      {/* upper body pivots at the hips: lean (x), twist (y), weight-shift sway (z) */}
      <group position={[0, y0, 0]} rotation={[lean, twist, sway]}>
        <group scale={[1, breathe, 1]}>
          <RoundedBox args={[2, 2, 1]} radius={R} smoothness={3} position={[0, 1, 0]} castShadow receiveShadow>{plastic(look.shirt)}</RoundedBox>
          {print && (
            <mesh position={[0, 1, 0.505]}>
              <planeGeometry args={[1.84, 1.84]} />
              <meshStandardMaterial map={print} transparent roughness={0.6} polygonOffset polygonOffsetFactor={-2} />
            </mesh>
          )}
          {look.accessory === 'pearls' && Array.from({ length: 13 }).map((_, i) => {
            const a = (i / 12) * Math.PI; return <mesh key={i} position={[Math.cos(a) * 0.55, 1.9 - Math.sin(a) * 0.35, 0.55]}><sphereGeometry args={[0.08, 10, 8]} /><meshStandardMaterial color="#f3e6d6" roughness={0.25} /></mesh>;
          })}
          {look.accessory === 'medallion' && <group position={[0, 1.55, 0.53]}><mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.22, 0.22, 0.05, 28]} /><meshStandardMaterial color="#e8b53a" metalness={0.8} roughness={0.3} /></mesh><mesh position={[0, 0, 0.03]}><circleGeometry args={[0.14, 24]} /><meshStandardMaterial color="#e01b1b" emissive="#7a0000" /></mesh></group>}
          {look.accessory === 'cape' && <mesh position={[0, 2.4, -0.55]} rotation={[-0.1, 0, 0]} castShadow><coneGeometry args={[1.6, 1.4, 3, 1, true, Math.PI / 6]} /><meshStandardMaterial color="#d41f1f" side={THREE.DoubleSide} roughness={0.5} /></mesh>}
        </group>
        <Arm side={-1} rot={la} y0={0} look={look} />
        <Arm side={1} rot={ra} y0={0} look={look} />
        {/* head: sits on the torso; nods, tilts and glances around */}
        <group position={[0, 2.0, 0]} rotation={[nod, headYaw + gaze, tilt]}>
          <group position={[0, 0.6, 0]}>
            <mesh geometry={headGeo} castShadow receiveShadow>{plastic(look.skin, 0.5)}</mesh>
            {face && (
              <mesh geometry={faceGeo} position={[0, -0.04, 0]}>
                <meshStandardMaterial map={face} transparent roughness={0.5} polygonOffset polygonOffsetFactor={-2} />
              </mesh>
            )}
            {look.hair && look.hair !== 'none' && <HairMesh hair={look.hair} color={look.hairColor ?? '#3b2618'} />}
            {look.hat && look.hat !== 'none' && <HatMesh hat={look.hat} color={look.hatColor ?? '#2343c9'} accent={look.hatAccent ?? '#f5c542'} />}
          </group>
        </group>
      </group>
      <Leg side={-1} rot={ll} y0={y0} look={look} />
      <Leg side={1} rot={rl} y0={y0} look={look} />
    </group>
  );
};

// ---------- ready-made cast in the reference palette ----------
export const SKIN = { classic: '#f6d09c', light: '#f6d7b0', pale: '#eef0f5', tan: '#c98e5a', brown: '#8a5a3c', dark: '#5c3a26' };

/**
 * Main character ("mascot"). Default colour is YELLOW; the user may pick ANY colour.
 * Beanie + hoodie + pants follow the chosen colour; print/star colour auto-contrasts.
 */
export function mascotLook(color = '#f7c51e', slogan = 'di kota ini!', opts: Partial<Look> = {}): Look {
  const c = new THREE.Color(color);
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  const ink = lum > 0.45 ? '#1f2f7a' : '#f7c51e';          // navy on light colours, yellow on dark
  const pants = `#${c.clone().offsetHSL(0, 0, lum > 0.45 ? -0.12 : -0.06).getHexString()}`;
  return { skin: SKIN.classic, shirt: color, pants, hat: 'beanie', hatColor: color, hatAccent: ink, print: 'hoodie', printColor: ink, shirtText: slogan, shoes: '#f5f5f5', ...opts };
}
export const MASCOT: Look = mascotLook();

export const CAST: Record<string, Look> = {
  partyGirl: { skin: SKIN.classic, shirt: '#e0457b', pants: '#2f6fd1', hair: 'puff', hairColor: '#e08a2e', hat: 'party', hatColor: '#3fbf6b', hatAccent: '#ffffff', shoes: '#ffffff' },
  greenKid: { skin: SKIN.classic, shirt: '#7ccf9a', pants: '#e9e2d0', hair: 'curly', hairColor: '#e08a2e', hat: 'party', hatColor: '#7ccf9a', hatAccent: '#ffffff' },
  granny: { skin: SKIN.pale, shirt: '#e7b6dd', pants: '#e7b6dd', hair: 'bun', hairColor: '#f2f2f2', face: { glasses: true } },
  gentleman: { skin: SKIN.brown, shirt: '#36406b', pants: '#36406b', print: 'suit', hat: 'beret', hatColor: '#7c8794', face: { beard: '#2a1a12' } },
  cop: { skin: SKIN.classic, shirt: '#3d4fa8', pants: '#2b3570', hat: 'cap', hatColor: '#2b3570', hatAccent: '#1d2550', shoes: '#1b1b1b' },
  scientist: { skin: SKIN.pale, shirt: '#f3f3f3', pants: '#f3f3f3', print: 'labcoat', hair: 'afro', hairColor: '#f5f5f5' },
  richMan: { skin: SKIN.classic, shirt: '#e5b93b', pants: '#e5b93b', hat: 'tophat', hatColor: '#e5b93b', hatAccent: '#d23a3a' },
  nerd: { skin: SKIN.classic, shirt: '#2fb3a6', pants: '#38507a', hair: 'swoop', hairColor: '#7a4a24', face: { glasses: true } },
  jock: { skin: SKIN.tan, shirt: '#f2d43c', pants: '#8b8f99', hair: 'short', hairColor: '#1b1b1b', number: '6', printColor: '#3a8f3a' },
  vampire: { skin: SKIN.pale, shirt: '#2a2a36', pants: '#2a2a36', hair: 'slick', hairColor: '#1a1a22', print: 'suit', accessory: 'medallion', face: { eyeColor: '#c01818' } },
};
