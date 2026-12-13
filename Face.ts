import * as THREE from 'three';

export type FaceExpression =
  | 'smile' | 'grin' | 'laugh' | 'wink' | 'shocked' | 'scared' | 'worried'
  | 'sad' | 'crying' | 'derp' | 'smug' | 'angry' | 'neutral' | 'robot';

export interface FaceOptions {
  glasses?: boolean;      // thick black rectangular frames drawn on the decal
  beard?: string;         // beard colour, drawn as a decal (reference "gentleman")
  blush?: boolean;
  eyeColor?: string;      // e.g. red for vampire
}

// Canvas covers the front 2.2 rad of the cylinder head (≈ 1.37 x 1.0 units).
// 512 x 374 px  → ~374 px per unit.  Face centre (256, 200).
const W = 512, H = 374;
const INK = '#141414';
const MOUTH = '#d7262b';

const cache = new Map<string, THREE.CanvasTexture>();

function ovalEye(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1, color = INK) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, 19 * s, 29 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(x + 5 * s, y - 11 * s, 5.5 * s, 7.5 * s, 0, 0, Math.PI * 2); ctx.fill();
}
function happyEye(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - 20, y + 10); ctx.lineTo(x, y - 10); ctx.lineTo(x + 20, y + 10); ctx.stroke();
}
function sadEye(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y - 6, 18, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
}
function whiteEye(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, px: number, py: number, iris = INK) {
  ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = iris; ctx.beginPath(); ctx.arc(x + px, y + py, r * 0.5, 0, Math.PI * 2); ctx.fill();
}
/** Big open "D" mouth: red fill + thick black outline (the reference's signature grin). */
function openMouth(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, tongue = false) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy);
  ctx.quadraticCurveTo(cx, cy + 6, cx + w / 2, cy);
  ctx.bezierCurveTo(cx + w / 2, cy + h * 1.25, cx - w / 2, cy + h * 1.25, cx - w / 2, cy);
  ctx.closePath();
  ctx.fillStyle = MOUTH; ctx.fill();
  if (tongue) { ctx.save(); ctx.clip(); ctx.fillStyle = '#f07a8a'; ctx.beginPath(); ctx.ellipse(cx + 8, cy + h, w * 0.28, h * 0.45, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.stroke();
}
function oMouth(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.fillStyle = MOUTH; ctx.strokeStyle = INK; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.8, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}
function line(ctx: CanvasRenderingContext2D, pts: number[], w = 9) {
  ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}
function drop(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1) {
  ctx.fillStyle = '#5aa9e6'; ctx.strokeStyle = '#1f5f99'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - 16 * s);
  ctx.bezierCurveTo(x + 12 * s, y, x + 10 * s, y + 12 * s, x, y + 12 * s);
  ctx.bezierCurveTo(x - 10 * s, y + 12 * s, x - 12 * s, y, x, y - 16 * s);
  ctx.fill(); ctx.stroke();
}

/** Live state on top of the expression: blink (eyes shut for a few frames) and mouth flap while talking (0 = as drawn, 1 = small open, 2 = wide open). */
export interface FaceState { blink?: boolean; mouth?: 0 | 1 | 2 }
const CLOSED_EYES: FaceExpression[] = ['laugh', 'crying', 'robot'];
const NO_FLAP: FaceExpression[] = ['robot', 'shocked', 'scared'];

