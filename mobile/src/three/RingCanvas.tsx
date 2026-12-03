import { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import * as THREE from 'three';
import { Canvas, useFrame } from './fiber';
import { buildRing, macrosFrom } from './macroRing';
import { Loader } from '../components/Loader';
import { Txt } from '../components/ui';
import { useTheme } from '../theme/ThemeProvider';

function Ring({ p, c, f, focus, reduce, spin, onReady }: { p: number; c: number; f: number; focus: number; reduce: boolean; spin: React.MutableRefObject<{ rotY: number; vel: number; dragging: boolean }>; onReady: () => void }) {
  const ring = useMemo(buildRing, []);
  const macros = useMemo(() => macrosFrom(p, c, f), [p, c, f]);
  const start = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (start.current === null) { start.current = clock.elapsedTime; onReady(); }
    const s = spin.current;
    if (!s.dragging) { s.vel *= 0.94; s.rotY += s.vel + (reduce ? 0 : 0.0025); }
    ring.update(macros, reduce ? 99 : clock.elapsedTime - start.current, focus, s.rotY, 0);
  });
  return (
    <>
      <hemisphereLight args={[0xfff1e0, 0x3a2a20, 0.85]} />
      <directionalLight position={[3, 6, 4]} intensity={2.6} color={0xffe2c4} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-4, 2.5, -3]} intensity={1.4} color={0xff8c42} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.25} receiveShadow><planeGeometry args={[8, 8]} /><shadowMaterial opacity={0.18} /></mesh>
      <primitive object={ring.group} />
    </>
  );
}

/** 3D macro ring, 200 tall, kcal overlay. `focus` = 0 protein / 1 carbs / 2 fat / -1 none. */
export function MacroRing({ kcal, p, c, f, focus }: { kcal: number; p: number; c: number; f: number; focus: number }) {
  const t = useTheme();
  const reduce = !!useReducedMotion();
  const [ready, setReady] = useState(false);
  const spin = useRef({ rotY: 0, vel: 0, dragging: false });
  const lastDx = useRef(0);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: () => { spin.current.dragging = true; lastDx.current = 0; },
    onPanResponderMove: (_, g) => { const d = (g.dx - lastDx.current) * 0.01; lastDx.current = g.dx; spin.current.rotY += d; spin.current.vel = d; },
    onPanResponderRelease: () => { spin.current.dragging = false; },
    onPanResponderTerminate: () => { spin.current.dragging = false; },
  }), []);

  return (
    <View style={{ height: 200 }} {...pan.panHandlers}>
      <Canvas shadows="percentage" camera={{ fov: 30, position: [0, 3.4, 3.9] }} style={{ flex: 1 }} onCreated={({ gl, camera }) => {
        camera.lookAt(0, -0.1, 0); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
      }}>
        <Ring p={p} c={c} f={f} focus={focus} reduce={reduce} spin={spin} onReady={() => setReady(true)} />
      </Canvas>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Txt f="m9" size={30} style={{ letterSpacing: -0.9 }}>{kcal}</Txt>
        <Txt f="m7" size={10} color={t.text3} style={{ letterSpacing: 2 }}>KCAL</Txt>
      </View>
      {!ready && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface }}>
          <Loader size={52} dark={t.dark} />
        </View>
      )}
    </View>
  );
}
