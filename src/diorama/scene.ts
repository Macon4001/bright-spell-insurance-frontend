/**
 * The pressure chart's 3D diorama: a tile of sea with a small tropical island, seen from the
 * front-right corner like the designs, with the weather chart (isobars, pressure centre, front,
 * wind and rain) drawn over it.
 *
 * Built with plain three.js and loaded only in the browser, on wide screens. There is one scene
 * for the whole visit: each step's panel borrows its canvas, so the weather eases from one step
 * to the next instead of starting again.
 */
import * as THREE from 'three';
import { isobarValues, type ChartWeather, type PressureKind } from './weather';

const TILE = 10;
const HALF = TILE / 2;
const CHART_Y = 1.2; // The weather is drawn on a plane just above the island's summit.
const ISLAND = { x: -0.1, z: 0.4 };
const CLIP = HALF + 0.8;

const COLOURS = {
  seaDeep: '#1b4c8c',
  seaShallow: '#2d6fb6',
  seaSide: '#123562',
  seaSideDark: '#0d2648',
  sand: '#eadfb4',
  surf: '#ffffff',
  terraces: ['#c6d98e', '#a8c778', '#8cb867', '#73a456', '#e6ebe4'],
  trunk: '#8a6a46',
  frond: '#3f8a4f',
  frondLight: '#58a35d',
  isobar: '#f4f8ff',
  front: '#5aaeff',
  wind: '#cfe0ff',
  rain: '#bcd6f5',
  glowLow: '#f2c445',
  glowHigh: '#b6f0c2',
};

/* ---------------- Helpers ---------------- */

/** Small seeded random, so the island is the same shape on every visit. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A smooth, irregular coastline: a circle with a few low harmonics. */
function coastline(seed: number, points = 72) {
  const rnd = seeded(seed);
  const harmonics = [2, 3, 4, 5].map((k) => ({ k, a: (rnd() - 0.5) * (0.34 / k) * 2, p: rnd() * Math.PI * 2 }));
  return (scale: number, shift = { x: 0, y: 0 }) =>
    Array.from({ length: points }, (_, i) => {
      const t = (i / points) * Math.PI * 2;
      const r = scale * (1 + harmonics.reduce((sum, h) => sum + h.a * Math.sin(h.k * t + h.p), 0));
      return new THREE.Vector2(Math.cos(t) * r + shift.x, Math.sin(t) * r + shift.y);
    });
}

/** A flat shape lying on the sea, extruded upwards. */
function slab(points: THREE.Vector2[], depth: number, material: THREE.Material, y: number) {
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y;
  return mesh;
}

function ring(outer: THREE.Vector2[], inner: THREE.Vector2[], material: THREE.Material, y: number) {
  const shape = new THREE.Shape(outer);
  shape.holes.push(new THREE.Path([...inner].reverse()));
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y;
  return mesh;
}

function radialTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/* ---------------- The sea ---------------- */

