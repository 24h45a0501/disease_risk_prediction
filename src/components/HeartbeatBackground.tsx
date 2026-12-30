"use client";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";

/**
 * Always-on 3D heartbeat background: a scrolling ECG waveform (static tube geometry,
 * animated by position so it is cheap), a pulsing 3D heart, floating particles and
 * gentle mouse parallax. Rendered behind the page content.
 */

const PERIOD = 3.2; // one heartbeat cycle in world units
const WIDTH = 26;

/** ECG waveform value for position x (periodic). */
function ecg(x: number) {
  const p = ((x % PERIOD) + PERIOD) % PERIOD;
  const g = (c: number, w: number, a: number) => a * Math.exp(-((p - c) ** 2) / (2 * w * w));
  return g(0.35, 0.05, 0.12) + g(0.75, 0.03, -0.18) + g(0.95, 0.035, 1.0) + g(1.15, 0.03, -0.28) + g(1.5, 0.09, 0.28);
}

function EcgLine({ y = 0, color = "#22d3ee", opacity = 0.9, speed = 1.1, scale = 1 }: { y?: number; color?: string; opacity?: number; speed?: number; scale?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const N = 420;
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * (WIDTH + PERIOD * 2);
      pts.push(new THREE.Vector3(x, ecg(x) * scale, 0));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, 0.022, 6, false);
  }, [scale]);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.x = -((clock.elapsedTime * speed) % PERIOD);
  });
  return (
    <mesh ref={ref} geometry={geo} position={[-WIDTH / 2 - PERIOD, y, 0]}>
      <meshBasicMaterial color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
  );
}

function HeartShape() {
  return useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.55);
    s.bezierCurveTo(0.75, 0.05, 0.62, 0.62, 0.28, 0.62);
    s.bezierCurveTo(0.08, 0.62, 0, 0.45, 0, 0.35);
    s.bezierCurveTo(0, 0.45, -0.08, 0.62, -0.28, 0.62);
    s.bezierCurveTo(-0.62, 0.62, -0.75, 0.05, 0, -0.55);
    return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 6, curveSegments: 24 });
  }, []);
}

function Heart({ position = [5.6, 0.4, -1] as [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  const geo = HeartShape();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!ref.current) return;
    // double-thump heartbeat
    const beat = (c: number) => Math.exp(-((t % 1.15 - c) ** 2) / 0.006);
    const s = 1 + beat(0.08) * 0.16 + beat(0.28) * 0.11;
    ref.current.scale.setScalar(s);
    ref.current.rotation.y = Math.sin(t * 0.4) * 0.5;
    ref.current.position.y = position[1] + Math.sin(t * 0.9) * 0.12;
  });
  return (
    <group ref={ref} position={position}>
      <mesh geometry={geo}>
        <meshPhysicalMaterial color="#e11d48" emissive="#be123c" emissiveIntensity={0.55} roughness={0.25} metalness={0.1} clearcoat={0.8} />
      </mesh>
      <pointLight color="#f43f5e" intensity={6} distance={6} />
    </group>
  );
}

function Rig() {
  const camera = useThree((s) => s.camera);
  const target = useRef(new THREE.Vector3(0, 0, 8));
  useFrame(({ pointer }) => {
    target.current.set(pointer.x * 0.7, pointer.y * 0.45, 8);
    camera.position.lerp(target.current, 0.04);
    camera.lookAt(0, 0, 0);
  });
  return null;
}

export default function HeartbeatBackground({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none fixed inset-0 overflow-hidden ${className}`} aria-hidden>
      <Canvas camera={{ position: [0, 0, 8], fov: 55 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 6, 6]} intensity={1.2} />
        <EcgLine y={0.1} color="#22d3ee" opacity={0.95} speed={1.4} scale={1.5} />
        <EcgLine y={-1.7} color="#2f6bff" opacity={0.4} speed={0.9} scale={0.9} />
        <EcgLine y={1.9} color="#818cf8" opacity={0.28} speed={0.7} scale={0.7} />
        <Heart />
        <Sparkles count={90} scale={[24, 10, 4]} size={2.4} speed={0.35} color="#7dd3fc" opacity={0.55} />
        <Sparkles count={40} scale={[20, 8, 3]} size={3.4} speed={0.2} color="#fda4af" opacity={0.35} />
        <Rig />
      </Canvas>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(5,11,31,0.55)_75%,rgba(5,11,31,0.92)_100%)]" />
    </div>
  );
}
