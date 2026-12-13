import React, { useMemo } from 'react';
import { random } from 'remotion';
import { BlockyCharacter, Look, Action, Hair, Hat, SKIN, Print } from './BlockyCharacter';
import { FaceExpression } from './Face';

type V3 = [number, number, number];

// Bright, saturated wardrobe like the reference extras (never grey/muddy).
const SHIRTS = ['#e0457b', '#2f9e5a', '#f2b632', '#3b82f6', '#8e5cd9', '#ef4444', '#14b8a6', '#f97316', '#ec4899', '#22c55e', '#facc15', '#60a5fa'];
const PANTS = ['#1e3a8a', '#334155', '#f1f5f9', '#7c2d12', '#0f766e', '#1f2937', '#9ca3af', '#5b21b6'];
const HAIRC = ['#2a1a12', '#5a3418', '#e08a2e', '#111111', '#f2d16b', '#7a4a24', '#f5f5f5'];
const HAIRS: Hair[] = ['short', 'swoop', 'curly', 'afro', 'bun', 'puff', 'slick'];
const HATS: Hat[] = ['none', 'none', 'none', 'party', 'cap', 'tophat', 'beret'];
const SKINS = [SKIN.classic, SKIN.light, SKIN.pale, SKIN.tan, SKIN.brown, SKIN.dark];
const FACES: FaceExpression[] = ['smile', 'grin', 'laugh', 'smile', 'grin', 'wink', 'neutral'];

// NPC clothes are never plain: every extra gets a pattern or detail on the shirt front.
const PRINTS: Print[] = ['stripes', 'plaid', 'polka', 'polo', 'graphic', 'jacket', 'raglan', 'flannel', 'hoodie', 'graphic', 'stripes', 'overalls'];
const ACCENTS = ['#ffffff', '#141414', '#f5c542', '#1e3a8a', '#ef4444', '#f472b6', '#22c55e'];
const pick = <T,>(arr: T[], seed: string) => arr[Math.floor(random(seed) * arr.length) % arr.length];

/** Deterministic random extra. */
export function extraLook(seed: string, party = false): Look {
  const hat = party && random(`${seed}ph`) > 0.35 ? 'party' : pick(HATS, `${seed}hat`);
  const shirt = pick(SHIRTS, `${seed}sh`);
  return {
    skin: pick(SKINS, `${seed}sk`), shirt, pants: pick(PANTS, `${seed}pa`),
    print: pick(PRINTS, `${seed}pr`), printColor: ACCENTS.filter((c) => c !== shirt)[Math.floor(random(`${seed}pc`) * 6)],
    shoes: random(`${seed}so`) > 0.5 ? '#f5f5f5' : undefined,
    hair: hat === 'tophat' || hat === 'cap' ? 'none' : pick(HAIRS, `${seed}hr`), hairColor: pick(HAIRC, `${seed}hc`),
    hat, hatColor: pick(SHIRTS, `${seed}htc`), hatAccent: '#ffffff',
    face: { glasses: random(`${seed}gl`) > 0.82 },
  };
}

/**
 * A crowd of extras scattered in a rectangle, all facing `lookAt` (or random),
 * each with its own phase so nobody moves in sync. Reference scenes are BUSY:
 * use 8–30 extras for any town / festival / party moment.
 */
export const Crowd: React.FC<{
  seed: string; count: number; area: [number, number, number, number]; // xMin xMax zMin zMax
  t: number; y?: number; lookAt?: V3; actions?: Action[]; party?: boolean; scale?: number; minGap?: number;
}> = ({ seed, count, area, t, lookAt, actions = ['idle', 'talk', 'cheer', 'wave', 'idle', 'dance'], party = false, scale = 1, minGap = 2.4, y = 0 }) => {
  const people = useMemo(() => {
    const out: { p: V3; look: Look; action: Action; face: FaceExpression; ry: number }[] = [];
    let tries = 0;
    while (out.length < count && tries < count * 30) {
      tries++;
      const i = tries;
      const x = area[0] + random(`${seed}x${i}`) * (area[1] - area[0]);
      const z = area[2] + random(`${seed}z${i}`) * (area[3] - area[2]);
      if (out.some((o) => Math.hypot(o.p[0] - x, o.p[2] - z) < minGap * scale)) continue;
      const ry = lookAt ? Math.atan2(lookAt[0] - x, lookAt[2] - z) + (random(`${seed}r${i}`) - 0.5) * 0.5 : random(`${seed}r${i}`) * Math.PI * 2;
      out.push({ p: [x, y, z], look: extraLook(`${seed}${i}`, party), action: pick(actions, `${seed}a${i}`), face: pick(FACES, `${seed}f${i}`), ry });
    }
    return out;
  }, [seed, count, area.join(), lookAt?.join(), party, scale, minGap]);
  return <group>{people.map((o, i) => <BlockyCharacter key={i} look={o.look} expression={o.face} action={o.action} t={t} position={o.p} rotationY={o.ry} phase={i * 1.7} scale={scale} />)}</group>;
};