export function faceTexture(expr: FaceExpression, opt: FaceOptions = {}, st: FaceState = {}): THREE.CanvasTexture | null {
  const blink = !!st.blink && !CLOSED_EYES.includes(expr);
  const mouth = NO_FLAP.includes(expr) ? 0 : (st.mouth ?? 0);
  const key = `${expr}|${opt.glasses ? 1 : 0}|${opt.beard ?? ''}|${opt.blush ? 1 : 0}|${opt.eyeColor ?? ''}|${blink ? 1 : 0}|${mouth}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  const lx = 190, rx = 322, ey = 186, my = 250, cx = 256;
  const ec = opt.eyeColor;

  const beard = () => {
    if (!opt.beard) return;
    ctx.fillStyle = opt.beard;
    ctx.beginPath();
    ctx.moveTo(150, 205); ctx.lineTo(150, 300); ctx.quadraticCurveTo(256, 360, 362, 300); ctx.lineTo(362, 205);
    ctx.lineTo(330, 205); ctx.lineTo(330, 270); ctx.quadraticCurveTo(256, 290, 182, 270); ctx.lineTo(182, 205); ctx.closePath(); ctx.fill();
  };
  beard();
  if (opt.blush) {
    ctx.fillStyle = 'rgba(240,120,130,0.45)';
    ctx.beginPath(); ctx.ellipse(160, 215, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(352, 215, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
  }

  switch (expr) {
    case 'smile': ovalEye(ctx, lx, ey, 1, ec); ovalEye(ctx, rx, ey, 1, ec);
      ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, my - 30, 52, 0.22 * Math.PI, 0.78 * Math.PI); ctx.stroke(); break;
    case 'neutral': ovalEye(ctx, lx, ey, 1, ec); ovalEye(ctx, rx, ey, 1, ec); line(ctx, [cx - 26, my + 6, cx + 26, my + 6]); break;
    case 'grin': ovalEye(ctx, lx, ey, 1, ec); ovalEye(ctx, rx, ey, 1, ec); openMouth(ctx, cx, my - 6, 104, 52); break;
    case 'laugh': happyEye(ctx, lx, ey); happyEye(ctx, rx, ey); openMouth(ctx, cx, my - 8, 112, 58); break;
    case 'wink': ovalEye(ctx, lx, ey, 1, ec); line(ctx, [rx - 22, ey - 12, rx + 18, ey, rx - 22, ey + 12], 10); openMouth(ctx, cx, my - 6, 100, 50, true); break;
    case 'shocked': ovalEye(ctx, lx, ey - 4, 1.15, ec); ovalEye(ctx, rx, ey - 4, 1.15, ec); oMouth(ctx, cx, my + 12, 22); break;
    case 'scared': whiteEye(ctx, lx, ey, 30, 0, 2); whiteEye(ctx, rx, ey, 30, 0, 2); oMouth(ctx, cx, my + 22, 30);
      drop(ctx, 360, 120); break;
    case 'worried': ovalEye(ctx, lx, ey + 4, 0.9, ec); ovalEye(ctx, rx, ey + 4, 0.9, ec);
      line(ctx, [lx - 24, ey - 30, lx + 18, ey - 40]); line(ctx, [rx + 24, ey - 30, rx - 18, ey - 40]);
      line(ctx, [cx - 36, my + 14, cx - 18, my + 4, cx, my + 14, cx + 18, my + 4, cx + 36, my + 14], 8); break;
    case 'sad': ovalEye(ctx, lx, ey, 1, ec); ovalEye(ctx, rx, ey, 1, ec);
      ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, my + 44, 40, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke(); drop(ctx, lx - 4, ey + 46, 0.9); break;
    case 'crying': sadEye(ctx, lx, ey); sadEye(ctx, rx, ey);
      ctx.fillStyle = '#4f9fe0'; ctx.fillRect(lx - 9, ey + 4, 18, 150); ctx.fillRect(rx - 9, ey + 4, 18, 150);
      openMouth(ctx, cx, my + 2, 96, 46); break;
    case 'derp': whiteEye(ctx, lx, ey, 28, 6, -12); whiteEye(ctx, rx, ey + 4, 22, -6, -8);
      openMouth(ctx, cx + 4, my + 2, 70, 44, true); drop(ctx, lx - 44, ey + 58, 0.9); break;
    case 'smug': ovalEye(ctx, lx, ey + 4, 0.85, ec); ovalEye(ctx, rx, ey + 4, 0.85, ec);
      line(ctx, [lx - 24, ey - 22, lx + 22, ey - 12]); line(ctx, [rx + 24, ey - 22, rx - 22, ey - 12]);
      ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(cx - 34, my + 6); ctx.quadraticCurveTo(cx + 10, my + 26, cx + 40, my - 6); ctx.stroke(); break;
    case 'angry': ovalEye(ctx, lx, ey + 6, 0.85, ec); ovalEye(ctx, rx, ey + 6, 0.85, ec);
      line(ctx, [lx - 26, ey - 34, lx + 20, ey - 16], 11); line(ctx, [rx + 26, ey - 34, rx - 20, ey - 16], 11);
      ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(cx, my + 40, 34, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke(); break;
    case 'robot':
      ctx.fillStyle = INK; ctx.fillRect(lx - 36, ey - 30, 66, 56); ctx.fillRect(rx - 30, ey - 30, 66, 56);
      ctx.fillStyle = '#e8fbff'; ctx.fillRect(lx - 28, ey - 22, 50, 40); ctx.fillRect(rx - 22, ey - 22, 50, 40);
      ctx.fillStyle = INK; ctx.fillRect(cx - 70, my - 2, 140, 40); ctx.fillStyle = '#e8fbff'; ctx.fillRect(cx - 62, my + 6, 124, 24); break;
  }

  if (blink) {
    // eyes shut: wipe the eye band and draw soft closed lids
    ctx.clearRect(lx - 48, ey - 42, rx - lx + 96, 84);
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.lineCap = 'round';
    [lx, rx].forEach((x) => { ctx.beginPath(); ctx.arc(x, ey - 8, 20, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); });
  }
  if (mouth > 0) {
    // talking: replace the mouth with an open one (keeps the expression's eyes)
    ctx.clearRect(cx - 82, my - 44, 164, 110);
    ctx.save(); ctx.beginPath(); ctx.rect(cx - 82, my - 44, 164, 110); ctx.clip(); beard(); ctx.restore();
    if (mouth === 1) oMouth(ctx, cx, my + 10, 17); else openMouth(ctx, cx, my - 6, 86, 44);
  }
  if (opt.glasses) {
    ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.lineJoin = 'round';
    const g = (x: number) => { ctx.beginPath(); ctx.roundRect(x - 44, ey - 34, 88, 66, 10); ctx.stroke(); };
    g(lx); g(rx); line(ctx, [lx + 44, ey - 10, rx - 44, ey - 10], 9);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 1;
  cache.set(key, tex);
  return tex;
}
