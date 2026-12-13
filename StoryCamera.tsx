import React, { useMemo } from 'react';
import * as THREE from 'three';
import { PerspectiveCamera } from '@react-three/drei';
type V3 = [number, number, number];
const lerp = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** smootherstep: zero velocity AND zero acceleration at both ends → no jolt at the start/end of a move */
export const ease = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (k * 6 - 15) + 10); };
/**
 * Deterministic, smooth camera.
 *  - p: raw 0..1 progress through the shot (eased here with smootherstep).
 *  - Moves are slow: a dolly / push-in / crane of ~4–10% of the subject distance per shot.
 *  - float: a tiny two-frequency drift (like a stabilised gimbal) so even "static" shots breathe.
 *    Amplitude scales with the distance to the target, so close-ups don't shake.
 *  - near plane scales with distance (5%): keeps depth precision high so roads, decals and coplanar
 *    details never z-fight / flicker in wide aerial shots.
 */
export const StoryCamera: React.FC<{ from: V3; to?: V3; look: V3; lookTo?: V3; p: number; fov?: number; roll?: number; t?: number; float?: number }> =
  ({ from, to, look, lookTo, p, fov = 50, roll = 0, t = 0, float = 1 }) => {
    const k = ease(p);
    const base = lerp(from, to ?? from, k), tgt = lerp(look, lookTo ?? look, k);
    const d = Math.hypot(base[0] - tgt[0], base[1] - tgt[1], base[2] - tgt[2]);
    const a = 0.004 * d * float;
    const eye: V3 = [base[0] + Math.sin(t * 0.045) * a, base[1] + Math.sin(t * 0.061 + 1) * a * 0.7, base[2] + Math.sin(t * 0.037 + 2) * a * 0.5];
    const q = useMemo(() => {
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...eye), new THREE.Vector3(...tgt), new THREE.Vector3(0, 1, 0));
      const qq = new THREE.Quaternion().setFromRotationMatrix(m);
      if (roll) qq.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
      return [qq.x, qq.y, qq.z, qq.w] as [number, number, number, number];
    }, [eye.join(), tgt.join(), roll]);
    return <PerspectiveCamera makeDefault fov={fov} position={eye} quaternion={q} near={Math.min(12, Math.max(0.3, d * 0.05))} far={6000} />;
  };
