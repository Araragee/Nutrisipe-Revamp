import * as THREE from 'three';

/**
 * Landing hero: ceramic poke/buddha bowl assembled from ingredients.
 * Ported 1:1 from initBowl() in Sizzl Mobile.dc.html. Renderer-agnostic — use with
 * @react-three/fiber/native (<primitive object={bowl.root} />) or raw expo-gl.
 *
 * Camera: PerspectiveCamera fov 31, position (0, 4.5, 5.6), lookAt (0, 0.42, 0)
 * Lights: Hemisphere(0xfff1e0, 0x3a2a20, 0.85); Directional key 0xffe2c4 @2.6 from (3,6,4) casting soft shadows
 *         (mapSize 1024, frustum ±3, radius 6, bias -0.0006); Directional rim 0xff8c42 @1.4 from (-4,2.5,-3)
 * Ground: 12×12 plane, ShadowMaterial opacity 0.45. Tone mapping ACESFilmic, exposure 1.05, sRGB output.
 * Perf: on low-end Android merge quinoa/sesame/cabbage into InstancedMesh (≈200 meshes otherwise).
 */

export type IngredientInfo = { label: string; sub: string };
export type Bowl = {
  root: THREE.Group;
  groups: THREE.Group[];                 // raycast targets; userData: IngredientInfo
  update: (tSeconds: number) => void;    // drop-in assembly animation
  pop: (g: THREE.Group, nowMs: number) => void; // hop the tapped ingredient group
};

