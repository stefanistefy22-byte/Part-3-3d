import * as THREE from 'three';

// Procedural, deterministic canvas textures that give the "Roblox Future-lighting /
// Blender" look of the reference: siding, brick, shingles, herringbone pavers,
// noisy grass, asphalt, leafy foliage, bark. Cached per key (one GPU upload each).
const cache = new Map<string, THREE.Texture>();

const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const shade = (hex: string, amt: number) => {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return `#${c.getHexString()}`;
};

function make(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, r: () => number) => void, repeat: [number, number] = [1, 1]) {
  const k = `${key}|${repeat.join('x')}`;
  const hit = cache.get(k);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  draw(ctx, rng(key.length * 9973 + key.charCodeAt(0)));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 1;
  cache.set(k, tex);
  return tex;
}

const speckle = (ctx: CanvasRenderingContext2D, r: () => number, w: number, h: number, n: number, colA: string, colB: string, size = 2) => {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = r() > 0.5 ? colA : colB;
    ctx.globalAlpha = 0.08 + r() * 0.18;
    ctx.fillRect(r() * w, r() * h, size + r() * size, size + r() * size);
  }
  ctx.globalAlpha = 1;
};

/** Horizontal lap siding (grey-blue / white / beige houses). */
export const sidingTex = (base: string, rep: [number, number] = [1, 1]) =>
  make(`siding-${base}`, 256, 256, (ctx, r) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    speckle(ctx, r, 256, 256, 900, shade(base, -0.12), shade(base, 0.08), 3);
    for (let y = 0; y < 256; y += 21) {
      ctx.fillStyle = shade(base, -0.2); ctx.fillRect(0, y, 256, 3);
      ctx.fillStyle = shade(base, 0.07); ctx.fillRect(0, y + 3, 256, 2);
    }
  }, rep);

/** Red/orange running-bond brick with light mortar. */
export const brickTex = (base = '#a4553f', rep: [number, number] = [1, 1]) =>
  make(`brick-${base}`, 256, 256, (ctx, r) => {
    ctx.fillStyle = '#d9cfc2'; ctx.fillRect(0, 0, 256, 256);
    const bh = 16, bw = 42;
    for (let row = 0; row < 256 / bh; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -bw; x < 256 + bw; x += bw) {
        ctx.fillStyle = shade(base, (r() - 0.5) * 0.14);
        ctx.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    speckle(ctx, r, 256, 256, 700, '#00000055', '#ffffff55', 2);
  }, rep);

/** Asphalt / slate roof shingles (rows of tabs, weathered). */
export const shingleTex = (base = '#6b4a3c', rep: [number, number] = [1, 1]) =>
  make(`shingle-${base}`, 256, 256, (ctx, r) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 18) {
      const off = (y / 18) % 2 ? 16 : 0;
      for (let x = -32; x < 288; x += 32) {
        ctx.fillStyle = shade(base, (r() - 0.5) * 0.16);
        ctx.fillRect(x + off + 1, y + 1, 30, 16);
        ctx.fillStyle = shade(base, -0.18); ctx.fillRect(x + off, y + 15, 32, 3);
      }
    }
    // moss / weathering blotches (reference roofs look dusty)
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = r() > 0.5 ? '#e8e2d8' : shade(base, 0.2);
      ctx.globalAlpha = 0.12 + r() * 0.2;
      ctx.beginPath(); ctx.ellipse(r() * 256, r() * 256, 6 + r() * 18, 3 + r() * 8, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, rep);

/** Clay tile roof (terracotta wavy rows). */
export const clayTileTex = (rep: [number, number] = [1, 1]) =>
  make('claytile', 256, 256, (ctx, r) => {
    ctx.fillStyle = '#8f3d24'; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 22) for (let x = 0; x < 256; x += 22) {
      const g = ctx.createLinearGradient(x, 0, x + 22, 0);
      const b = shade('#b5523a', (r() - 0.5) * 0.12);
      g.addColorStop(0, shade(b, -0.15)); g.addColorStop(0.5, shade(b, 0.12)); g.addColorStop(1, shade(b, -0.15));
      ctx.fillStyle = g; ctx.fillRect(x, y, 22, 20);
    }
  }, rep);

