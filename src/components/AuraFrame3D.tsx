import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface AuraFrame3DProps {
  neonBlue?: string;
  electricPink?: string;
  purpleAccent?: string;
  enabled?: boolean;
}

function createSmokePuffTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  const lobes = [
    { x: 0.5, y: 0.5, r: 0.44, a: 0.24 },
    { x: 0.34, y: 0.44, r: 0.32, a: 0.18 },
    { x: 0.66, y: 0.48, r: 0.3, a: 0.16 },
    { x: 0.46, y: 0.64, r: 0.31, a: 0.17 },
    { x: 0.56, y: 0.34, r: 0.28, a: 0.14 },
  ];
  for (const l of lobes) {
    const gx = l.x * size;
    const gy = l.y * size;
    const gr = l.r * size;
    const grad = ctx.createRadialGradient(gx, gy, gr * 0.05, gx, gy, gr);
    grad.addColorStop(0, `rgba(210, 255, 225, ${l.a})`);
    grad.addColorStop(0.42, `rgba(40, 185, 95, ${l.a * 0.58})`);
    grad.addColorStop(0.75, `rgba(10, 65, 32, ${l.a * 0.22})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSoftEmberTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.26, 'rgba(180,255,205,0.85)');
  g.addColorStop(0.62, 'rgba(16,232,107,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function AuraFrame3D({
  neonBlue = '#10E86B',
  electricPink = '#C9A44C',
  purpleAccent = '#0B8A42',
  enabled = true,
}: AuraFrame3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled || !containerRef.current) return;
    const container = containerRef.current;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const isMobile =
      width < 768 || window.matchMedia('(pointer: coarse)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: false,
        powerPreference: isMobile ? 'low-power' : 'high-performance',
      });
    } catch {
      return;
    }

    // Mobile: render at 0.62x resolution (stretched softly via CSS) —
    // cuts GPU fragment load by >60% and makes volumetric smoke look even smoother!
    const resScale = isMobile ? 0.62 : 1.0;
    renderer.setSize(Math.round(width * resScale), Math.round(height * resScale), false);
    renderer.setPixelRatio(isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setClearColor(0x000000, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.072);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 80);
    camera.position.set(0, 0.2, 8.2);

    const primaryColor = new THREE.Color(neonBlue);
    const deepColor = new THREE.Color(purpleAccent);
    const goldColor = new THREE.Color(electricPink);

    // ──────────────────────────────────────────────────────────────
    // 1. ADAPTIVE VOLUMETRIC SMOKEY AURA SHADER
    //    Desktop: 5-octave triple-warped smoke | Mobile: fast 3-octave smoke
    // ──────────────────────────────────────────────────────────────
    const smokeUniforms = {
      uTime: { value: 0 },
      uPrimary: { value: primaryColor },
      uDeep: { value: deepColor },
      uAccent: { value: goldColor },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uScroll: { value: 0 },
      uAspect: { value: width / height },
      uLowQ: { value: isMobile ? 1.0 : 0.0 },
    };

    const bgGeo = new THREE.PlaneGeometry(40, 26, 1, 1);
    const bgMat = new THREE.ShaderMaterial({
      uniforms: smokeUniforms,
      transparent: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uPrimary;
        uniform vec3 uDeep;
        uniform vec3 uAccent;
        uniform vec2 uMouse;
        uniform float uScroll;
        uniform float uAspect;
        uniform float uLowQ;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbmFast(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p = rot * p * 2.04 + vec2(0.17, -0.11);
            a *= 0.5;
          }
          return v;
        }

        float fbmRich(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p = rot * p * 2.03 + vec2(0.17, -0.11);
            a *= 0.5;
          }
          return v;
        }

        vec3 acesFilm(vec3 x) {
          return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
        }

        void main() {
          vec2 uv = (vUv - 0.5) * 2.0;
          float sx = uAspect >= 1.0 ? min(uAspect * 0.6, 1.35) : 0.82;
          vec2 p = vec2(uv.x * sx, uv.y);
          p -= uMouse * 0.08 + vec2(0.0, uScroll * 0.42);

          float t = uTime * 0.095;
          float smoke = 0.0;
          float wisps = 0.0;

          if (uLowQ > 0.5) {
            // Fast mobile path: 2-pass warped 3-octave smoke (super silky 60fps!)
            vec2 q = vec2(
              fbmFast(p * 1.15 + vec2(t * 0.65, -t * 0.85)),
              fbmFast(p * 1.15 + vec2(-t * 0.55, t * 0.5) + vec2(4.2, 1.7))
            );
            smoke = fbmFast(p * 1.45 + q * 1.55 + vec2(0.0, -uTime * 0.12));
            wisps = q.x * 0.6 + smoke * 0.4;
          } else {
            // Lush desktop path
            vec2 q = vec2(
              fbmRich(p * 1.15 + vec2(t * 0.65, -t * 0.85)),
              fbmRich(p * 1.15 + vec2(-t * 0.55, t * 0.5) + vec2(5.2, 1.3))
            );
            vec2 r = vec2(
              fbmFast(p * 1.75 + 1.7 * q + vec2(1.7, 9.2) + vec2(t * 0.4, -t * 0.65)),
              fbmFast(p * 1.75 + 1.7 * q + vec2(8.3, 2.8) + vec2(-t * 0.35, t * 0.3))
            );
            smoke = fbmRich(p * 1.45 + r * 1.65 + vec2(0.0, -uTime * 0.12));
            wisps = fbmFast(p * 2.6 - r * 1.1 + vec2(uTime * 0.07, -uTime * 0.15));
          }

          float auraPool1 = exp(-dot(p - vec2(-0.55, 0.25), p - vec2(-0.55, 0.25)) * 1.15);
          float auraPool2 = exp(-dot(p - vec2(0.62, -0.22), p - vec2(0.62, -0.22)) * 1.05);
          float auraPool3 = exp(-dot(p - vec2(0.0, 0.48), p - vec2(0.0, 0.48)) * 1.35);
          float illumination = auraPool1 * 0.85 + auraPool2 * 0.8 + auraPool3 * 0.6;

          vec2 edge = abs(uv);
          float sideVeil = smoothstep(0.18, 1.25, max(edge.x * 0.92, edge.y * 0.85));
          float bottomRoll = smoothstep(0.55, -1.05, uv.y) * smoothstep(0.28, 0.82, smoke);

          float density = smoothstep(0.26, 0.86, smoke) * (0.45 + 0.72 * sideVeil + 0.6 * bottomRoll);
          float wispGlow = smoothstep(0.52, 0.94, wisps) * (illumination * 0.85 + 0.18);

          vec3 col = uDeep * 0.48 * density * 0.82;
          col += mix(uDeep, uPrimary, 0.78) * density * illumination * 0.92;
          col += mix(uPrimary, vec3(0.86, 1.0, 0.91), 0.55) * wispGlow * 0.42;
          col += uAccent * smoothstep(0.78, 0.98, wisps * smoke) * auraPool2 * 0.5;

          float centerReadability = smoothstep(0.0, 1.1, length(uv * vec2(0.75, 0.95)));
          col *= mix(0.62, 1.08, centerReadability);

          float grain = (hash(vUv * 900.0 + fract(uTime)) - 0.5) * 0.018;
          gl_FragColor = vec4(max(acesFilm(col) + grain, vec3(0.0)), 1.0);
        }
      `,
    });
    const bgMesh = new THREE.Mesh(bgGeo, bgMat);
    bgMesh.position.z = -9.5;
    scene.add(bgMesh);

    // ──────────────────────────────────────────────────────────────
    // 2. LAYERED 3D VOLUMETRIC SMOKE CLOUDS (LIGHTWEIGHT ON MOBILE)
    // ──────────────────────────────────────────────────────────────
    const smokeTex = createSmokePuffTexture();
    const smokeClouds: Array<{
      sprite: THREE.Sprite;
      vx: number;
      vy: number;
      phase: number;
      rotSpeed: number;
      baseOpacity: number;
    }> = [];

    const cloudCount = isMobile ? 6 : 18;
    for (let i = 0; i < cloudCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex || undefined,
        color: i % 5 === 0 ? primaryColor : i % 7 === 0 ? goldColor : deepColor,
        transparent: true,
        opacity: isMobile ? 0.16 : 0.14 + Math.random() * 0.14,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      const isForeground = !isMobile && i % 6 === 0;
      const baseZ = isForeground ? 1.5 + Math.random() * 1.8 : -6.2 + Math.random() * 5.8;
      const scale = isForeground ? 5.2 + Math.random() * 2.5 : 5.8 + Math.random() * 4.5;

      sprite.position.set(
        (Math.random() - 0.5) * (isMobile ? 10 : 18),
        (Math.random() - 0.5) * 10,
        baseZ
      );
      sprite.scale.set(scale * 1.25, scale * 0.9, 1);
      mat.rotation = Math.random() * Math.PI * 2;
      scene.add(sprite);

      smokeClouds.push({
        sprite,
        vx: (Math.random() - 0.5) * 0.005,
        vy: 0.002 + Math.random() * 0.004,
        phase: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.0016,
        baseOpacity: isForeground ? 0.09 : 0.14 + Math.random() * 0.12,
      });
    }

    // ──────────────────────────────────────────────────────────────
    // 3. 3D FORGED OBSIDIAN SHARDS & MONOLITHS (NO GRID LINES)
    // ──────────────────────────────────────────────────────────────
    const objectsGroup = new THREE.Group();
    scene.add(objectsGroup);

    const obsidianMat = isMobile
      ? new THREE.MeshBasicMaterial({ color: 0x070d09 })
      : new THREE.MeshStandardMaterial({
          color: 0x0a100c,
          metalness: 0.94,
          roughness: 0.22,
          emissive: deepColor,
          emissiveIntensity: 0.14,
        });
    const edgeLineMat = new THREE.LineBasicMaterial({
      color: primaryColor,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
    });

    const artifactSpecs = isMobile
      ? [
          { x: -2.2, y: 2.0, z: -2.8, s: 0.78, geo: 'oct' },
          { x: 2.3, y: -1.6, z: -3.2, s: 0.9, geo: 'ico' },
          { x: 0.0, y: 0.4, z: -5.0, s: 1.55, geo: 'ico' },
        ]
      : [
          { x: -4.9, y: 2.1, z: -2.8, s: 1.15, geo: 'oct' },
          { x: 5.1, y: 1.7, z: -3.4, s: 1.35, geo: 'ico' },
          { x: -5.4, y: -1.9, z: -2.0, s: 0.95, geo: 'mon' },
          { x: 4.8, y: -2.1, z: -2.4, s: 1.05, geo: 'oct' },
          { x: 0.0, y: 0.35, z: -4.8, s: 2.15, geo: 'ico' },
          { x: -3.2, y: 0.1, z: -5.2, s: 0.85, geo: 'mon' },
          { x: 3.3, y: -0.4, z: -5.0, s: 0.9, geo: 'mon' },
        ];

    const octGeo = new THREE.OctahedronGeometry(0.65, 0);
    const icoGeo = new THREE.IcosahedronGeometry(0.72, 0);
    const monGeo = new THREE.BoxGeometry(0.48, 1.55, 0.48);
    const octEdges = new THREE.EdgesGeometry(octGeo);
    const icoEdges = new THREE.EdgesGeometry(icoGeo);
    const monEdges = new THREE.EdgesGeometry(monGeo);

    const artifacts = artifactSpecs.map((spec, i) => {
      const g = new THREE.Group();
      const geo = spec.geo === 'oct' ? octGeo : spec.geo === 'ico' ? icoGeo : monGeo;
      const eGeo = spec.geo === 'oct' ? octEdges : spec.geo === 'ico' ? icoEdges : monEdges;
      g.add(new THREE.Mesh(geo, obsidianMat), new THREE.LineSegments(eGeo, edgeLineMat));
      g.scale.setScalar(spec.s);
      g.position.set(spec.x, spec.y, spec.z);
      objectsGroup.add(g);
      return {
        group: g,
        baseY: spec.y,
        rotSpeed: new THREE.Vector3(
          0.08 + (i % 3) * 0.05,
          0.11 + (i % 2) * 0.07,
          0.05 + (i % 4) * 0.03
        ),
        bobPhase: i * 1.15,
      };
    });

    if (!isMobile) {
      const keyGreen = new THREE.PointLight(primaryColor, 32, 24);
      keyGreen.position.set(-4.5, 2.2, 2.0);
      scene.add(keyGreen);
      const rimSilver = new THREE.DirectionalLight(0xe4efe9, 2.0);
      rimSilver.position.set(5, 6, 4);
      scene.add(rimSilver);
      const accentGold = new THREE.PointLight(goldColor, 16, 22);
      accentGold.position.set(5.2, -2.5, 1.5);
      scene.add(accentGold);
    }

    // ──────────────────────────────────────────────────────────────
    // 5. SOFT RISING EMERALD & GOLD EMBERS
    // ──────────────────────────────────────────────────────────────
    const emberTex = createSoftEmberTexture();
    const sparkCount = isMobile ? 55 : 220;
    const spPos = new Float32Array(sparkCount * 3);
    const spCol = new Float32Array(sparkCount * 3);
    const spVel = new Float32Array(sparkCount);

    for (let i = 0; i < sparkCount; i++) {
      spPos[i * 3] = (Math.random() - 0.5) * 18;
      spPos[i * 3 + 1] = (Math.random() - 0.5) * 12;
      spPos[i * 3 + 2] = -6 + Math.random() * 10;
      spVel[i] = 0.005 + Math.random() * 0.014;
      const c = i % 9 === 0 ? goldColor : i % 3 === 0 ? primaryColor : deepColor;
      spCol[i * 3] = c.r;
      spCol[i * 3 + 1] = c.g;
      spCol[i * 3 + 2] = c.b;
    }

    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
    const spMat = new THREE.PointsMaterial({
      size: isMobile ? 0.16 : 0.17,
      map: emberTex || undefined,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(spGeo, spMat));

    let targetMX = 0;
    let targetMY = 0;
    let scrollRatio = 0;
    let paused = false;

    const onMove = (e: MouseEvent) => {
      targetMX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetMY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollRatio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };
    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(Math.round(w * resScale), Math.round(h * resScale), false);
      smokeUniforms.uAspect.value = w / h;
    };
    const onVisibility = () => {
      paused = document.hidden;
    };

    if (!isMobile) window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    onScroll();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (paused) return;

      const t = clock.getElapsedTime();
      if (!reducedMotion) {
        smokeUniforms.uTime.value = t;
        smokeUniforms.uMouse.value.x += (targetMX - smokeUniforms.uMouse.value.x) * 0.04;
        smokeUniforms.uMouse.value.y += (-targetMY - smokeUniforms.uMouse.value.y) * 0.04;
        smokeUniforms.uScroll.value += (scrollRatio - smokeUniforms.uScroll.value) * 0.05;

        camera.position.x += (targetMX * 0.68 - camera.position.x) * 0.04;
        camera.position.y += (0.2 - targetMY * 0.38 - scrollRatio * 1.1 - camera.position.y) * 0.045;
        camera.position.z += (8.2 - scrollRatio * 2.0 - camera.position.z) * 0.045;
        camera.lookAt(0, -scrollRatio * 0.85, -3.5);

        for (const c of smokeClouds) {
          c.sprite.position.x += c.vx;
          c.sprite.position.y += c.vy;
          if (c.sprite.position.y > 7.5) {
            c.sprite.position.y = -7.0;
            c.sprite.position.x = (Math.random() - 0.5) * (isMobile ? 10 : 18);
          }
          if (c.sprite.position.x > 11) c.sprite.position.x = -11;
          if (c.sprite.position.x < -11) c.sprite.position.x = 11;
          c.sprite.material.rotation += c.rotSpeed;
          c.sprite.material.opacity =
            c.baseOpacity * (0.78 + 0.22 * Math.sin(t * 0.55 + c.phase));
        }

        for (const a of artifacts) {
          a.group.rotation.x = t * a.rotSpeed.x + scrollRatio * 1.2;
          a.group.rotation.y = t * a.rotSpeed.y + scrollRatio * 1.6;
          a.group.rotation.z = t * a.rotSpeed.z;
          a.group.position.y =
            a.baseY + Math.sin(t * 0.5 + a.bobPhase) * 0.3 - scrollRatio * 0.65;
        }

        const arr = spGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < sparkCount; i++) {
          arr[i * 3 + 1] += spVel[i];
          if (arr[i * 3 + 1] > 6.5) {
            arr[i * 3 + 1] = -6.2;
          }
        }
        spGeo.attributes.position.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);

      bgGeo.dispose();
      bgMat.dispose();
      smokeClouds.forEach((c) => c.sprite.material.dispose());
      smokeTex?.dispose();
      octGeo.dispose();
      icoGeo.dispose();
      monGeo.dispose();
      octEdges.dispose();
      icoEdges.dispose();
      monEdges.dispose();
      obsidianMat.dispose();
      edgeLineMat.dispose();
      spGeo.dispose();
      spMat.dispose();
      emberTex?.dispose();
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
      className="pointer-events-none fixed inset-0 z-0 h-full w-full bg-black"
      aria-hidden="true"
    />
  );
}
