"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

export type RegionId = "brain" | "thyroid" | "lungs" | "heart" | "liver" | "pancreas" | "kidneys" | "intestines";
export type BodyCommand = { type: "front" | "back" | "reset" | "zoomIn" | "zoomOut"; n: number } | null;

const COLORS: Record<RegionId, string> = {
  brain: "#f9a8d4", thyroid: "#fb923c", lungs: "#7dd3fc", heart: "#ef4444", liver: "#b45309", pancreas: "#facc15", kidneys: "#9f1239", intestines: "#fdba74",
};

const TARGET = new THREE.Vector3(0, 1, 0);

function Organ({
  id, selected, onSelect, interactive, children, position, rotation, scale, beat,
}: {
  id: RegionId; selected: RegionId | null; onSelect?: (id: RegionId) => void; interactive: boolean;
  children: React.ReactNode; position: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number]; beat?: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  const active = selected === id;
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const base = scale ?? [1, 1, 1];
    const k = beat ? 1 + Math.max(0, Math.sin(clock.elapsedTime * 7)) ** 6 * 0.14 : 1;
    const h = active ? 1.12 : hover ? 1.06 : 1;
    ref.current.scale.set(base[0] * k * h, base[1] * k * h, base[2] * k * h);
  });
  return (
    <group
      ref={ref}
      position={position}
      rotation={rotation}
      onClick={
        interactive
          ? (e: ThreeEvent<MouseEvent>) => {
              e.stopPropagation();
              onSelect?.(id);
            }
          : undefined
      }
      onPointerOver={
        interactive
          ? (e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation();
              setHover(true);
              document.body.style.cursor = "pointer";
            }
          : undefined
      }
      onPointerOut={
        interactive
          ? () => {
              setHover(false);
              document.body.style.cursor = "auto";
            }
          : undefined
      }
    >
      {children}
      <OrganMaterialProvider color={COLORS[id]} glow={active ? 0.9 : hover ? 0.5 : beat ? 0.25 : 0.12} />
    </group>
  );
}

/** Applies the material to all sibling meshes via a tiny trick: render nothing, material set by parent traversal. */
function OrganMaterialProvider({ color, glow }: { color: string; glow: number }) {
  const ref = useRef<THREE.Object3D>(null);
  useFrame(() => {
    const parent = ref.current?.parent;
    parent?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        if (!(m.material instanceof THREE.MeshStandardMaterial) || m.userData.organ !== true) {
          m.material = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, emissive: color, emissiveIntensity: glow });
          m.userData.organ = true;
        } else {
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.color.set(color);
          mat.emissive.set(color);
          mat.emissiveIntensity = glow;
        }
      }
    });
  });
  return <object3D ref={ref} />;
}

function Skin() {
  const mat = (
    <meshStandardMaterial color="#5b8cff" transparent opacity={0.16} roughness={0.3} metalness={0.1} depthWrite={false} side={THREE.DoubleSide} />
  );
  const noRay = () => null;
  return (
    <group>
      <mesh position={[0, 1.83, 0]} scale={[0.9, 1.1, 1]} raycast={noRay}><sphereGeometry args={[0.15, 32, 32]} />{mat}</mesh>
      <mesh position={[0, 1.67, 0]} raycast={noRay}><cylinderGeometry args={[0.055, 0.065, 0.14, 20]} />{mat}</mesh>
      <mesh position={[0, 1.3, 0]} scale={[1, 1, 0.62]} raycast={noRay}><capsuleGeometry args={[0.2, 0.46, 8, 24]} />{mat}</mesh>
      <mesh position={[0, 0.98, 0]} scale={[1.05, 0.7, 0.7]} raycast={noRay}><sphereGeometry args={[0.2, 24, 24]} />{mat}</mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.25, 1.55, 0]} raycast={noRay}><sphereGeometry args={[0.07, 16, 16]} />{mat}</mesh>
          <mesh position={[s * 0.31, 1.26, 0]} rotation={[0, 0, s * 0.07]} raycast={noRay}><capsuleGeometry args={[0.05, 0.55, 6, 16]} />{mat}</mesh>
          <mesh position={[s * 0.35, 0.87, 0.02]} rotation={[0, 0, s * 0.05]} raycast={noRay}><capsuleGeometry args={[0.04, 0.12, 6, 12]} />{mat}</mesh>
          <mesh position={[s * 0.11, 0.5, 0]} raycast={noRay}><capsuleGeometry args={[0.08, 0.75, 6, 18]} />{mat}</mesh>
          <mesh position={[s * 0.11, 0.04, 0.05]} raycast={noRay}><boxGeometry args={[0.1, 0.07, 0.2]} />{mat}</mesh>
        </group>
      ))}
    </group>
  );
}

