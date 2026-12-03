import { useMemo, useRef, useState } from 'react';
import { PanResponder, View, Text } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from './fiber';
import { buildBowl, IngredientInfo } from './bowlScene';
import { Loader } from '../components/Loader';

type Spin = { rotY: number; vel: number; tilt: number; dragging: boolean; moved: number };
type Tip = IngredientInfo & { x: number; y: number };

function Scene({ spin, reduce, onTip, onReady }: { spin: React.MutableRefObject<Spin>; reduce: boolean; onTip: (t: Tip) => void; onReady: () => void }) {
  const bowl = useMemo(buildBowl, []);
  const clock = useThree((s) => s.clock);
  const ready = useRef(false);
  // reduced motion: jump the assembly clock past the drop-in and skip auto-spin
  const t = () => clock.elapsedTime + (reduce ? 100 : 0);
  useFrame(() => {
    const st = spin.current;
    bowl.update(t());
    if (!st.dragging) { st.vel *= 0.94; st.rotY += st.vel + (reduce ? 0 : 0.0022); st.tilt *= 0.96; }
    bowl.root.rotation.set(st.tilt, st.rotY, 0);
    if (!ready.current) { ready.current = true; onReady(); }
  });
  return (
    <>
      <hemisphereLight args={[0xfff1e0, 0x3a2a20, 0.85]} />
      <directionalLight position={[3, 6, 4]} intensity={2.6} color={0xffe2c4} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006}
        shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} />
      <directionalLight position={[-4, 2.5, -3]} intensity={1.4} color={0xff8c42} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[12, 12]} /><shadowMaterial opacity={0.45} /></mesh>
      <primitive
        object={bowl.root}
        onPointerUp={(e: any) => {
          if (spin.current.moved > 6) return;
          e.stopPropagation?.();
          let o: THREE.Object3D | null = e.object;
          while (o && !o.userData.label) o = o.parent;
          if (!o) return;
          bowl.pop(o as THREE.Group, t() * 1000);
          const n = e.nativeEvent ?? {};
          onTip({ ...(o.userData as IngredientInfo), x: n.locationX ?? n.offsetX ?? 0, y: n.locationY ?? n.offsetY ?? 0 });
        }}
      />
    </>
  );
}

/** Landing hero. Fills its parent (flex:1). Drag spins with inertia; tap an ingredient for its macros. */
export function BowlCanvas() {
  const reduce = !!useReducedMotion();
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState<Tip | null>(null);
  const tipTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const spin = useRef<Spin>({ rotY: 0.5, vel: 0, tilt: 0, dragging: false, moved: 0 });
  const last = useRef({ dx: 0, dy: 0 });

  // Capture only once the finger has moved, so taps still reach the canvas raycaster.
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponderCapture: () => { spin.current.moved = 0; return false; },
    onMoveShouldSetPanResponderCapture: (_, g) => Math.hypot(g.dx, g.dy) > 6,
    onPanResponderGrant: () => { spin.current.dragging = true; last.current = { dx: 0, dy: 0 }; },
    onPanResponderMove: (_, g) => {
      const st = spin.current; const dx = g.dx - last.current.dx; const dy = g.dy - last.current.dy;
      last.current = { dx: g.dx, dy: g.dy };
      st.moved = Math.hypot(g.dx, g.dy);
      st.rotY += dx * 0.01; st.vel = dx * 0.01;
      st.tilt = Math.min(0.4, Math.max(-0.3, st.tilt + dy * 0.004));
    },
    onPanResponderRelease: () => { spin.current.dragging = false; },
    onPanResponderTerminate: () => { spin.current.dragging = false; },
  }), []);

  const showTip = (t: Tip) => { clearTimeout(tipTimer.current); setTip(t); tipTimer.current = setTimeout(() => setTip(null), 2600); };

  return (
    <View style={{ flex: 1 }} {...pan.panHandlers}>
      <Canvas shadows="percentage" camera={{ fov: 31, position: [0, 4.5, 5.6] }} style={{ flex: 1 }} onCreated={({ gl, camera }) => {
        camera.lookAt(0, 0.42, 0); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
      }}>
        <Scene spin={spin} reduce={reduce} onReady={() => setReady(true)} onTip={showTip} />
      </Canvas>
      {!ready && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><Loader size={64} label="Plating up" dark /></View>}
      {tip && (
        <View pointerEvents="none" style={{ position: 'absolute', left: tip.x, top: tip.y, transform: [{ translateX: -70 }, { translateY: -66 }], backgroundColor: 'rgba(28,22,17,0.82)', borderColor: 'rgba(255,150,80,0.35)', borderWidth: 1, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12 }}>
          <Text style={{ fontFamily: 'Montserrat_800ExtraBold', fontSize: 13, color: '#F7F5F2' }}>{tip.label}</Text>
          <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 11, color: '#FF8C42', marginTop: 2 }}>{tip.sub}</Text>
        </View>
      )}
    </View>
  );
}
