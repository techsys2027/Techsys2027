import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface HeroScene3DProps {
  neonBlue?: string;
  electricPink?: string;
  purpleAccent?: string;
  enabled?: boolean;
}

export function HeroScene3D({
  neonBlue = '#10E86B',
  electricPink = '#C9A44C',
  purpleAccent = '#0B8A42',
  enabled = true,
}: HeroScene3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled || !containerRef.current) return;
    const container = containerRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 6.2);

    const group = new THREE.Group();
    scene.add(group);

    // Inner glowing icosahedron wireframe core
    const coreGeo = new THREE.IcosahedronGeometry(1.42, 1);
    const coreWire = new THREE.WireframeGeometry(coreGeo);
    const coreMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(neonBlue),
      transparent: true,
      opacity: 0.42,
    });
    const coreMesh = new THREE.LineSegments(coreWire, coreMat);
    group.add(coreMesh);

    // Subtle dark glassy inner solid to give depth
    const innerGeo = new THREE.IcosahedronGeometry(1.02, 0);
    const innerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(purpleAccent),
      wireframe: true,
      transparent: true,
      opacity: 0.25,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    group.add(innerMesh);

    // Orbiting neon rings
    const ringGeo1 = new THREE.TorusGeometry(2.15, 0.012, 12, 120);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: new THREE.Color(neonBlue),
      transparent: true,
      opacity: 0.55,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI * 0.36;
    group.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.65, 0.01, 12, 120);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: new THREE.Color(electricPink),
      transparent: true,
      opacity: 0.42,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI * 0.28;
    ring2.rotation.y = Math.PI * 0.22;
    group.add(ring2);

    const ringGeo3 = new THREE.TorusGeometry(3.12, 0.008, 8, 96);
    const ringMat3 = new THREE.MeshBasicMaterial({
      color: new THREE.Color(purpleAccent),
      transparent: true,
      opacity: 0.3,
    });
    const ring3 = new THREE.Mesh(ringGeo3, ringMat3);
    ring3.rotation.x = Math.PI * 0.5;
    group.add(ring3);

    // Floating cyber particle field
    const particleCount = window.innerWidth < 768 ? 140 : 280;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const c1 = new THREE.Color(neonBlue);
    const c2 = new THREE.Color(electricPink);
    const c3 = new THREE.Color(purpleAccent);

    for (let i = 0; i < particleCount; i++) {
      const r = 3.2 + Math.random() * 5.2;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.68;
      positions[i * 3 + 2] = r * Math.cos(phi) - 1.2;

      const pick = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
      colors[i * 3] = pick.r;
      colors[i * 3 + 1] = pick.g;
      colors[i * 3 + 2] = pick.b;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.045,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(pGeo, pMat);
    scene.add(points);

    let targetRotX = 0;
    let targetRotY = 0;
    const onPointerMove = (e: MouseEvent) => {
      targetRotY = ((e.clientX / window.innerWidth) - 0.5) * 0.45;
      targetRotX = ((e.clientY / window.innerHeight) - 0.5) * 0.3;
    };
    window.addEventListener('mousemove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();
      if (!reducedMotion) {
        coreMesh.rotation.y = t * 0.18;
        coreMesh.rotation.x = t * 0.09;
        innerMesh.rotation.y = -t * 0.28;
        innerMesh.rotation.z = t * 0.14;
        ring1.rotation.z = t * 0.16;
        ring2.rotation.z = -t * 0.12;
        ring3.rotation.z = t * 0.08;
        points.rotation.y = t * 0.03;

        group.rotation.y += (targetRotY - group.rotation.y) * 0.04;
        group.rotation.x += (targetRotX - group.rotation.x) * 0.04;
        group.position.y = Math.sin(t * 0.7) * 0.1;
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('resize', onResize);
      coreGeo.dispose();
      coreWire.dispose();
      coreMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      ringGeo3.dispose();
      ringMat3.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [neonBlue, electricPink, purpleAccent, enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
      aria-hidden="true"
    />
  );
}