export function buildBowl(): Bowl {
  const root = new THREE.Group();
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  const outer = [V(0, .1), V(.5, .1), V(.6, .02), V(.7, 0), V(.76, .06), V(1.0, .2), V(1.28, .4), V(1.48, .63), V(1.58, .84), V(1.6, .9)];
  const inner = [V(1.6, .9), V(1.55, .93), V(1.5, .86), V(1.4, .68), V(1.2, .48), V(.9, .33), V(.45, .25), V(0, .23)];

  const bo = new THREE.Mesh(new THREE.LatheGeometry(outer, 96), new THREE.MeshPhysicalMaterial({ color: 0xece0d0, roughness: .62, clearcoat: .35, clearcoatRoughness: .5, side: THREE.DoubleSide }));
  bo.castShadow = true; root.add(bo);
  const bi = new THREE.Mesh(new THREE.LatheGeometry(inner, 96), new THREE.MeshPhysicalMaterial({ color: 0xfbf4ea, roughness: .28, clearcoat: 1, clearcoatRoughness: .12, side: THREE.DoubleSide }));
  bi.receiveShadow = true; root.add(bi);
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.553, .02, 12, 160), new THREE.MeshStandardMaterial({ color: 0xff6b35, roughness: .35 }));
  band.rotation.x = Math.PI / 2; band.position.y = .78; root.add(band);
  const bed = new THREE.Mesh(new THREE.SphereGeometry(1.42, 64, 24, 0, Math.PI * 2, 0, 1.15), new THREE.MeshStandardMaterial({ color: 0x3d6b2a, roughness: .9 }));
  bed.scale.y = .25; bed.position.y = .4; bed.receiveShadow = true; root.add(bed);

  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const surf = (r: number) => .4 + .355 * Math.sqrt(Math.max(0, 1 - (r / 1.42) ** 2));
  const mat = (c: number, r = .6, extra: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, ...extra });
  const groups: THREE.Group[] = [];
  const items: { m: THREE.Object3D; ty: number; d: number; s: THREE.Vector3 }[] = [];
  const G = (label: string, sub: string) => { const g = new THREE.Group(); g.userData = { label, sub }; root.add(g); groups.push(g); return g; };
  const place = (g: THREE.Group, obj: THREE.Object3D, a: number, r: number, yOff: number, delay: number) => {
    obj.position.set(Math.cos(a) * r, surf(r) + yOff, Math.sin(a) * r);
    obj.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.add(obj); items.push({ m: obj, ty: obj.position.y, d: delay + rnd() * .3, s: obj.scale.clone() }); obj.scale.setScalar(.0001);
  };
  const W = (i: number) => i * Math.PI / 3 + .3; // 6 wedges
  const inW = (i: number, rMin = .5, rMax = 1.16): [number, number] => [W(i) + (rnd() - .5) * .85, rMin + rnd() * (rMax - rMin)];

  const gGreens = G('Mixed greens', '15 kcal · 1g protein');
  const leafG = new THREE.SphereGeometry(1, 14, 10); const greens = [0x3f7a2e, 0x5a9c3c, 0x6fb24a, 0x2f6a22, 0x7cc44e];
  for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(leafG, mat(greens[i % 5], .55, { sheen: .5 })); const s = .7 + rnd() * .6; m.scale.set(.24 * s, .035, .13 * s); m.rotation.set((rnd() - .5) * .6, rnd() * 6.28, (rnd() - .5) * .6); place(gGreens, m, rnd() * 6.28, Math.sqrt(rnd()) * 1.25, .02, 0); }

  const gQ = G('Quinoa', '111 kcal · 20g carbs'); const qG = new THREE.SphereGeometry(.03, 8, 6); const qC = [0xefdcae, 0xe6c98d, 0xc9a46a, 0xb04a3a];
  for (let i = 0; i < 120; i++) { const [a, r] = inW(0); place(gQ, new THREE.Mesh(qG, mat(qC[i % 4], .7)), a, r, .06 + rnd() * .05, .45); }

  const gCab = G('Red cabbage', '11 kcal · 3g carbs'); const cG = new THREE.BoxGeometry(.24, .02, .035);
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(cG, mat(i % 2 ? 0x7b3f8c : 0xa864b4, .45)); m.rotation.set(rnd() * .5, rnd() * 6.28, rnd() * .5); const [a, r] = inW(1); place(gCab, m, a, r, .06 + rnd() * .04, .55); }

  const gCh = G('Roasted chickpeas', '134 kcal · 7g protein'); const chG = new THREE.SphereGeometry(.065, 16, 12);
  for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(chG, mat(i % 3 ? 0xd9a55b : 0xc48a3e, .75)); m.scale.set(1, .9, 1.05); const [a, r] = inW(2); place(gCh, m, a, r, .08 + rnd() * .04, .7); }

  const gSal = G('Salmon', '206 kcal · 22g protein'); const sG = new THREE.BoxGeometry(.2, .16, .2, 2, 2, 2);
  for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(sG, mat(i % 2 ? 0xff8a65 : 0xff9b78, .38, { clearcoat: .6, clearcoatRoughness: .3 })); m.rotation.set((rnd() - .5) * .5, rnd() * 6.28, (rnd() - .5) * .5); const [a, r] = inW(3, .55, 1.1); place(gSal, m, a, r, .13, .9); }

  const gAvo = G('Avocado', '160 kcal · 15g fat'); const aG = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 7; i++) { const a = W(4) - .42 + i * .14; const m = new THREE.Group(); const flesh = new THREE.Mesh(aG, mat(0xb8d96a, .4, { clearcoat: .5 })); flesh.scale.set(.32, .09, .1); const skin = new THREE.Mesh(new THREE.BoxGeometry(.6, .03, .02), mat(0x2f4a1e, .6)); skin.position.set(0, .01, -.095); m.add(flesh, skin); m.rotation.y = -a + Math.PI / 2; m.rotation.z = .25; place(gAvo, m, a, .86, .09, 1.0); }

  const gTom = G('Cherry tomatoes', '16 kcal · 3g carbs'); const tG = new THREE.SphereGeometry(.12, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2); const tF = new THREE.CircleGeometry(.118, 24);
  for (let i = 0; i < 8; i++) { const m = new THREE.Group(); const dome = new THREE.Mesh(tG, mat(0xe0331f, .25, { clearcoat: 1, clearcoatRoughness: .1 })); dome.rotation.x = Math.PI; const face = new THREE.Mesh(tF, mat(0xff7a5a, .5)); face.rotation.x = -Math.PI / 2; face.position.y = .001; const seeds = new THREE.Mesh(new THREE.RingGeometry(.03, .07, 16), mat(0xffc9a0, .6)); seeds.rotation.x = -Math.PI / 2; seeds.position.y = .003; m.add(dome, face, seeds); m.rotation.set((rnd() - .5) * .5, 0, (rnd() - .5) * .5); const [a, r] = inW(5, .55, 1.1); place(gTom, m, a, r, .13, 1.1); }

  const gEgg = G('Soft egg', '72 kcal · 6g protein');
  { const m = new THREE.Group(); const w = new THREE.Mesh(new THREE.SphereGeometry(.27, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xfffaf0, .3, { clearcoat: .8 })); w.rotation.x = Math.PI; w.scale.set(1, 1, 1.3); const top = new THREE.Mesh(new THREE.CircleGeometry(.27, 32), mat(0xfffbf3, .35)); top.rotation.x = -Math.PI / 2; top.scale.set(1, 1.3, 1); const y = new THREE.Mesh(new THREE.SphereGeometry(.14, 24, 16), mat(0xffa51f, .2, { clearcoat: 1 })); y.scale.y = .45; y.position.y = .01; m.add(w, top, y); m.rotation.set(-.15, .6, .08); place(gEgg, m, 0, 0, .2, 1.4); }

  const gSes = G('Sesame & herbs', '52 kcal · 4g fat'); const seG = new THREE.SphereGeometry(.018, 6, 4);
  for (let i = 0; i < 50; i++) { const m = new THREE.Mesh(seG, mat(i % 5 ? 0xf6ead0 : 0x2a2420, .6)); m.scale.set(1, .5, 1.7); place(gSes, m, rnd() * 6.28, Math.sqrt(rnd()) * 1.1, .2 + rnd() * .04, 1.6); }
  for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(leafG, mat(0x8fd05a, .5)); m.scale.set(.07, .015, .04); m.rotation.y = rnd() * 6.28; place(gSes, m, rnd() * 6.28, Math.sqrt(rnd()) * 1.0, .22, 1.7); }

  const back = (p: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
  let popState: { g: THREE.Group; t: number } | null = null;

  return {
    root, groups,
    pop: (g, nowMs) => { popState = { g, t: nowMs }; },
    update: (t) => {
      // each item drops 1.8 units with easeOutCubic over 0.65s and scales with easeOutBack, staggered by layer
      for (const it of items) {
        const p = Math.min(1, Math.max(0, (t - it.d) / .65)); const e = 1 - Math.pow(1 - p, 3);
        it.m.position.y = it.ty + (1 - e) * 1.8; const s = p <= 0 ? .0001 : back(p); it.m.scale.set(it.s.x * s, it.s.y * s, it.s.z * s);
      }
      groups.forEach(g => (g.position.y = 0));
      if (popState) { const pp = (t * 1000 - popState.t) / 500; if (pp >= 0 && pp < 1) popState.g.position.y = Math.sin(pp * Math.PI) * .22; else if (pp >= 1) popState = null; }
    },
  };
}

/** Drag/spin model used in the mockup (apply each frame to root.rotation):
 *  drag: rotY += dx*0.01; vel = dx*0.01; tilt = clamp(tilt + dy*0.004, -0.3, 0.4)
 *  idle: vel *= 0.94; rotY += vel + 0.0022 (auto-spin); tilt *= 0.96
 *  tap (<6px movement): raycast groups → show tooltip {label, sub}, call pop(group), hide tooltip after 2.6s
 */