function sea() {
  const top = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uChop: { value: 0.5 },
      uDeep: { value: new THREE.Color(COLOURS.seaDeep) },
      uShallow: { value: new THREE.Color(COLOURS.seaShallow) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uChop;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        vec2 p = vUv * 10.0;
        // Wind-streaked water: noise stretched along the wind, drifting slowly.
        vec2 q = vec2(p.x * 0.7 + p.y * 0.7, (p.y - p.x) * 2.4);
        float n = noise(q * 2.4 + vec2(uTime * 0.18, uTime * 0.05)) * 0.55 + noise(q * 5.0 - vec2(uTime * 0.1, 0.0)) * 0.45;
        float caps = smoothstep(0.64 - 0.08 * uChop, 0.86, n);
        vec3 colour = mix(uDeep, uShallow, 0.35 + 0.4 * noise(p * 0.35 + uTime * 0.02));
        colour = mix(colour, vec3(0.93, 0.96, 1.0), caps * (0.2 + 0.4 * uChop));
        gl_FragColor = vec4(colour, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const side = new THREE.MeshLambertMaterial({ color: COLOURS.seaSide });
  const sideDark = new THREE.MeshLambertMaterial({ color: COLOURS.seaSideDark });
  const bottom = new THREE.MeshBasicMaterial({ color: COLOURS.seaSideDark });
  // Box faces: +x, -x, +y, -y, +z, -z.
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(TILE, 0.6, TILE), [side, sideDark, top, bottom, sideDark, side]);
  mesh.position.y = -0.3;
  return { mesh, uniforms: top.uniforms };
}

/* ---------------- The island ---------------- */

const TERRACE_HEIGHT = 0.17;

function island(seed: number, radius: number, terraces: number, at: { x: number; z: number }) {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  const shape = coastline(seed);
  const materials = COLOURS.terraces.map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));

  const surfMaterial = new THREE.MeshBasicMaterial({
    color: COLOURS.surf,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const surf = ring(shape(radius * 1.17), shape(radius * 1.04), surfMaterial, 0.01);
  group.add(surf);
  group.add(slab(shape(radius * 1.06), 0.05, new THREE.MeshLambertMaterial({ color: COLOURS.sand }), 0));

  const scales = [0.96, 0.76, 0.56, 0.38, 0.2].slice(0, terraces);
  scales.forEach((s, i) => {
    // Each terrace sits a little off-centre, so the island rises to one side, like the designs.
    const shift = { x: -0.12 * i * radius * 0.3, y: 0.1 * i * radius * 0.3 };
    const material = i === terraces - 1 && terraces > 3 ? materials[4] : materials[Math.min(i, 3)];
    group.add(slab(shape(radius * s, shift), TERRACE_HEIGHT, material, 0.05 + i * TERRACE_HEIGHT));
  });
  return { group, surf: surfMaterial, shape };
}

/* ---------------- Palms ---------------- */

const leafGeometry = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.08, 0.2, 0, 0.46);
  s.quadraticCurveTo(-0.08, 0.2, 0, 0);
  const g = new THREE.ShapeGeometry(s);
  // Lay the leaf flat, pointing outwards along +x.
  g.rotateZ(-Math.PI / 2);
  g.rotateX(-Math.PI / 2);
  return g;
})();

function palm(height: number, lean: number, heading: number, rnd: () => number) {
  const group = new THREE.Group();
  const tip = new THREE.Vector3(Math.cos(heading) * lean, height, Math.sin(heading) * lean);
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(tip.x * 0.2, height * 0.6, tip.z * 0.2),
    tip,
  );
  group.add(
    new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.04, 5), new THREE.MeshLambertMaterial({ color: COLOURS.trunk })),
  );

  const crown = new THREE.Group();
  crown.position.copy(tip);
  crown.scale.setScalar(1.6);
  const fronds = 6;
  for (let i = 0; i < fronds; i++) {
    const leaf = new THREE.Mesh(
      leafGeometry,
      new THREE.MeshLambertMaterial({ color: i % 2 ? COLOURS.frond : COLOURS.frondLight, side: THREE.DoubleSide }),
    );
    leaf.rotation.y = (i / fronds) * Math.PI * 2 + rnd() * 0.4;
    leaf.rotation.z = -0.35 - rnd() * 0.25; // Droop.
    crown.add(leaf);
  }
  group.add(crown);
  return { group, crown };
}

/* ---------------- The weather layer ---------------- */

const RINGS = 4;
const RING_POINTS = 96;

function ringPoint(i: number, t: number, spread: number, centre: { x: number; z: number }, out: THREE.Vector3) {
  const r = (0.75 + 0.8 * i) * spread;
  const wobble = 1 + 0.1 * Math.sin(2 * t + i * 1.7) + 0.05 * Math.sin(3 * t + i * 0.9);
  return out.set(centre.x + Math.cos(t) * r * wobble * 1.25, CHART_Y, centre.z + Math.sin(t) * r * wobble);
}

function arrowGeometry(head = 0.07) {
  const s = new THREE.Shape();
  s.moveTo(-0.18, -0.012);
  s.lineTo(0.06, -0.012);
  s.lineTo(0.06, -head);
  s.lineTo(0.2, 0);
  s.lineTo(0.06, head);
  s.lineTo(0.06, 0.012);
  s.lineTo(-0.18, 0.012);
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}

function triangleGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.11, 0);
  s.lineTo(0.11, 0);
  s.lineTo(0, 0.17);
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}

/* ---------------- Labels (HTML, so they stay crisp and use the brand fonts) ---------------- */

function label(className: string) {
  const el = document.createElement('div');
  el.className = `absolute left-0 top-0 whitespace-nowrap will-change-transform ${className}`;
  el.setAttribute('aria-hidden', 'true');
  return el;
}

/* ---------------- The scene ---------------- */

type Shown = {
  kind: PressureKind;
  millibars: number;
  cx: number;
  cz: number;
  spread: number;
  front: number;
  rain: number;
  layer: number;
};

export type ChartScene = {
  /** The canvas and its labels. Each step's panel moves this into itself. */
  root: HTMLDivElement;
  setWeather(weather: ChartWeather, options: { instant: boolean }): void;
  setSize(width: number, height: number): void;
  /** Animate, or draw one still frame (reduced motion, or off screen). */
  setRunning(running: boolean): void;
  renderOnce(): void;
};

let instance: ChartScene | null = null;

/** The one scene for the visit. Throws if the browser can't draw WebGL. */
export function getChartScene(): ChartScene {
  instance ??= createChartScene();
  return instance;
}

function createChartScene(): ChartScene {
  const root = document.createElement('div');
  root.className = 'absolute inset-0';
  const canvas = document.createElement('canvas');
  canvas.className = 'block h-full w-full';
  canvas.setAttribute('aria-hidden', 'true');
  const labels = document.createElement('div');
  labels.className = 'pointer-events-none absolute inset-0 overflow-hidden';
  root.append(canvas, labels);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(10, 12, 10);
  camera.lookAt(0, 0.4, 0);

  scene.add(new THREE.HemisphereLight('#d6e7ff', '#1a2a46', 1.5));
  const sun = new THREE.DirectionalLight('#fff3da', 2.4);
  sun.position.set(-4, 9, 3);
  scene.add(sun);

  const water = sea();
  scene.add(water.mesh);

  const main = island(7, 2.75, 5, ISLAND);
  const islet = island(23, 0.72, 2, { x: 3.2, z: 2.5 });
  scene.add(main.group, islet.group);

  // Palms on the lowest terrace, round the coast, and one on the islet.
  const rnd = seeded(11);
  const palms: { crown: THREE.Group; phase: number }[] = [];
  const plant = (group: THREE.Group, x: number, z: number, height: number, lean: number) => {
    const p = palm(height, lean, Math.atan2(z, x) + (rnd() - 0.5) * 0.6, rnd);
    p.group.position.set(x, 0.05 + TERRACE_HEIGHT, z);
    group.add(p.group);
    palms.push({ crown: p.crown, phase: rnd() * Math.PI * 2 });
  };
  const coast = main.shape(2.75 * 0.86);
  for (const i of [6, 19, 40, 55, 64])
    plant(main.group, coast[i].x, -coast[i].y, 0.75 + rnd() * 0.25, 0.16 + rnd() * 0.12);
  plant(islet.group, 0.05, -0.05, 0.62, 0.14);

  // Isobars, clipped a little beyond the tile so they read as a chart over it.
  const clipping = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), CLIP),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), CLIP),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), CLIP),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), CLIP),
  ];
  const isobars = Array.from({ length: RINGS }, (_, i) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RING_POINTS * 3), 3));
    const material = new THREE.LineBasicMaterial({
      color: COLOURS.isobar,
      transparent: true,
      opacity: i < 3 ? 0.85 : 0.4,
      clippingPlanes: clipping,
      depthWrite: false,
    });
    const line = new THREE.LineLoop(geometry, material);
    line.renderOrder = 2;
    scene.add(line);
    return { line, material, base: material.opacity };
  });

  const glowMaterial = new THREE.MeshBasicMaterial({
    map: radialTexture(),
    color: COLOURS.glowLow,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), glowMaterial);
  glow.rotation.x = -Math.PI / 2;
  glow.renderOrder = 1;
  scene.add(glow);

  // The front: a line with triangles along it, leading away from the low.
  const FRONT_POINTS = 48;
  const frontGeometry = new THREE.BufferGeometry();
  frontGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FRONT_POINTS * 3), 3));
  const frontMaterial = new THREE.LineBasicMaterial({
    color: COLOURS.front,
    transparent: true,
    depthWrite: false,
    clippingPlanes: clipping,
  });
  const frontLine = new THREE.Line(frontGeometry, frontMaterial);
  frontLine.renderOrder = 3;
  const TRIANGLES = 16;
  const triangleMaterial = new THREE.MeshBasicMaterial({
    color: COLOURS.front,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    clippingPlanes: clipping,
  });
  const triangles = new THREE.InstancedMesh(triangleGeometry(), triangleMaterial, TRIANGLES);
  triangles.renderOrder = 3;
  scene.add(frontLine, triangles);

  // Wind arrows on a loose grid, drifting round the pressure centre.
  const windRnd = seeded(5);
  const winds = Array.from({ length: 64 }, (_, i) => ({
    x: -7 + (i % 8) * 2 + (windRnd() - 0.5) * 1.2,
    z: -7 + Math.floor(i / 8) * 2 + (windRnd() - 0.5) * 1.2,
    phase: windRnd(),
  }));
  const windMaterial = new THREE.MeshBasicMaterial({
    color: COLOURS.wind,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const windMesh = new THREE.InstancedMesh(arrowGeometry(), windMaterial, winds.length);
  windMesh.renderOrder = 2;
  scene.add(windMesh);

  // Rain over the island.
  const DROPS = 160;
  const dropRnd = seeded(3);
  const drops = Array.from({ length: DROPS }, () => {
    const a = dropRnd() * Math.PI * 2;
    const r = Math.sqrt(dropRnd()) * 3.2;
    return {
      x: ISLAND.x + Math.cos(a) * r,
      z: ISLAND.z + Math.sin(a) * r,
      y: dropRnd() * 2.4,
      speed: 2.6 + dropRnd() * 1.4,
    };
  });
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3));
  const rainMaterial = new THREE.LineBasicMaterial({
    color: COLOURS.rain,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rain = new THREE.LineSegments(rainGeometry, rainMaterial);
  scene.add(rain);

  // HTML labels: the pressure centre, and the value of each of the first three isobars.
  const centreLabel = label(
    'flex flex-col items-center leading-none text-paper [text-shadow:0_1px_3px_rgb(6_14_34/0.9)]',
  );
  const centreLetter = document.createElement('span');
  centreLetter.className = 'font-display text-[2rem] font-semibold';
  const centreValue = document.createElement('span');
  centreValue.className = 'figures mt-0.5 rounded-[2px] bg-[#0a1330]/70 px-1 text-[0.7rem] ring-1 ring-paper/70';
  centreLabel.append(centreLetter, centreValue);
  const ringLabels = Array.from({ length: 3 }, () =>
    label('figures rounded-[2px] bg-[#0a1330]/70 px-1 text-[0.62rem] leading-tight text-paper ring-1 ring-paper/60'),
  );
  labels.append(...ringLabels, centreLabel);

  /* ---------------- State and drawing ---------------- */

  let shown: Shown | null = null;
  let target: ChartWeather | null = null;
  let width = 1;
  let height = 1;
  let time = 0;
  let running = false;
  let frame = 0;
  let last = 0;
  const dummy = new THREE.Object3D();
  const v = new THREE.Vector3();

  const toTarget = (w: ChartWeather): Shown => ({
    kind: w.kind,
    millibars: w.millibars,
    cx: w.centre.x,
    cz: w.centre.z,
    spread: w.spread,
    front: w.front,
    rain: w.rain,
    layer: 1,
  });

  /** Ease the shown weather towards the target. A low turning into a high fades out and back in. */
  function step(dt: number) {
    if (!target || !shown) return;
    const goal = toTarget(target);
    const k = 1 - Math.exp(-dt * 2.6);
    const swapping = goal.kind !== shown.kind;
    if (swapping) {
      shown.layer += (0 - shown.layer) * Math.min(1, k * 2.2);
      if (shown.layer < 0.03)
        Object.assign(shown, {
          kind: goal.kind,
          millibars: goal.millibars,
          cx: goal.cx,
          cz: goal.cz,
          spread: goal.spread,
        });
    } else {
      shown.layer += (1 - shown.layer) * k;
      shown.cx += (goal.cx - shown.cx) * k;
      shown.cz += (goal.cz - shown.cz) * k;
      shown.spread += (goal.spread - shown.spread) * k;
      shown.millibars += (goal.millibars - shown.millibars) * k;
    }
    shown.front += (goal.front - shown.front) * k;
    shown.rain += (goal.rain - shown.rain) * k;
  }

  /** Places an HTML label over a scene point and returns where it landed, in pixels. */
  function project(point: THREE.Vector3, el: HTMLElement, opacity: number) {
    const p = point.clone().project(camera);
    const x = ((p.x + 1) / 2) * width;
    const y = ((1 - p.y) / 2) * height;
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    el.style.opacity = String(opacity);
    return { x, y };
  }

  function draw() {
    if (!shown) return;
    const s = shown;
    const centre = { x: s.cx, z: s.cz };
    const layer = s.layer;

    water.uniforms.uTime.value = time;
    water.uniforms.uChop.value = 0.35 + s.rain * 0.65;
    main.surf.opacity = 0.5 + 0.12 * Math.sin(time * 1.3);
    islet.surf.opacity = 0.5 + 0.12 * Math.sin(time * 1.3 + 1);
    for (const p of palms) p.crown.rotation.z = Math.sin(time * 1.1 + p.phase) * (0.04 + s.rain * 0.06);

    // Isobars.
    isobars.forEach((ring, i) => {
      const positions = ring.line.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let j = 0; j < RING_POINTS; j++) {
        ringPoint(i, (j / RING_POINTS) * Math.PI * 2, s.spread, centre, v);
        positions.setXYZ(j, v.x, v.y, v.z);
      }
      positions.needsUpdate = true;
      ring.material.opacity = ring.base * layer;
    });

    // Glow at the centre.
    glow.position.set(s.cx, CHART_Y - 0.01, s.cz);
    glowMaterial.color.set(s.kind === 'low' ? COLOURS.glowLow : COLOURS.glowHigh);
    glowMaterial.opacity = 0.55 * layer;

    // Front, leading from the low towards (and, early on, across) the island.
    const front = s.kind === 'low' ? s.front : 0;
    const toIsland = new THREE.Vector2(ISLAND.x - s.cx, ISLAND.z - s.cz).normalize();
    const perp = new THREE.Vector2(-toIsland.y, toIsland.x);
    const length = 2 + 7.5 * front;
    const frontAt = (d: number, out: THREE.Vector3) => {
      const bend = 0.7 * Math.sin((d / 9.5) * Math.PI);
      return out.set(s.cx + toIsland.x * d + perp.x * bend, CHART_Y + 0.01, s.cz + toIsland.y * d + perp.y * bend);
    };
    const fp = frontGeometry.getAttribute('position') as THREE.BufferAttribute;
    for (let j = 0; j < FRONT_POINTS; j++) {
      frontAt(0.3 + (j / (FRONT_POINTS - 1)) * length, v);
      fp.setXYZ(j, v.x, v.y, v.z);
    }
    fp.needsUpdate = true;
    frontMaterial.opacity = Math.min(1, front * 2) * layer;
    triangleMaterial.opacity = frontMaterial.opacity;
    const next = new THREE.Vector3();
    for (let j = 0; j < TRIANGLES; j++) {
      const d = 0.8 + j * 0.55;
      const on = d < length;
      frontAt(d, dummy.position);
      frontAt(d + 0.05, next);
      dummy.rotation.set(0, Math.atan2(-(next.z - dummy.position.z), next.x - dummy.position.x), 0);
      dummy.scale.setScalar(on ? 1 : 0);
      dummy.updateMatrix();
      triangles.setMatrixAt(j, dummy.matrix);
    }
    triangles.instanceMatrix.needsUpdate = true;

    // Wind: round the centre, anticlockwise into a low and clockwise out of a high.
    const turn = s.kind === 'low' ? 1 : -1;
    const inflow = s.kind === 'low' ? -0.3 : 0.3;
    winds.forEach((w, i) => {
      const dx = w.x - s.cx;
      const dz = w.z - s.cz;
      const r = Math.hypot(dx, dz) || 1;
      const dirX = (-dz * turn) / r + (dx / r) * inflow;
      const dirZ = (dx * turn) / r + (dz / r) * inflow;
      const travel = (time * 0.22 + w.phase) % 1;
      dummy.position.set(w.x + dirX * travel * 0.6, CHART_Y, w.z + dirZ * travel * 0.6);
      dummy.rotation.set(0, Math.atan2(-dirZ, dirX), 0);
      const edge = Math.max(Math.abs(w.x), Math.abs(w.z)) > HALF ? 0.7 : 1;
      dummy.scale.setScalar(Math.sin(travel * Math.PI) * edge * (0.7 + 0.3 * Math.min(1, 3 / r)) * layer);
      dummy.updateMatrix();
      windMesh.setMatrixAt(i, dummy.matrix);
    });
    windMesh.instanceMatrix.needsUpdate = true;

    // Rain.
    rain.visible = s.rain > 0.02;
    rainMaterial.opacity = s.rain * 0.6;
    if (rain.visible) {
      const rp = rainGeometry.getAttribute('position') as THREE.BufferAttribute;
      drops.forEach((d, i) => {
        const y = 2.5 - ((time * d.speed + d.y) % 2.4);
        rp.setXYZ(i * 2, d.x, y, d.z);
        rp.setXYZ(i * 2 + 1, d.x - 0.04, y - 0.22, d.z + 0.04);
      });
      rp.needsUpdate = true;
    }

    renderer.render(scene, camera);

    // Labels follow the chart.
    centreLetter.textContent = s.kind === 'low' ? 'L' : 'H';
    centreValue.textContent = String(Math.round(s.millibars));
    const placed = [project(new THREE.Vector3(s.cx, CHART_Y, s.cz), centreLabel, layer > 0.05 ? layer : 0)];
    // Readings for rings 2 to 4 (the innermost ring sits too close to the centre label).
    const values = isobarValues({ kind: s.kind, millibars: Math.round(s.millibars) }, RINGS).slice(1);
    // Towards the island; when the centre sits over it, towards the front of the chart.
    const far = Math.hypot(ISLAND.x - s.cx, ISLAND.z - s.cz) > 1.5;
    const towards = far ? Math.atan2(ISLAND.z - s.cz, (ISLAND.x - s.cx) / 1.25) : Math.PI * 0.3;
    ringLabels.forEach((el, i) => {
      el.textContent = String(values[i]);
      ringPoint(i + 1, towards - 0.35 + i * 0.3, s.spread, centre, v);
      const inside = Math.abs(v.x) < HALF + 0.4 && Math.abs(v.z) < HALF + 0.4;
      const at = project(v, el, 0);
      // Skip a reading that would sit on top of one already shown.
      const clear = placed.every((q) => Math.abs(q.x - at.x) > 40 || Math.abs(q.y - at.y) > 22);
      if (inside && clear && layer > 0.3) {
        el.style.opacity = String(layer);
        placed.push(at);
      }
    });
  }

  function loop(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    time += dt;
    step(dt);
    draw();
    frame = requestAnimationFrame(loop);
  }

  return {
    root,
    setWeather(weather, { instant }) {
      target = weather;
      if (!shown || instant) shown = toTarget(weather);
      if (!running) draw();
    },
    setSize(w, h) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      renderer.setSize(width, height, false);
      // Frame the tile's diamond across the panel, as in the designs.
      const viewWidth = 12.6;
      const viewHeight = viewWidth / (width / height);
      camera.left = -viewWidth / 2;
      camera.right = viewWidth / 2;
      camera.top = viewHeight / 2 + 0.2;
      camera.bottom = -viewHeight / 2 + 0.2;
      camera.updateProjectionMatrix();
      draw();
    },
    setRunning(next) {
      if (next === running) return;
      running = next;
      if (running) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      } else {
        cancelAnimationFrame(frame);
      }
    },
    renderOnce: draw,
  };
}
