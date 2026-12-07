import React, { useEffect, useRef } from "react";
import * as THREE from "three";

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

/**
 * 3D animated upload overlay powered by Three.js.
 * Renders a rotating wireframe crystal, orbiting rings, and floating particles
 * while a file is being uploaded to Google Drive.
 */
export default function Upload3DFiller({ open, progress = 0, fileName = "", fileSize = 0 }) {
  const mountRef = useRef(null);
  const progressRef = useRef(progress);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    if (!open || !mountRef.current) return;

    const container = mountRef.current;
    const width = container.clientWidth || 240;
    const height = container.clientHeight || 200;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.z = 4.2;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);
    const pointLight = new THREE.PointLight(0x818cf8, 2.2, 20);
    pointLight.position.set(3, 3, 4);
    scene.add(pointLight);
    const pointLight2 = new THREE.PointLight(0x38bdf8, 1.6, 20);
    pointLight2.position.set(-3, -2, 3);
    scene.add(pointLight2);

    // Core 3D crystal
    const coreGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x4f46e5,
      emissive: 0x312e81,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.75,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    scene.add(coreMesh);

    // Outer wireframe shell
    const wireGeo = new THREE.IcosahedronGeometry(1.18, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    scene.add(wireMesh);

    // Orbiting torus ring
    const ringGeo = new THREE.TorusGeometry(1.55, 0.03, 12, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xa5b4fc,
      transparent: true,
      opacity: 0.6,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 3;
    scene.add(ringMesh);

    // Floating particles
    const particleCount = 60;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 1.6 + Math.random() * 1.1;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x7dd3fc,
      size: 0.055,
      transparent: true,
      opacity: 0.85,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      const speedBoost = 1 + (progressRef.current / 100) * 1.4;

      coreMesh.rotation.y = elapsed * 0.8 * speedBoost;
      coreMesh.rotation.x = Math.sin(elapsed * 0.6) * 0.35;
      const pulse = 1 + Math.sin(elapsed * 3) * 0.04;
      coreMesh.scale.set(pulse, pulse, pulse);

      wireMesh.rotation.y = -elapsed * 0.55 * speedBoost;
      wireMesh.rotation.z = elapsed * 0.3;

      ringMesh.rotation.z = elapsed * 0.9 * speedBoost;
      ringMesh.rotation.y = Math.cos(elapsed * 0.5) * 0.4;

      particles.rotation.y = elapsed * 0.25;
      particles.rotation.x = elapsed * 0.12;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      coreGeo.dispose();
      coreMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [open]);

  if (!open) return null;

  const statusText =
    progress < 5
      ? "Connecting to Google Drive..."
      : progress < 98
      ? "Uploading directly to Google Drive..."
      : "Finalizing & saving link...";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl p-6 text-center text-white">
        <div ref={mountRef} className="w-full h-48 mx-auto" />

        <div className="mt-2 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
            {statusText}
          </p>
          {fileName && (
            <p className="text-sm font-medium text-slate-100 truncate" title={fileName}>
              {fileName}
              {fileSize > 0 && (
                <span className="ml-1.5 text-xs text-slate-400">({formatBytes(fileSize)})</span>
              )}
            </p>
          )}

          <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden mt-3">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 via-sky-400 to-indigo-400 transition-all duration-200 ease-out"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
          <p className="text-xs font-mono text-slate-300">{Math.round(progress)}%</p>
        </div>
      </div>
    </div>
  );
}