function Human({ selected, onSelect, interactive }: { selected: RegionId | null; onSelect?: (id: RegionId) => void; interactive: boolean }) {
  const p = { selected, onSelect, interactive };
  return (
    <group>
      <Skin />
      <Organ id="brain" position={[0, 1.86, 0]} scale={[1, 0.85, 1.1]} {...p}><mesh><sphereGeometry args={[0.105, 24, 24]} /></mesh></Organ>
      <Organ id="thyroid" position={[0, 1.7, 0.04]} {...p}>
        <mesh position={[-0.03, 0, 0]} scale={[1, 1.4, 0.7]}><sphereGeometry args={[0.024, 16, 16]} /></mesh>
        <mesh position={[0.03, 0, 0]} scale={[1, 1.4, 0.7]}><sphereGeometry args={[0.024, 16, 16]} /></mesh>
        <mesh scale={[1.4, 0.5, 0.7]}><sphereGeometry args={[0.02, 12, 12]} /></mesh>
      </Organ>
      <Organ id="lungs" position={[0, 1.44, 0]} {...p}>
        <mesh position={[-0.1, 0, 0]} scale={[0.8, 1.5, 0.9]}><sphereGeometry args={[0.09, 24, 24]} /></mesh>
        <mesh position={[0.1, 0, 0]} scale={[0.8, 1.5, 0.9]}><sphereGeometry args={[0.09, 24, 24]} /></mesh>
      </Organ>
      <Organ id="heart" position={[0.045, 1.42, 0.055]} scale={[1, 1.15, 0.9]} beat {...p}><mesh><sphereGeometry args={[0.058, 24, 24]} /></mesh></Organ>
      <Organ id="liver" position={[-0.085, 1.22, 0.03]} scale={[1.5, 0.7, 0.8]} {...p}><mesh><sphereGeometry args={[0.08, 20, 20]} /></mesh></Organ>
      <Organ id="pancreas" position={[0.01, 1.15, 0.01]} rotation={[0, 0, Math.PI / 2]} {...p}><mesh><capsuleGeometry args={[0.02, 0.14, 6, 12]} /></mesh></Organ>
      <Organ id="kidneys" position={[0, 1.2, -0.085]} {...p}>
        <mesh position={[-0.09, 0, 0]}><capsuleGeometry args={[0.032, 0.05, 6, 12]} /></mesh>
        <mesh position={[0.09, 0, 0]}><capsuleGeometry args={[0.032, 0.05, 6, 12]} /></mesh>
      </Organ>
      <Organ id="intestines" position={[0, 1.02, 0.02]} scale={[1, 0.9, 0.8]} {...p}><mesh><torusGeometry args={[0.085, 0.04, 12, 28]} /></mesh></Organ>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <ringGeometry args={[0.42, 0.46, 64]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.55} />
      </mesh>
    </group>
  );
}

function Rig({ command, controls }: { command: BodyCommand; controls: React.RefObject<{ update: () => boolean } | null> }) {
  const { camera } = useThree();
  const goal = useRef<THREE.Spherical | null>(null);
  const lastN = useRef(-1);

  useEffect(() => {
    if (!command || command.n === lastN.current) return;
    lastN.current = command.n;
    const cur = new THREE.Spherical().setFromVector3(camera.position.clone().sub(TARGET));
    const g = new THREE.Spherical(cur.radius, cur.phi, cur.theta);
    if (command.type === "front") g.theta = 0;
    if (command.type === "back") g.theta = Math.PI;
    if (command.type === "reset") { g.theta = 0; g.phi = 1.4; g.radius = 4.4; }
    if (command.type === "zoomIn") g.radius = Math.max(1.8, cur.radius * 0.78);
    if (command.type === "zoomOut") g.radius = Math.min(7, cur.radius * 1.28);
    goal.current = g;
  }, [command, camera]);

  useFrame(() => {
    const g = goal.current;
    if (!g) return;
    const cur = new THREE.Spherical().setFromVector3(camera.position.clone().sub(TARGET));
    const d = Math.atan2(Math.sin(g.theta - cur.theta), Math.cos(g.theta - cur.theta));
    cur.theta += d * 0.12;
    cur.phi += (g.phi - cur.phi) * 0.12;
    cur.radius += (g.radius - cur.radius) * 0.12;
    camera.position.copy(TARGET).add(new THREE.Vector3().setFromSpherical(cur));
    camera.lookAt(TARGET);
    controls.current?.update();
    if (Math.abs(d) < 0.01 && Math.abs(g.phi - cur.phi) < 0.01 && Math.abs(g.radius - cur.radius) < 0.02) goal.current = null;
  });
  return null;
}

export default function Body3D({
  interactive = true, selected = null, onSelect, command = null, autoRotate = false, enableZoom = true, className = "",
}: {
  interactive?: boolean; selected?: RegionId | null; onSelect?: (id: RegionId) => void; command?: BodyCommand;
  autoRotate?: boolean; enableZoom?: boolean; className?: string;
}) {
  const controls = useRef<{ update: () => boolean } | null>(null);
  return (
    <div className={className} role="img" aria-label="Interactive 3D human body model">
      <Canvas camera={{ position: [0, 1.6, 4.4], fov: 38 }} dpr={[1, 2]} onPointerMissed={() => (document.body.style.cursor = "auto")}>
        <ambientLight intensity={0.9} />
        <directionalLight position={[3, 5, 4]} intensity={1.4} />
        <pointLight position={[-3, 2, -3]} intensity={18} color="#22d3ee" />
        <pointLight position={[3, 0, -3]} intensity={10} color="#2f6bff" />
        <Suspense fallback={null}>
          <Human selected={selected} onSelect={onSelect} interactive={interactive} />
        </Suspense>
        <OrbitControls
          ref={controls as never}
          target={[0, 1, 0]}
          enablePan={false}
          enableZoom={enableZoom}
          minDistance={1.8}
          maxDistance={7}
          autoRotate={autoRotate}
          autoRotateSpeed={1.6}
          enableDamping
          maxPolarAngle={Math.PI * 0.62}
          minPolarAngle={Math.PI * 0.25}
        />
        <Rig command={command} controls={controls} />
      </Canvas>
    </div>
  );
}