/** Grey herringbone paver sidewalk – the single most recognisable ground texture in the reference. */
export const paverTex = (base = '#9aa0a6', rep: [number, number] = [1, 1]) =>
  make(`paver-${base}`, 256, 256, (ctx, r) => {
    ctx.fillStyle = shade(base, -0.28); ctx.fillRect(0, 0, 256, 256);
    const u = 16; // brick = 2u x 1u
    for (let i = -16; i < 32; i++) for (let j = -16; j < 32; j++) {
      const x = (i + j) * u, y = (j - i) * u;
      ctx.fillStyle = shade(base, (r() - 0.5) * 0.12);
      ctx.fillRect(x + 1.5, y + 1.5, 2 * u - 3, u - 3);
      ctx.fillStyle = shade(base, (r() - 0.5) * 0.12);
      ctx.fillRect(x + 2 * u + 1.5 - u, y + u + 1.5 - u, u - 3, 2 * u - 3);
    }
    speckle(ctx, r, 256, 256, 500, '#00000066', '#ffffff66', 2);
  }, rep);

/** Grass with clumpy noise (not a flat green). */
export const grassTex = (base = '#4e8a32', rep: [number, number] = [1, 1]) =>
  make(`grass-${base}`, 256, 256, (ctx, r) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    speckle(ctx, r, 256, 256, 2600, shade(base, -0.12), shade(base, 0.1), 3);
  }, rep);

export const asphaltTex = (rep: [number, number] = [1, 1]) =>
  make('asphalt', 256, 256, (ctx, r) => {
    ctx.fillStyle = '#3d3f44'; ctx.fillRect(0, 0, 256, 256);
    speckle(ctx, r, 256, 256, 3000, '#2a2b2f', '#5a5c61', 1.5);
  }, rep);

/** Full-width road surface with the markings PAINTED INTO the texture (double yellow dashes + white parking edge lines).
 *  Thin marking meshes shimmer/flicker ("glitch") in wide shots because they are sub-pixel and z-fight with the asphalt;
 *  a mipmapped texture filters smoothly at any distance. One tile = 10 env wide × 8 env long (2 dashes). */
export const roadTex = (rep: [number, number] = [1, 1]) =>
  make('road', 512, 256, (ctx, r) => {
    ctx.fillStyle = '#3d3f44'; ctx.fillRect(0, 0, 512, 256);
    speckle(ctx, r, 512, 256, 6000, '#2a2b2f', '#5a5c61', 1.5);
    ctx.fillStyle = '#e8c22e';
    for (const x of [256 - 9.2, 256 + 9.2]) for (const y of [16, 144]) ctx.fillRect(x - 4, y, 8, 64);
    ctx.fillStyle = '#e9e9e4';
    for (const x of [256 - 140.8, 256 + 140.8]) ctx.fillRect(x - 3, 0, 6, 256);
  }, rep);

/** Dense leaf texture for tree canopies / bushes. */
export const leafTex = (base = '#3f7d2b', rep: [number, number] = [1, 1]) =>
  make(`leaf-${base}`, 256, 256, (ctx, r) => {
    ctx.fillStyle = shade(base, -0.08); ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = shade(base, (r() - 0.45) * 0.3);
      ctx.beginPath(); ctx.ellipse(r() * 256, r() * 256, 3 + r() * 4, 2 + r() * 2, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
  }, rep);

export const barkTex = (rep: [number, number] = [1, 1]) =>
  make('bark', 128, 256, (ctx, r) => {
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = r() > 0.5 ? '#4a321f' : '#86603e';
      ctx.fillRect(r() * 128, 0, 2 + r() * 4, 256);
    }
  }, rep);

/** Vertical sky gradient used on a big inverted sphere. */
export const skyTex = (top: string, mid: string, horizon: string) =>
  make(`sky-${top}-${mid}-${horizon}`, 4, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top); g.addColorStop(0.38, mid); g.addColorStop(0.5, horizon); g.addColorStop(1, horizon);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
  });

/** Generic printed-text texture (signs, posters, shirt prints). */
export function textTex(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  return make(`txt-${key}`, w, h, (ctx) => draw(ctx));
}
