"use client";
import { useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls } from "@react-three/drei";

export type DoctorId = "default" | "sarah" | "raj" | "priya" | "ahmed";

const DOCTOR_STYLES: Record<DoctorId, { eye: string; accent: string; skin: string; badge: string }> = {
  default: { eye: "#22d3ee", accent: "#2f6bff", skin: "#f8fafc", badge: "#ef4444" },
  sarah:   { eye: "#f472b6", accent: "#ec4899", skin: "#fde8d8", badge: "#f43f5e" },
  raj:     { eye: "#fb923c", accent: "#f97316", skin: "#fef3c7", badge: "#ef4444" },
  priya:   { eye: "#34d399", accent: "#10b981", skin: "#ecfdf5", badge: "#10b981" },
  ahmed:   { eye: "#a78bfa", accent: "#7c3aed", skin: "#ede9fe", badge: "#7c3aed" },
};

function Avatar({ speaking, doctorId }: { speaking: boolean; doctorId: DoctorId }) {
  const group = useRef<THREE.Group>(null);
  const mouth = useRef<THREE.Mesh>(null);
  const eyes = useRef<THREE.Group>(null);
  const style = DOCTOR_STYLES[doctorId];

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (group.current) group.current.rotation.y = Math.sin(t * 0.5) * 0.25;
    if (mouth.current) {
      const open = speaking ? 0.35 + Math.abs(Math.sin(t * 14)) * 0.9 : 0.25;
      mouth.current.scale.set(1, open, 1);
    }
    if (eyes.current) eyes.current.scale.y = Math.sin(t * 0.9) > 0.985 ? 0.1 : 1; // blink
  });

  const skinMat = <meshStandardMaterial color={style.skin} roughness={0.35} metalness={0.1} />;

  return (
    <group ref={group} position={[0, -0.2, 0]}>
      {/* coat / torso */}
      <mesh position={[0, -0.55, 0]}><capsuleGeometry args={[0.5, 0.7, 8, 24]} />{skinMat}</mesh>
      {/* coat accent stripe */}
      <mesh position={[0, -0.28, 0.45]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.12, 0.7, 0.04]} />
        <meshStandardMaterial color={style.accent} />
      </mesh>
      {/* head */}
      <mesh position={[0, 0.55, 0]}><sphereGeometry args={[0.52, 40, 40]} />{skinMat}</mesh>
      {/* visor face */}
      <mesh position={[0, 0.56, 0.3]} scale={[1, 0.78, 0.6]}>
        <sphereGeometry args={[0.42, 40, 40]} />
        <meshStandardMaterial color="#0a1330" roughness={0.15} metalness={0.5} />
      </mesh>
      {/* eyes */}
      <group ref={eyes} position={[0, 0.64, 0.64]}>
        <mesh position={[-0.16, 0, 0]}>
          <sphereGeometry args={[0.065, 16, 16]} />
          <meshStandardMaterial color={style.eye} emissive={style.eye} emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[0.16, 0, 0]}>
          <sphereGeometry args={[0.065, 16, 16]} />
          <meshStandardMaterial color={style.eye} emissive={style.eye} emissiveIntensity={1.6} />
        </mesh>
      </group>
      {/* mouth */}
      <mesh ref={mouth} position={[0, 0.43, 0.7]}>
        <boxGeometry args={[0.22, 0.07, 0.03]} />
        <meshStandardMaterial color={style.eye} emissive={style.eye} emissiveIntensity={1.2} />
      </mesh>
      {/* antenna */}
      <mesh position={[0, 1.12, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.18, 8]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>
      <mesh position={[0, 1.24, 0]}>
        <sphereGeometry args={[0.05, 12, 12]} />
        <meshStandardMaterial color={style.badge} emissive={style.badge} emissiveIntensity={speaking ? 2 : 0.6} />
      </mesh>
      {/* medical cross badge */}
      <group position={[-0.25, -0.2, 0.5]}>
        <mesh><boxGeometry args={[0.22, 0.07, 0.03]} /><meshStandardMaterial color={style.badge} /></mesh>
        <mesh><boxGeometry args={[0.07, 0.22, 0.03]} /><meshStandardMaterial color={style.badge} /></mesh>
      </group>
      {/* stethoscope */}
      <mesh position={[0, -0.05, 0.22]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.32, 0.025, 12, 40, Math.PI]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh position={[0.1, -0.55, 0.52]}>
        <cylinderGeometry args={[0.08, 0.08, 0.03, 20]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.2} />
      </mesh>
      {/* arms */}
      {([-1, 1] as const).map((s) => (
        <mesh key={s} position={[s * 0.62, -0.5, 0]} rotation={[0, 0, s * 0.18]}>
          <capsuleGeometry args={[0.13, 0.6, 6, 16]} />{skinMat}
        </mesh>
      ))}
    </group>
  );
}

function Particles({ color }: { color: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.y = clock.elapsedTime * 0.05; });
  const pts = Array.from({ length: 24 }, (_, i) => ({
    a: (i / 24) * Math.PI * 2,
    r: 2 + (i % 4) * 0.25,
    y: ((i * 37) % 30) / 10 - 1.2,
  }));
  return (
    <group ref={ref}>
      {pts.map((p, i) => (
        <mesh key={i} position={[Math.cos(p.a) * p.r, p.y, Math.sin(p.a) * p.r - 1]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshBasicMaterial color={i % 2 ? color : "#2f6bff"} />
        </mesh>
      ))}
    </group>
  );
}

export default function DoctorAvatar3D({
  speaking = false,
  doctorId = "default",
  className = "",
}: {
  speaking?: boolean;
  doctorId?: DoctorId;
  className?: string;
}) {
  const style = DOCTOR_STYLES[doctorId];
  return (
    <div className={className} role="img" aria-label="3D AI doctor avatar (not a real doctor)">
      <Canvas camera={{ position: [0, 0.4, 3.6], fov: 40 }} dpr={[1, 2]}>
        <ambientLight intensity={1} />
        <directionalLight position={[2, 4, 4]} intensity={1.6} />
        <pointLight position={[-3, 1, 2]} intensity={14} color={style.eye} />
        <Float speed={1.6} rotationIntensity={0.1} floatIntensity={0.5}>
          <Avatar speaking={speaking} doctorId={doctorId} />
        </Float>
        <Particles color={style.eye} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.35, 0]}>
          <circleGeometry args={[1.6, 48]} />
          <meshStandardMaterial color="#16295c" emissive={style.accent} emissiveIntensity={0.25} />
        </mesh>
        <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={Math.PI * 0.4} maxPolarAngle={Math.PI * 0.6} />
      </Canvas>
    </div>
  );
}
