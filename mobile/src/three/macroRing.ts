import * as THREE from 'three';
import { palette } from '../theme/tokens';

/**
 * Recipe sheet: 3D macro ring (protein/carbs/fat share of kcal), ported from initRing().
 * Camera: fov 30, position (0, 3.4, 3.9), lookAt (0, -0.1, 0). Same light rig as the bowl.
 * Shadow plane at y=-0.25, ShadowMaterial opacity 0.18. Canvas height 200 inside the nutrition card,
 * DOM overlay centered on top: kcal (Montserrat 900 30) + "KCAL" label.
 * Grow-in: arcs sweep from 0 → full over 1.2s, easeOutQuart. Group spins +0.0025 rad/frame; drag spins it.
 * Focus (legend tap): focused arc tube 0.20 → 0.26 and lifts 0.12 outward + 0.14 toward camera (lerp 0.15/frame).
 */
export type Macro = { grams: number; kcal: number; color: string };
export const macrosFrom = (p: number, c: number, f: number): Macro[] => [
  { grams: p, kcal: p * 4, color: palette.protein },
  { grams: c, kcal: c * 4, color: palette.carbs },
  { grams: f, kcal: f * 9, color: palette.fat },
];

export function buildRing() {
  const group = new THREE.Group();
  const mats = [0, 1, 2].map(() => new THREE.MeshPhysicalMaterial({ roughness: .28, clearcoat: 1, clearcoatRoughness: .15 }));
  let arcs: THREE.Mesh[] = [];
  const focusAnim = [0, 0, 0];
  const GAP = .07;

  function rebuild(macros: Macro[], growth: number, focus: number) {
    let changed = growth < 1;
    for (let i = 0; i < 3; i++) { const prev = focusAnim[i]; focusAnim[i] += ((focus === i ? 1 : 0) - prev) * .15; if (Math.abs(focusAnim[i] - prev) > .001) changed = true; }
    if (!changed && arcs.length) return;
    arcs.forEach(m => { group.remove(m); m.geometry.dispose(); }); arcs = [];
    const total = macros.reduce((a, m) => a + m.kcal, 0) || 1;
    let start = 0;
    macros.forEach((d, i) => {
      const frac = d.kcal / total; const arc = Math.max(.01, frac * Math.PI * 2 * growth - GAP); const f = focusAnim[i];
      const m = new THREE.Mesh(new THREE.TorusGeometry(1.05, .2 + f * .06, 24, 120, arc), mats[i]);
      mats[i].color.set(d.color);
      m.rotation.z = start * growth + GAP / 2;
      const mid = m.rotation.z + arc / 2;
      m.position.set(Math.cos(mid) * f * .12, Math.sin(mid) * f * .12, f * .14);
      m.castShadow = true; group.add(m); arcs.push(m);
      start += frac * Math.PI * 2;
    });
  }

  return {
    group,
    /** call every frame. t = seconds since sheet opened / recipe changed */
    update(macros: Macro[], t: number, focus: number, rotY: number, tilt: number) {
      const p = Math.min(1, t / 1.2); const e = 1 - Math.pow(1 - p, 4);
      rebuild(macros, e, focus);
      group.rotation.set(-Math.PI / 2 + .1 + tilt, 0, rotY);
    },
  };
}
