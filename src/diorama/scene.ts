/**
 * The pressure chart's 3D diorama: a block of clear sea with a small terraced island, seen from the
 * front-right corner like the designs, with the weather chart (isobars, pressure centre, front,
 * wind and rain) drawn over it. The customer's shop stands on the island, with its name on a
 * sign, so the chart reads as the outlook for their business. Round trees and hedgerows make it
 * a British hillside rather than a holiday island. The look is a soft clay model set in a resin block: pastel
 * colours, rounded edges, and water you can see the island's sandy base through.
 *
 * Built with plain three.js and loaded only in the browser, on wide screens. There is one scene
 * for the whole visit: each step's panel borrows its canvas, so the weather eases from one step
 * to the next instead of starting again.
 */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isobarValues, type ChartWeather, type PressureKind } from './weather';

const TILE = 10;
const HALF = TILE / 2;
const DEPTH = 1.1; // How deep the block of sea is.
const CHART_Y = 1.2; // The weather is drawn on a plane just above the island's summit.
const ISLAND = { x: -0.1, z: 0.4, radius: 2.6 };
const ISLET = { x: 3.55, z: -1.95, radius: 0.74 };
const CLIP = HALF + 0.8;
const TERRACE_HEIGHT = 0.17;
const SAND_SCALE = 1.06;

const COLOURS = {
  seaDeep: '#2a9cb8',
  seaMid: '#45b9c9',
  shallows: '#93e0d6',
  sideTop: '#62cfd5',
  sideBottom: '#2088a8',
  foam: '#ffffff',
  storm: '#5b7d8c',
  floor: '#e9dcbb',
  floorDeep: '#9ccfc6',
  sand: ['#f4e3bd', '#e5cc9a'],
  seabed: '#ead6a8',
  terraces: [
    ['#d2eaa8', '#b0d088'],
    ['#b8df8d', '#95c26c'],
    ['#9fd47c', '#7db55d'],
    ['#88c66c', '#68a652'],
  ],
  peak: ['#fbf8f1', '#ddd6c7'],
  trunk: '#8f6a48',
  /** Deeper, cooler greens than a tropical palm: oaks, beeches and hawthorn hedges. */
  canopy: ['#5f9e4c', '#6fae55', '#548f43'],
  hedge: ['#4f8a40', '#5c9a49', '#46803a'],
  shop: {
    wall: '#fbf3e2',
    roof: '#b0573f',
    chimney: '#9c4f3b',
    door: '#3f5d4c',
    window: '#ffd98a',
    awning: ['#d9604f', '#fbf3e2'],
    smoke: '#f1f3f6',
  },
  pebble: ['#f7f4ed', '#efdcb9', '#e6cda5'],
  plank: '#c79c6c',
  post: '#94704b',
  lighthouse: ['#fbf8f1', '#e0574a'],
  lamp: '#ffe6a0',
  cloud: '#ffffff',
  isobar: '#f6faff',
  halo: '#0a2846',
  /** Cold fronts: blue, with triangles. Warm fronts: red, with semicircles. */
  front: '#5aaeff',
  warmFront: '#ff6b5e',
  wind: '#f6faff',
  /** Wind arrows off the block, over the panel's white paper. */
  windOnPaper: '#3a5477',
  windEdge: '#06112b',
  rain: '#e2effd',
  /** The pressure field under the isobars, centre to edge: gold into green round a low, mint round a high. */
  fieldLow: ['#ffb02e', '#d6df3f', '#2fc98a'],
  fieldHigh: ['#fff07a', '#86e27a', '#25b89a'],
  rock: ['#bdb8ad', '#a39e94', '#cdc8bd'],
  spray: '#ffffff',
  sharkBack: '#34437c',
  sharkBelly: '#eef2f7',
  manta: '#4b5667',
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

/** A soft, matte, clay-like surface. */
const clay = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, ...extra });

/** A flat shape lying on the sea, extruded upwards with a rounded edge: one material for its top, one for its sides. */
function slab(points: THREE.Vector2[], depth: number, materials: THREE.Material[], y: number) {
  const extruded = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 1,
  });
  extruded.rotateX(-Math.PI / 2);
  // Smooth the rounded edge, but keep the crisp line between the sides and the flat top.
  const geometry = toCreasedNormals(extruded, Math.PI / 3);
  const mesh = new THREE.Mesh(geometry, materials);
  mesh.position.y = y;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * A soft square shadow, the shape of the block: a square of `fill` (a fraction of the texture)
 * blurred at its edges. Drawn with the canvas's own shadow, which every browser supports.
 */
function softSquareTexture(fill: number, softness: number, colour: string) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const side = size * fill;
  const at = (size - side) / 2;
  // Draw the square off the canvas and keep only its blurred shadow.
  ctx.shadowColor = colour;
  ctx.shadowBlur = size * softness;
  ctx.shadowOffsetX = size * 2;
  ctx.fillStyle = '#000';
  ctx.fillRect(at - size * 2, at, side, side);
  return new THREE.CanvasTexture(canvas);
}

/** Separable box blur, a few passes of which come out close to a gaussian. */
function blur(src: Float32Array, n: number, r: number, passes: number) {
  const a = src.slice();
  const b = new Float32Array(n * n);
  const w = 2 * r + 1;
  const at = (i: number) => Math.min(n - 1, Math.max(0, i));
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < n; y++) {
      const row = y * n;
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += a[row + at(x)];
      for (let x = 0; x < n; x++) {
        b[row + x] = sum / w;
        sum += a[row + at(x + r + 1)] - a[row + at(x - r)];
      }
    }
    for (let x = 0; x < n; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += b[at(y) * n + x];
      for (let y = 0; y < n; y++) {
        a[y * n + x] = sum / w;
        sum += b[at(y + r + 1) * n + x] - b[at(y - r) * n + x];
      }
    }
  }
  return a;
}

/**
 * How close each point of the sea is to land, for the water's shallows and surf. Red falls off
 * gently over a metre or so (the sandy shelf, swell lines); green falls off sharply (the surf line).
 */
function shoreField(coasts: { points: THREE.Vector2[]; at: { x: number; z: number } }[]) {
  const n = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, n, n);
  ctx.fillStyle = '#fff';
  const px = (v: number) => ((v + HALF) / TILE) * n;
  for (const coast of coasts) {
    ctx.beginPath();
    coast.points.forEach((p, i) => {
      const x = px(coast.at.x + p.x);
      const y = px(coast.at.z - p.y);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
  }
  const pixels = ctx.getImageData(0, 0, n, n).data;
  const mask = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) mask[i] = pixels[i * 4] / 255;
  const wide = blur(mask, n, 12, 3);
  const narrow = blur(mask, n, 3, 2);
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    data[i * 4] = Math.round(wide[i] * 255);
    data[i * 4 + 1] = Math.round(narrow[i] * 255);
    data[i * 4 + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, n, n);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  /** 0 out at sea, 0.5 on the coast, 1 inland. */
  const nearLand = (x: number, z: number) => {
    const i = Math.floor(((z + HALF) / TILE) * n) * n + Math.floor(((x + HALF) / TILE) * n);
    return wide[i] ?? 0;
  };
  return { texture, nearLand };
}

/* ---------------- The sea ---------------- */

const NOISE_GLSL = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // Bright wandering lines, like light focused by ripples.
  float caustic(vec2 p, float t) {
    float a = noise(p + vec2(t * 0.2, t * 0.08));
    float b = noise(p * 1.3 - vec2(t * 0.15, -t * 0.1) + 5.0);
    return pow(1.0 - abs(a - b), 14.0);
  }
`;

const WORLD_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const f = (n: number) => n.toFixed(3);

function sea(shore: THREE.Texture) {
  const uniforms = {
    uTime: { value: 0 },
    uChop: { value: 0.5 },
    uStorm: { value: 0 },
    uShore: { value: shore },
    uDeep: { value: new THREE.Color(COLOURS.seaDeep) },
    uMid: { value: new THREE.Color(COLOURS.seaMid) },
    uShallows: { value: new THREE.Color(COLOURS.shallows) },
    uFoam: { value: new THREE.Color(COLOURS.foam) },
    uStormTint: { value: new THREE.Color(COLOURS.storm) },
  };

  // The surface: clear aqua, paler and more see-through over the sandy shelf round the island.
  const top = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: WORLD_VERTEX,
    fragmentShader: /* glsl */ `
      uniform float uTime, uChop, uStorm;
      uniform sampler2D uShore;
      uniform vec3 uDeep, uMid, uShallows, uFoam, uStormTint;
      varying vec3 vWorld;
      ${NOISE_GLSL}
      void wave(vec2 p, vec2 d, float f, float a, float s, inout vec2 g) {
        float phase = dot(normalize(d), p) * f + uTime * s;
        g += a * f * normalize(d) * cos(phase);
      }
      void main() {
        vec2 p = vWorld.xz;
        vec4 shore = texture2D(uShore, (p + ${f(HALF)}) / ${f(TILE)});
        float far = shore.r;
        float near = shore.g;
        float t = uTime;

        float amp = 0.45 + 1.0 * uChop;
        vec2 g = vec2(0.0);
        wave(p, vec2(0.8, 0.6), 2.1, 0.05 * amp, 1.1, g);
        wave(p, vec2(0.3, 0.95), 3.4, 0.03 * amp, 1.5, g);
        wave(p, vec2(-0.6, 0.8), 5.3, 0.016 * amp, 2.0, g);
        wave(p, vec2(0.95, -0.3), 7.7, 0.01 * amp, 2.6, g);
        g *= 1.0 - 0.6 * smoothstep(0.2, 0.5, far);
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));

        float shelf = smoothstep(0.03, 0.45, far);
        vec3 colour = mix(uDeep, uMid, 0.5 + 0.35 * noise(p * 0.25 + t * 0.02));
        colour = mix(colour, uShallows, shelf);
        float alpha = mix(0.7, 0.36, shelf);

        vec3 light = normalize(vec3(-0.35, 1.0, 0.25));
        colour *= 1.0 + 0.7 * (dot(n, light) - light.y);
        colour += caustic(p * 2.2, t) * 0.14 * (1.0 - uStorm);
        float glint = pow(max(dot(n, normalize(vec3(0.1, 1.0, 0.15))), 0.0), 900.0);
        glint *= smoothstep(0.62, 0.85, noise(p * 6.0 + t * 0.4)) * (1.0 - smoothstep(0.1, 0.4, far)) * (1.0 - 0.8 * uStorm);
        colour += glint;
        alpha = max(alpha, glint);

        // A soft ring of surf round the coast, swell lines over the shelf, whitecaps in a storm.
        float n1 = noise(p * 3.0 + vec2(t * 0.15, -t * 0.1));
        float surf = smoothstep(0.24 - 0.1 * uStorm, 0.42, near + 0.05 * sin(t * 1.6 + n1 * 6.28)) * 0.9;
        float band = fract(far * 5.0 - t * 0.28);
        float swell = smoothstep(0.8, 0.94, band) * (1.0 - smoothstep(0.94, 1.0, band));
        swell *= smoothstep(0.04, 0.2, far) * (1.0 - smoothstep(0.38, 0.48, far)) * smoothstep(0.3, 0.7, n1);
        vec2 streak = vec2(p.x * 0.7 + p.y * 0.7, (p.y - p.x) * 2.4);
        float sn = noise(streak * 2.2 + vec2(t * 0.25, t * 0.05)) * 0.6 + noise(streak * 5.0 - vec2(t * 0.15, 0.0)) * 0.4;
        float caps = smoothstep(0.72, 0.9, sn) * 0.7 * uStorm * (1.0 - smoothstep(0.05, 0.3, far));
        // Storm swell: long rolling crests marching across the sea, darker in the troughs behind.
        float roll = fract(dot(p, normalize(vec2(0.75, 0.65))) * 1.1 - t * 0.9);
        float crest = smoothstep(0.84, 0.96, roll) * (1.0 - smoothstep(0.96, 1.0, roll));
        crest *= smoothstep(0.3, 0.6, noise(p * 1.3 + t * 0.1)) * (1.0 - smoothstep(0.05, 0.3, far)) * uStorm;
        colour *= 1.0 - 0.16 * uStorm * smoothstep(0.45, 0.84, roll) * (1.0 - smoothstep(0.05, 0.3, far));
        float foam = clamp(max(max(surf, swell * 0.4), max(caps, crest * 0.8)), 0.0, 1.0);
        colour = mix(colour, uFoam, foam);
        alpha = mix(alpha, 0.95, foam);

        // Grey-green and less clear under a storm.
        float luma = dot(colour, vec3(0.3, 0.55, 0.15));
        colour = mix(colour, uStormTint * (0.55 + luma), uStorm * 0.45);
        alpha = mix(alpha, 0.85, uStorm * 0.3);

        // A bright glassy lip round the block's top edge.
        float rim = smoothstep(${f(HALF - 0.07)}, ${f(HALF)}, max(abs(p.x), abs(p.y)));
        colour = mix(colour, vec3(1.0), rim * 0.75);
        alpha = max(alpha, rim * 0.9);

        gl_FragColor = vec4(colour, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  // The block's sides: tinted glass, deeper towards the bottom, with bright edges.
  const side = (shade: number, axis: number) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        uStorm: uniforms.uStorm,
        uShade: { value: shade },
        uAxis: { value: axis },
        uTop: { value: new THREE.Color(COLOURS.sideTop) },
        uBottom: { value: new THREE.Color(COLOURS.sideBottom) },
        uStormTint: uniforms.uStormTint,
      },
      vertexShader: WORLD_VERTEX,
      fragmentShader: /* glsl */ `
        uniform float uTime, uStorm, uShade, uAxis;
        uniform vec3 uTop, uBottom, uStormTint;
        varying vec3 vLocal;
        void main() {
          float y = vLocal.y;
          float t = y / ${f(DEPTH)} + 0.5;
          float along = mix(vLocal.z, vLocal.x, uAxis);
          vec3 colour = mix(uBottom, uTop, t);
          float alpha = mix(0.74, 0.5, t);
          // Light just under the surface, moving with the waves.
          float waterline = ${f(DEPTH / 2 - 0.05)} - 0.018 * sin(along * 4.0 + uTime * 1.2);
          colour = mix(colour, vec3(1.0), smoothstep(waterline - 0.05, waterline, y) * 0.3);
          colour = mix(colour, uStormTint * 0.9, uStorm * 0.35);
          colour *= uShade;
          float edge = min(min(${f(DEPTH / 2)} - y, y + ${f(DEPTH / 2)}), ${f(HALF)} - abs(along));
          float rim = 1.0 - smoothstep(0.0, 0.05, edge);
          colour = mix(colour, vec3(1.0), rim * 0.7);
          alpha = max(alpha, rim * 0.9);
          gl_FragColor = vec4(colour, alpha);
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
    });
  const right = side(0.86, 0);
  const left = side(1, 1);
  // Box faces: +x, -x, +y, -y, +z, -z. The camera sees the top, +x (right) and +z (left).
  const block = new THREE.Mesh(new THREE.BoxGeometry(TILE, DEPTH, TILE), [right, right, top, top, left, left]);
  block.position.y = -DEPTH / 2;

  // The sea floor, seen through the water: pale sand with light playing over it.
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(TILE - 0.02, TILE - 0.02),
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        uStorm: uniforms.uStorm,
        uShore: uniforms.uShore,
        uSand: { value: new THREE.Color(COLOURS.floor) },
        uDeep: { value: new THREE.Color(COLOURS.floorDeep) },
      },
      vertexShader: WORLD_VERTEX,
      fragmentShader: /* glsl */ `
        uniform float uTime, uStorm;
        uniform sampler2D uShore;
        uniform vec3 uSand, uDeep;
        varying vec3 vWorld;
        ${NOISE_GLSL}
        void main() {
          vec2 p = vWorld.xz;
          float far = texture2D(uShore, (p + ${f(HALF)}) / ${f(TILE)}).r;
          vec3 colour = mix(uDeep, uSand, 0.35 + 0.65 * smoothstep(0.0, 0.35, far));
          colour *= 0.94 + 0.06 * noise(p * 5.0);
          colour += caustic(p * 1.6, uTime * 1.2) * 0.35 * (1.0 - 0.8 * uStorm);
          gl_FragColor = vec4(colour, 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -DEPTH + 0.01;

  const group = new THREE.Group();
  group.add(floor, block);
  return { group, uniforms };
}

/* ---------------- The island ---------------- */

const TERRACE_SCALES = [0.96, 0.76, 0.56, 0.38, 0.2];

/**
 * The island's sandy base under the water: it flares out from the beach down to the sea floor,
 * so it shows through the glass like the model in a resin block.
 */
function seabedMound(shape: ReturnType<typeof coastline>, radius: number, flare: number, at: { x: number; z: number }) {
  const rings: [number, number][] = [
    [0, 0.02],
    [0.18, 0.14],
    [0.52, 0.4],
    [0.85, 0.75],
    [1, 1],
  ];
  const points = rings.map(([spread, depth]) =>
    shape(radius * SAND_SCALE + flare * spread).map(
      (p) =>
        new THREE.Vector3(
          THREE.MathUtils.clamp(at.x + p.x, -HALF + 0.04, HALF - 0.04) - at.x,
          -depth * (DEPTH - 0.02),
          THREE.MathUtils.clamp(at.z - p.y, -HALF + 0.04, HALF - 0.04) - at.z,
        ),
    ),
  );
  const n = points[0].length;
  const position = points.flatMap((ring) => ring.flatMap((p) => [p.x, p.y, p.z]));
  const index: number[] = [];
  for (let r = 0; r < rings.length - 1; r++)
    for (let i = 0; i < n; i++) {
      const a = r * n + i;
      const b = r * n + ((i + 1) % n);
      index.push(a, a + n, b, b, a + n, b + n);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // No shadows here: it reads as soft sand under clear water, not a dark hole.
  return new THREE.Mesh(geometry, clay(COLOURS.seabed, { side: THREE.DoubleSide, emissive: '#8f7f58' }));
}

function island(seed: number, radius: number, terraces: number, at: { x: number; z: number }, flare: number) {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  const shape = coastline(seed);
  group.add(seabedMound(shape, radius, flare, at));
  group.add(
    slab(
      shape(radius * SAND_SCALE),
      0.04,
      COLOURS.sand.map((c) => clay(c)),
      0,
    ),
  );

  const scales = TERRACE_SCALES.slice(0, terraces);
  // Each terrace sits a little off-centre, so the island rises to one side, like the designs.
  const shift = (i: number) => ({ x: -0.036 * i * radius, y: 0.03 * i * radius });
  const top = (i: number) => 0.05 + (i + 1) * TERRACE_HEIGHT;
  scales.forEach((s, i) => {
    const colours = i === terraces - 1 && terraces > 3 ? COLOURS.peak : COLOURS.terraces[Math.min(i, 3)];
    group.add(
      slab(
        shape(radius * s, shift(i)),
        TERRACE_HEIGHT - 0.04,
        colours.map((c) => clay(c)),
        0.07 + i * TERRACE_HEIGHT,
      ),
    );
  });
  /** A point just inside the edge of terrace i (or the beach, for -1), in the island's own space. */
  const onTerrace = (i: number, index: number, inset = 0.07) => {
    const p =
      i < 0 ? shape(radius * (SAND_SCALE - inset))[index] : shape(radius * (scales[i] - inset), shift(i))[index];
    return new THREE.Vector3(p.x, i < 0 ? 0.09 : top(i) + 0.03, -p.y);
  };
  return { group, shape, onTerrace, top };
}

/* ---------------- Trees, hedgerows, the shop, pebbles, the dock and the lighthouse ---------------- */

const trunkMaterial = clay(COLOURS.trunk);
const ball = new THREE.SphereGeometry(1, 18, 12);
const canopyMaterials = COLOURS.canopy.map((c) => clay(c));

/** A round, British-looking tree (an oak or a beech): a short trunk under a cluster of soft green puffs. */
function tree(at: THREE.Vector3, size: number, rnd: () => number) {
  const group = new THREE.Group();
  group.position.copy(at);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.12, size * 0.18, size * 0.9, 8), trunkMaterial);
  stem.position.y = size * 0.45;
  stem.castShadow = true;
  group.add(stem);
  // The crown sways from the top of the trunk.
  const crown = new THREE.Group();
  crown.position.y = size * 0.8;
  const puffs = 3 + Math.floor(rnd() * 2);
  for (let i = 0; i < puffs; i++) {
    const puff = new THREE.Mesh(ball, canopyMaterials[Math.floor(rnd() * canopyMaterials.length)]);
    const s = size * (0.6 + rnd() * 0.25) * (i ? 0.78 : 1);
    puff.scale.set(s, s * 0.9, s);
    const a = (i / puffs) * Math.PI * 2 + rnd();
    const r = i ? size * 0.42 : 0;
    puff.position.set(Math.cos(a) * r, size * (0.45 + (i ? 0.1 + rnd() * 0.2 : 0)), Math.sin(a) * r);
    puff.castShadow = true;
    crown.add(puff);
  }
  group.add(crown);
  return { group, crown };
}

/**
 * Hedgerows: lines of small, overlapping green puffs along the field edges, like the patchwork
 * of a British hillside. All of one island's hedges are one instanced mesh.
 */
function hedgerows(paths: THREE.Vector3[][], rnd: () => number) {
  const puffs: { at: THREE.Vector3; size: number; colour: string }[] = [];
  for (const path of paths) {
    for (let j = 0; j < path.length - 1; j++) {
      const a = path[j];
      const b = path[j + 1];
      const steps = Math.max(1, Math.round(a.distanceTo(b) / 0.055));
      for (let k = 0; k < steps; k++) {
        const size = 0.05 + rnd() * 0.018;
        const at = a.clone().lerp(b, k / steps);
        at.y += size * 0.55;
        puffs.push({ at, size, colour: COLOURS.hedge[Math.floor(rnd() * COLOURS.hedge.length)] });
      }
    }
  }
  const mesh = new THREE.InstancedMesh(ball, clay('#ffffff'), puffs.length);
  const dummy = new THREE.Object3D();
  const colour = new THREE.Color();
  puffs.forEach((p, i) => {
    dummy.position.copy(p.at);
    dummy.scale.set(p.size, p.size * 0.85, p.size);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, colour.set(p.colour));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * The customer's shop: a little bakery with cream walls, a tiled roof, a striped awning over a
 * warmly lit window, and smoke from the oven chimney. Its front faces +z.
 */
function shop() {
  const group = new THREE.Group();
  const W = 0.5;
  const D = 0.34;
  const H = 0.27;
  const solid = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  solid(new THREE.BoxGeometry(W, H, D), clay(COLOURS.shop.wall), 0, H / 2, 0);

  // A pitched roof, its ridge running along the front.
  const eave = 0.05;
  const gable = new THREE.Shape([
    new THREE.Vector2(-D / 2 - eave, 0),
    new THREE.Vector2(D / 2 + eave, 0),
    new THREE.Vector2(0, 0.2),
  ]);
  const roof = new THREE.ExtrudeGeometry(gable, { depth: W + eave * 2, bevelEnabled: false });
  roof.rotateY(Math.PI / 2);
  roof.translate(-W / 2 - eave, 0, 0);
  solid(toCreasedNormals(roof, Math.PI / 4), clay(COLOURS.shop.roof), 0, H, 0);
  solid(new THREE.BoxGeometry(0.065, 0.16, 0.065), clay(COLOURS.shop.chimney), W * 0.28, H + 0.13, -0.05);

  // The shop front: a door, a lit window and a striped awning over it.
  solid(new THREE.BoxGeometry(0.085, 0.16, 0.012), clay(COLOURS.shop.door), W * 0.3, 0.08, D / 2 + 0.004);
  const windowMaterial = new THREE.MeshBasicMaterial({ color: COLOURS.shop.window });
  solid(new THREE.BoxGeometry(0.22, 0.1, 0.012), windowMaterial, -W * 0.14, 0.115, D / 2 + 0.004);
  const stripes = 6;
  const awningWidth = 0.3;
  for (let i = 0; i < stripes; i++) {
    const stripe = solid(
      new THREE.BoxGeometry(awningWidth / stripes, 0.012, 0.11),
      clay(COLOURS.shop.awning[i % 2]),
      -W * 0.14 - awningWidth / 2 + (awningWidth / stripes) * (i + 0.5),
      0.2,
      D / 2 + 0.05,
    );
    stripe.rotation.x = 0.45;
  }

  // Smoke from the ovens: puffs that rise, grow and fade out, leaning with the wind.
  const smokeMaterial = clay(COLOURS.shop.smoke, { emissive: '#7d8796' });
  const smoke = Array.from({ length: 5 }, (_, i) => {
    const m = new THREE.Mesh(ball, smokeMaterial);
    group.add(m);
    return { mesh: m, phase: i / 5 };
  });
  const chimneyTop = new THREE.Vector3(W * 0.28, H + 0.22, -0.05);
  return { group, windowMaterial, smoke, chimneyTop, height: H + 0.24 };
}

const pebbleMaterials = COLOURS.pebble.map((c) => clay(c));

/** A smooth, flattened pebble. */
function pebble(at: THREE.Vector3, size: number, rnd: () => number) {
  const m = new THREE.Mesh(ball, pebbleMaterials[Math.floor(rnd() * pebbleMaterials.length)]);
  m.position.copy(at);
  m.scale.set(size * (1 + rnd() * 0.4), size * 0.6, size);
  m.rotation.y = rnd() * Math.PI;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A little wooden jetty, running out along +x. */
function dock(length: number) {
  const group = new THREE.Group();
  const plank = clay(COLOURS.plank);
  const post = clay(COLOURS.post);
  const planks = Math.round(length / 0.1);
  for (let i = 0; i < planks; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.025, 0.24), plank);
    m.position.set(i * 0.1, 0.11, 0);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  for (const x of [length * 0.45, length - 0.08])
    for (const z of [-0.1, 0.1]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), post);
      m.position.set(x, -0.13, z);
      m.castShadow = true;
      group.add(m);
    }
  return group;
}

function lighthouse() {
  const group = new THREE.Group();
  const [white, red] = COLOURS.lighthouse.map((c) => clay(c));
  const bands = 4;
  const height = 0.46;
  for (let i = 0; i < bands; i++) {
    const r0 = 0.1 - (0.035 * i) / bands;
    const r1 = 0.1 - (0.035 * (i + 1)) / bands;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, height / bands, 18), i % 2 ? red : white);
    m.position.y = (height / bands) * (i + 0.5);
    m.castShadow = true;
    group.add(m);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.025, 18), clay('#3a4457'));
  gallery.position.y = height + 0.012;
  const lampMaterial = new THREE.MeshBasicMaterial({ color: COLOURS.lamp });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 14), lampMaterial);
  lamp.position.y = height + 0.065;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.09, 18), red);
  roof.position.y = height + 0.15;
  group.add(gallery, lamp, roof);

  // A sweeping beam, seen when the weather closes in.
  const beamGeometry = new THREE.ConeGeometry(0.3, 2.2, 24, 1, true);
  beamGeometry.translate(0, -1.1, 0);
  beamGeometry.rotateZ(Math.PI / 2);
  const beamMaterial = new THREE.ShaderMaterial({
    uniforms: { uColour: { value: new THREE.Color(COLOURS.lamp) }, uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying float vDistance;
      void main() {
        vDistance = length(position) / 2.2;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour;
      uniform float uOpacity;
      varying float vDistance;
      void main() {
        gl_FragColor = vec4(uColour, pow(1.0 - clamp(vDistance, 0.0, 1.0), 1.6) * uOpacity);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(beamGeometry, beamMaterial);
  beam.position.y = lamp.position.y;
  beam.renderOrder = 3;
  group.add(beam);
  return { group, beam, beamMaterial, lampMaterial };
}

/** A soft puffy cloud. Grows in and out rather than fading, so it can stay solid. */
const cloudMaterial = clay(COLOURS.cloud, { emissive: '#8494aa' });
function cloud(rnd: () => number, size: number) {
  const group = new THREE.Group();
  const puffs = 5;
  for (let i = 0; i < puffs; i++) {
    const m = new THREE.Mesh(ball, cloudMaterial);
    const t = i / (puffs - 1) - 0.5;
    const s = size * (0.55 + 0.45 * Math.cos(t * Math.PI)) * (0.85 + rnd() * 0.3);
    m.scale.set(s, s * 0.85, s);
    m.position.set(t * size * 2.4, s * 0.2, (rnd() - 0.5) * size * 0.8);
    m.castShadow = true;
    group.add(m);
  }
  return group;
}

/* ---------------- Rocks, surf and sea life ---------------- */

const rockGeometry = new THREE.IcosahedronGeometry(1, 1);
const rockMaterials = COLOURS.rock.map((c) => clay(c, { flatShading: true }));

/** A cluster of sea stacks: craggy tops above the water, one broad base down to the sea floor. */
function rockCluster(rnd: () => number, size: number) {
  const group = new THREE.Group();
  const count = 3 + Math.floor(rnd() * 2);
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(rockGeometry, rockMaterials[i % rockMaterials.length]);
    const s = size * (i === 0 ? 1 : 0.45 + rnd() * 0.35);
    m.scale.set(s * (0.8 + rnd() * 0.4), s * (1.4 + rnd() * 0.9), s * (0.8 + rnd() * 0.4));
    const a = rnd() * Math.PI * 2;
    const r = i === 0 ? 0 : size * (0.7 + rnd() * 0.6);
    m.position.set(Math.cos(a) * r, -0.04, Math.sin(a) * r);
    m.rotation.set(rnd() * 0.5, rnd() * Math.PI, rnd() * 0.5);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  const base = new THREE.Mesh(rockGeometry, rockMaterials[1]);
  base.scale.set(size * 1.2, DEPTH / 2, size * 1.1);
  base.position.y = -DEPTH / 2;
  group.add(base);
  return group;
}

/** Foam for a breaking wave: a soft white band, tapered at its ends. */
function foamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float across;
      attribute float along;
      varying float vAcross;
      varying float vAlong;
      void main() {
        vAcross = across;
        vAlong = along;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAcross;
      varying float vAlong;
      void main() {
        // A bright leading edge (the front of the band faces the shore) with a softer trail.
        float edge = 1.0 - smoothstep(0.0, 0.35, abs(vAcross + 0.45));
        float trail = (1.0 - smoothstep(-0.2, 1.0, vAcross)) * 0.45;
        float a = max(edge, trail) * pow(sin(vAlong * 3.14159), 0.7) * uOpacity;
        gl_FragColor = vec4(1.0, 1.0, 1.0, a);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

const sprayGeometry = new THREE.IcosahedronGeometry(1, 1);
const sprayMaterial = clay(COLOURS.spray, { emissive: '#9db2c6' });

/** A thin, flat fin cut from a 2D outline (in the x–y plane), like folded paper. */
function fin(points: [number, number][], material: THREE.Material) {
  const outline = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: 0.014, bevelEnabled: false });
  geometry.translate(0, 0, -0.007);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  return mesh;
}

/**
 * A low-poly shark, like a papercraft model: navy back, white belly, nose along +x. It cruises
 * at the surface, so its back and dorsal fin break the water and the rest shows through it.
 */
function shark() {
  const group = new THREE.Group();
  const rings = 12;
  const sides = 8;
  const positions: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const x = -0.5 + t;
    const r = 0.125 * Math.pow(Math.sin(Math.PI * (0.07 + 0.93 * Math.pow(t, 1.3))), 0.7);
    // The snout sits a little low and the back a little high, like the real thing.
    const lift = 0.02 * Math.sin(Math.PI * t) - 0.025 * Math.max(0, t - 0.8) * 5;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      positions.push(x, lift + Math.sin(a) * r, Math.cos(a) * r * 0.8);
    }
  }
  positions.push(-0.5, 0, 0); // Centre of the tail end, to close it.
  const index: number[] = [];
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  const end = (rings + 1) * sides;
  for (let j = 0; j < sides; j++) index.push(end, (j + 1) % sides, j);
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(index);
  const body = indexed.toNonIndexed();
  body.computeVertexNormals();
  // Two-tone, face by face: navy on top, white underneath.
  const normals = body.getAttribute('normal');
  const colours: number[] = [];
  const navy = new THREE.Color(COLOURS.sharkBack);
  const belly = new THREE.Color(COLOURS.sharkBelly);
  for (let f = 0; f < normals.count; f += 3) {
    const ny = (normals.getY(f) + normals.getY(f + 1) + normals.getY(f + 2)) / 3;
    const c = ny < -0.3 ? belly : navy;
    for (let k = 0; k < 3; k++) colours.push(c.r, c.g, c.b);
  }
  body.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const bodyMesh = new THREE.Mesh(body, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  bodyMesh.castShadow = true;

  const finMaterial = clay(COLOURS.sharkBack, { flatShading: true, side: THREE.DoubleSide });
  const dorsal = fin(
    [
      [0.1, 0],
      [0.02, 0.1],
      [-0.06, 0.2],
      [-0.05, 0.08],
      [-0.1, 0],
    ],
    finMaterial,
  );
  dorsal.position.set(0.02, 0.1, 0);
  const second = fin(
    [
      [0.03, 0],
      [-0.02, 0.04],
      [-0.03, 0],
    ],
    finMaterial,
  );
  second.position.set(-0.32, 0.05, 0);
  // The tail swings from where it meets the body.
  const tail = new THREE.Group();
  tail.position.set(-0.48, 0.0, 0);
  tail.add(
    fin(
      [
        [0.03, 0.01],
        [-0.14, 0.22],
        [-0.1, 0.06],
        [-0.06, 0],
        [-0.1, -0.1],
        [0.03, -0.02],
      ],
      finMaterial,
    ),
  );
  const pectoral = (side: 1 | -1) => {
    const m = fin(
      [
        [0.06, 0],
        [-0.1, 0.2],
        [-0.05, 0],
      ],
      finMaterial,
    );
    m.rotation.set((side * Math.PI) / 2 + side * 0.45, 0, 0);
    m.position.set(0.12, -0.05, side * 0.07);
    return m;
  };
  group.add(bodyMesh, dorsal, second, tail, pectoral(1), pectoral(-1));
  return { group, tail };
}

/**
 * A manta ray gliding just under the surface: wide wings swept back to curved tips, two horn
 * lobes at the front and a long whip of a tail. Its wings bend as it beats them.
 */
function manta() {
  const group = new THREE.Group();
  const material = clay(COLOURS.manta, { side: THREE.DoubleSide });
  const outline = new THREE.Shape();
  outline.moveTo(0.13, 0);
  outline.lineTo(0.2, 0.03);
  outline.quadraticCurveTo(0.17, 0.065, 0.12, 0.08);
  outline.quadraticCurveTo(0.1, 0.32, -0.08, 0.5);
  outline.quadraticCurveTo(-0.05, 0.24, -0.17, 0.1);
  outline.lineTo(-0.2, 0);
  outline.lineTo(-0.17, -0.1);
  outline.quadraticCurveTo(-0.05, -0.24, -0.08, -0.5);
  outline.quadraticCurveTo(0.1, -0.32, 0.12, -0.08);
  outline.quadraticCurveTo(0.17, -0.065, 0.2, -0.03);
  outline.lineTo(0.13, 0);
  const wings = new THREE.ShapeGeometry(outline, 10);
  wings.rotateX(Math.PI / 2);
  const base = Float32Array.from(wings.getAttribute('position').array);
  const wingMesh = new THREE.Mesh(wings, material);
  wingMesh.castShadow = true;
  const body = new THREE.Mesh(ball, material);
  body.scale.set(0.15, 0.035, 0.085);
  const tail = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.19, 0, 0),
        new THREE.Vector3(-0.32, 0, 0.02),
        new THREE.Vector3(-0.45, 0, 0.08),
        new THREE.Vector3(-0.58, 0, 0.05),
      ]),
      16,
      0.007,
      4,
    ),
    material,
  );
  group.add(wingMesh, body, tail);
  /** Bend the wings: 1 is tips fully up, -1 fully down. */
  const flap = (amount: number) => {
    const position = wings.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const z = base[i * 3 + 2];
      const reach = Math.min(1, Math.abs(z) / 0.5);
      position.setY(i, amount * 0.16 * Math.pow(reach, 1.6) + 0.02 * Math.max(0, 1 - Math.abs(z) / 0.12));
    }
    position.needsUpdate = true;
    wings.computeVertexNormals();
  };
  return { group, flap };
}

/* ---------------- The weather layer ---------------- */

const RINGS = 4;
const RING_POINTS = 120;

function ringPoint(i: number, t: number, spread: number, centre: { x: number; z: number }, out: THREE.Vector3) {
  const r = (0.75 + 0.8 * i) * spread;
  const wobble = 1 + 0.1 * Math.sin(2 * t + i * 1.7) + 0.05 * Math.sin(3 * t + i * 0.9);
  return out.set(centre.x + Math.cos(t) * r * wobble * 1.25, CHART_Y, centre.z + Math.sin(t) * r * wobble);
}

/**
 * A line on the chart, drawn as a flat strip so it can be thicker than a pixel: a crisp core, a
 * thin dark edge (so it reads over pale water), and a soft coloured glow, fading out a little
 * beyond the tile.
 */
function glowLine(colour: string, core: number, glow: number, glowColour: string) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColour: { value: new THREE.Color(colour) },
      uHalo: { value: new THREE.Color(glowColour) },
      uEdge: { value: new THREE.Color(COLOURS.halo) },
      uOpacity: { value: 1 },
      uCore: { value: core },
      uHaloStrength: { value: glow },
    },
    vertexShader: /* glsl */ `
      attribute float across;
      varying float vAcross;
      varying vec2 vWorld;
      void main() {
        vAcross = across;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour, uHalo, uEdge;
      uniform float uOpacity, uCore, uHaloStrength;
      varying float vAcross;
      varying vec2 vWorld;
      void main() {
        float d = abs(vAcross);
        float aa = fwidth(d) * 1.2;
        float core = 1.0 - smoothstep(uCore - aa, uCore + aa, d);
        float dark = (1.0 - smoothstep(uCore + aa, uCore + 0.22, d)) * 0.45;
        float halo = pow(1.0 - d, 2.2) * uHaloStrength;
        // Glow, then the dark edge over it, then the core over both.
        vec3 colour = uHalo;
        float a = halo;
        colour = mix(colour, uEdge, dark);
        a = a + dark * (1.0 - a);
        colour = mix(colour, uColour, core);
        a = a + core * (1.0 - a);
        float fade = 1.0 - smoothstep(${f(HALF + 0.2)}, ${f(CLIP + 0.4)}, max(abs(vWorld.x), abs(vWorld.y)));
        gl_FragColor = vec4(colour, a * uOpacity * fade);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** A strip of `count` points, open or closed, whose path is set each frame. */
function ribbon(count: number, closed: boolean, width: number, material: THREE.Material) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(count * 6), 3);
  const across = new Float32Array(count * 2);
  const along = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    across[i * 2] = -1;
    across[i * 2 + 1] = 1;
    along[i * 2] = along[i * 2 + 1] = i / (count - 1);
  }
  geometry.setAttribute('position', position);
  geometry.setAttribute('across', new THREE.BufferAttribute(across, 1));
  geometry.setAttribute('along', new THREE.BufferAttribute(along, 1));
  const index: number[] = [];
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const a = i * 2;
    const b = ((i + 1) % count) * 2;
    index.push(a, a + 1, b, a + 1, b + 1, b);
  }
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const path = Array.from({ length: count }, () => new THREE.Vector3());
  const update = () => {
    for (let i = 0; i < count; i++) {
      const prev = path[closed ? (i - 1 + count) % count : Math.max(0, i - 1)];
      const next = path[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const l = Math.hypot(tx, tz) || 1;
      const nx = (-tz / l) * (width / 2);
      const nz = (tx / l) * (width / 2);
      const p = path[i];
      position.setXYZ(i * 2, p.x - nx, p.y, p.z - nz);
      position.setXYZ(i * 2 + 1, p.x + nx, p.y, p.z + nz);
    }
    position.needsUpdate = true;
  };
  return { mesh, path, update };
}

function arrowGeometry(grow = 0) {
  const shaft = 0.026 + grow;
  const head = 0.1 + grow * 1.4;
  const s = new THREE.Shape();
  s.moveTo(-0.22 - grow, -shaft);
  s.lineTo(0.05, -shaft);
  s.lineTo(0.05 - grow * 0.5, -head);
  s.lineTo(0.25 + grow * 1.8, 0);
  s.lineTo(0.05 - grow * 0.5, head);
  s.lineTo(0.05, shaft);
  s.lineTo(-0.22 - grow, shaft);
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}

function triangleGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.15, 0);
  s.lineTo(0.15, 0);
  s.lineTo(0, 0.22);
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** A warm front's mark: a semicircle on the line, bulging the same side as a cold front's triangles. */
function semicircleGeometry() {
  const g = new THREE.CircleGeometry(0.13, 16, 0, Math.PI);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** The pressure field's colour a given number of rings out from the centre (0 is the first ring). */
function fieldColour(kind: PressureKind, rings: number, out: THREE.Color) {
  const [inner, mid, outer] = (kind === 'low' ? COLOURS.fieldLow : COLOURS.fieldHigh).map((c) => new THREE.Color(c));
  out.copy(inner).lerp(mid, THREE.MathUtils.smoothstep(rings, -0.9, 1.2));
  return out.lerp(outer, THREE.MathUtils.smoothstep(rings, 1.0, 2.8));
}

/**
 * The pressure field: a soft wash of colour under the isobars, strongest at the centre and banded
 * a little at each ring, like the shading on a printed weather chart.
 */
function pressureField() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uCentre: { value: new THREE.Vector2() },
      uSpread: { value: 1 },
      uOpacity: { value: 1 },
      uInner: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uOuter: { value: new THREE.Color() },
    },
    vertexShader: WORLD_VERTEX,
    fragmentShader: /* glsl */ `
      uniform vec2 uCentre;
      uniform float uSpread, uOpacity;
      uniform vec3 uInner, uMid, uOuter;
      varying vec3 vWorld;
      void main() {
        vec2 d = vWorld.xz - uCentre;
        float t = atan(d.y, d.x / 1.25);
        // The same wobble as the isobars (taken mid-way between rings), so the bands follow them.
        float wobble = 1.0 + 0.1 * sin(2.0 * t + 2.55) + 0.05 * sin(3.0 * t + 1.35);
        float rings = (length(vec2(d.x / 1.25, d.y)) / wobble / uSpread - 0.75) / 0.8;
        vec3 colour = mix(uInner, uMid, smoothstep(-0.9, 1.2, rings));
        colour = mix(colour, uOuter, smoothstep(1.0, 2.8, rings));
        float a = (1.0 - smoothstep(1.8, 3.5, rings)) * mix(0.78, 0.5, smoothstep(-0.9, 1.4, rings));
        a *= 0.75 + 0.25 * smoothstep(0.35, 0.95, fract(rings));
        float fade = 1.0 - smoothstep(${f(HALF + 0.2)}, ${f(CLIP + 0.4)}, max(abs(vWorld.x), abs(vWorld.z)));
        gl_FragColor = vec4(colour, a * uOpacity * fade);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return { mesh, material };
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
  /** The name on the shop's sign. */
  setShop(name: string): void;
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(10, 12, 10);
  camera.lookAt(0, 0.4, 0);

  // Soft, bright studio light: a wide sky fill and a gentle sun with soft shadows.
  const sky = new THREE.HemisphereLight('#f2f8ff', '#a8c2cc', 1.9);
  scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff4e2', 2.1);
  sun.position.set(-4, 9, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 5;
  scene.add(sun);

  // A soft, square shadow under the block, nudged towards the viewer so a thin, even band shows
  // along its front edges: enough to sit it on the panel, not a grey halo across it.
  const SHADOW_SPAN = TILE * 1.3;
  const dropShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(SHADOW_SPAN, SHADOW_SPAN),
    new THREE.MeshBasicMaterial({
      map: softSquareTexture(TILE / SHADOW_SPAN, 0.07, 'rgba(10,30,50,0.32)'),
      transparent: true,
      depthWrite: false,
    }),
  );
  dropShadow.rotation.x = -Math.PI / 2;
  dropShadow.position.set(0.3, -DEPTH - 0.02, 0.3);
  dropShadow.renderOrder = -1;
  scene.add(dropShadow);

  const rnd = seeded(11);
  const main = island(7, ISLAND.radius, 5, ISLAND, 0.8);
  const islet = island(23, ISLET.radius, 2, ISLET, 0.35);
  scene.add(main.group, islet.group);

  const shore = shoreField([
    { points: main.shape(ISLAND.radius * SAND_SCALE), at: ISLAND },
    { points: islet.shape(ISLET.radius * SAND_SCALE), at: ISLET },
  ]);
  const water = sea(shore.texture);
  scene.add(water.group);

  // Shadows fall on the water too.
  const shadowCatcher = new THREE.Mesh(
    new THREE.PlaneGeometry(TILE, TILE),
    new THREE.ShadowMaterial({ color: '#0b4a5e', opacity: 0.14 }),
  );
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = 0.004;
  shadowCatcher.receiveShadow = true;
  shadowCatcher.renderOrder = 1;
  scene.add(shadowCatcher);

  // The customer's shop, on the lowest terrace at the front, facing out to sea by the jetty.
  const SHOP_INDEX = 63;
  const bakery = shop();
  const shopAt = main.onTerrace(0, SHOP_INDEX, 0.13);
  bakery.group.position.set(shopAt.x, shopAt.y - 0.03, shopAt.z);
  // A little larger than life, like the hero model on a diorama, so it reads at panel size.
  bakery.group.scale.setScalar(1.5);
  bakery.group.rotation.y = Math.atan2(shopAt.x, shopAt.z);
  main.group.add(bakery.group);
  const nearShop = (terrace: number, index: number) =>
    terrace === 0 && Math.min(Math.abs(index - SHOP_INDEX), 72 - Math.abs(index - SHOP_INDEX)) <= 6;

  // Round trees: big ones in the hedgerows round the coast, smaller ones over the hillside.
  const trees: { crown: THREE.Group; phase: number }[] = [];
  const plant = (group: THREE.Group, at: THREE.Vector3, size: number) => {
    const t = tree(at, size, rnd);
    group.add(t.group);
    trees.push({ crown: t.crown, phase: rnd() * Math.PI * 2 });
  };
  for (const i of [6, 19, 40, 54]) plant(main.group, main.onTerrace(0, i, 0.1), 0.2 + rnd() * 0.04);
  for (let terrace = 0; terrace < 4; terrace++) {
    const count = [6, 5, 4, 2][terrace];
    for (let k = 0; k < count; k++) {
      const index = Math.floor(((k + 0.3 + rnd() * 0.4) / count) * 72) % 72;
      const size = 0.13 + rnd() * 0.05;
      const inset = 0.08 + rnd() * 0.04;
      if (!nearShop(terrace, index)) plant(main.group, main.onTerrace(terrace, index, inset), size);
    }
  }
  plant(islet.group, islet.onTerrace(0, 22, 0.1), 0.09);
  plant(islet.group, islet.onTerrace(0, 52, 0.14), 0.12);

  // Hedgerows along the terrace edges, with a few running up the slope between them, so the
  // hillside reads as small fields. None in front of the shop.
  const hedgeRnd = seeded(41);
  const along = (terrace: number, from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, k) => main.onTerrace(terrace, (from + k) % 72, 0.03));
  const across = (terrace: number, index: number) => {
    const top = main.onTerrace(terrace + 1, index, -0.05);
    top.y = main.top(terrace) + 0.03;
    return [main.onTerrace(terrace, index, 0.03), top];
  };
  main.group.add(
    hedgerows(
      [
        along(0, 36, 52),
        along(0, 72, 86),
        along(1, 0, 22),
        along(1, 30, 50),
        along(2, 48, 70),
        across(0, 36),
        across(0, 14),
        across(0, 26),
        across(1, 22),
        across(1, 50),
      ],
      hedgeRnd,
    ),
  );

  // Pebbles along the beach, and a few just offshore.
  for (const i of [3, 9, 14, 24, 33, 37, 45, 58, 66]) {
    main.group.add(pebble(main.onTerrace(-1, i, 0.025 + rnd() * 0.03), 0.06 + rnd() * 0.05, rnd));
  }
  for (const i of [11, 35, 51]) {
    const at = main.onTerrace(-1, i, -0.08);
    at.y = 0.02;
    main.group.add(pebble(at, 0.09 + rnd() * 0.04, rnd));
  }
  for (const i of [30, 44]) islet.group.add(pebble(islet.onTerrace(-1, i, 0.03), 0.06, rnd));

  // A little jetty out from the front of the beach.
  const jettyAt = main.onTerrace(-1, 70, 0.12);
  const jetty = dock(0.95);
  jetty.position.set(jettyAt.x, 0, jettyAt.z);
  jetty.rotation.y = Math.atan2(-jettyAt.z, jettyAt.x);
  main.group.add(jetty);

  const light = lighthouse();
  light.group.position.set(-0.02, islet.top(1) + 0.02, 0.02);
  islet.group.add(light.group);

  // Sea stacks offshore. In a storm the waves break over them in bursts of spray.
  const rockRnd = seeded(31);
  const rocks = [
    { x: -3.9, z: 3.3, size: 0.28 },
    { x: 1.0, z: 4.2, size: 0.22 },
    { x: -3.8, z: -3.3, size: 0.25 },
    { x: 4.2, z: 1.5, size: 0.21 },
  ].map((r) => {
    const group = rockCluster(rockRnd, r.size);
    group.position.set(r.x, 0, r.z);
    scene.add(group);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(r.size * 1.6, r.size * 2.3, 28), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(r.x, 0.014, r.z);
    ring.renderOrder = 1;
    scene.add(ring);
    return { ...r, ring, ringMaterial };
  });

  // Breaking waves: bands of foam that roll in towards the coast and crash, in a storm.
  const WAVE_PERIOD = 3.4;
  const WAVE_ARRIVES = 0.78;
  const coasts = new Map([
    [main, main.shape(ISLAND.radius * SAND_SCALE)],
    [islet, islet.shape(ISLET.radius * SAND_SCALE)],
  ]);
  const breakers = [
    { isle: main, at: ISLAND, centre: 63, span: 9, reach: 1.4, phase: 0 },
    { isle: main, at: ISLAND, centre: 49, span: 8, reach: 1.3, phase: 0.4 },
    { isle: main, at: ISLAND, centre: 3, span: 8, reach: 1.3, phase: 0.7 },
    { isle: main, at: ISLAND, centre: 27, span: 8, reach: 1.2, phase: 0.2 },
    { isle: islet, at: ISLET, centre: 62, span: 12, reach: 0.8, phase: 0.55 },
  ].map((b) => {
    const material = foamMaterial();
    const line = ribbon(b.span * 2 + 1, false, 0.32, material);
    line.mesh.renderOrder = 1;
    scene.add(line.mesh);
    const coast = coasts.get(b.isle)!;
    const points = Array.from({ length: b.span * 2 + 1 }, (_, j) => coast[(b.centre - b.span + j + 72) % 72]);
    return { ...b, line, material, points };
  });

  // Spray: bursts where waves hit the rocks, and where each breaker reaches the shore.
  const DROPLETS = 18;
  const emitters = [
    ...rocks.map((r, i) => ({ x: r.x, z: r.z, reach: 0.55, height: 0.85, offset: i * 0.29, shore: false })),
    ...breakers.map((b) => {
      const mid = b.points[b.span];
      return {
        x: b.at.x + mid.x,
        z: b.at.z - mid.y,
        reach: 0.45,
        height: 0.5,
        offset: b.phase - WAVE_ARRIVES,
        shore: true,
      };
    }),
  ];
  const sprayRnd = seeded(17);
  const droplets = emitters.flatMap(() =>
    Array.from({ length: DROPLETS }, () => ({
      angle: sprayRnd() * Math.PI * 2,
      speed: 0.4 + sprayRnd() * 0.6,
      lift: 0.6 + sprayRnd() * 0.6,
      size: 0.03 + sprayRnd() * 0.035,
    })),
  );
  const spray = new THREE.InstancedMesh(sprayGeometry, sprayMaterial, droplets.length);
  spray.frustumCulled = false;
  scene.add(spray);

  // Sea life circling the island: shark fins in a storm, manta rays gliding under calm water.
  const swimmers = [
    { offset: 0.8, speed: 0.016, phase: 0.05 },
    { offset: 1.15, speed: -0.012, phase: 0.45 },
    { offset: 0.95, speed: 0.011, phase: 0.8 },
  ].map((w) => {
    const s = shark();
    const m = manta();
    scene.add(s.group, m.group);
    return { ...w, shark: s, manta: m };
  });
  const mainCoast = coasts.get(main)!;
  /** A point on a loop round the main island, `offset` out from its beach. */
  const swimPoint = (u: number, offset: number, out: THREE.Vector3) => {
    const f = (((u % 1) + 1) % 1) * 72;
    const a = mainCoast[Math.floor(f) % 72];
    const b = mainCoast[(Math.floor(f) + 1) % 72];
    const x = a.x + (b.x - a.x) * (f % 1);
    const y = a.y + (b.y - a.y) * (f % 1);
    const r = Math.hypot(x, y) || 1;
    return out.set(ISLAND.x + x + (x / r) * offset, 0, ISLAND.z - (y + (y / r) * offset));
  };

  // Rain clouds, over the island while the low passes.
  const clouds = [
    { group: cloud(rnd, 0.42), x: -1.6, z: -0.9, y: 2.3 },
    { group: cloud(rnd, 0.34), x: 1.1, z: -1.4, y: 2.15 },
    { group: cloud(rnd, 0.3), x: -0.2, z: 1.6, y: 2.45 },
  ];
  for (const c of clouds) scene.add(c.group);

  // The pressure field, and the isobars over it: near-white rings tinted and glowing with the
  // field's colour, strongest nearest the centre.
  const field = pressureField();
  field.mesh.position.y = CHART_Y - 0.02;
  scene.add(field.mesh);
  const isobars = Array.from({ length: RINGS }, (_, i) => {
    const material = glowLine(COLOURS.isobar, 0.26, i < 3 ? 0.62 : 0.4, COLOURS.fieldLow[0]);
    const line = ribbon(RING_POINTS, true, 0.32, material);
    line.mesh.renderOrder = 2;
    scene.add(line.mesh);
    return { line, material, base: [0.95, 0.88, 0.78, 0.5][i] };
  });
  const ringColour = new THREE.Color();
  // Arrows over the sea are white; off the block, over the white panel, they're ink.
  const windOnSea = new THREE.Color('#ffffff');
  const windOnPaper = new THREE.Color(COLOURS.windOnPaper);
  const white = new THREE.Color(COLOURS.isobar);

  // Weather fronts: a line with its marks along one side. Each low trails a cold front (blue,
  // triangles) and a warm front (red, semicircles); under a high, a distant system crosses the
  // far corner of the chart, well away from the shop.
  const clipping = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), CLIP),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), CLIP),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), CLIP),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), CLIP),
  ];
  const FRONT_POINTS = 64;
  const MARKS = 18;
  const coldMark = triangleGeometry();
  const warmMark = semicircleGeometry();
  const weatherFront = (warm: boolean) => {
    const colour = warm ? COLOURS.warmFront : COLOURS.front;
    const material = glowLine(colour, 0.32, 0.35, colour);
    const line = ribbon(FRONT_POINTS, false, 0.3, material);
    line.mesh.renderOrder = 3;
    const markMaterial = new THREE.MeshBasicMaterial({
      color: colour,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      clippingPlanes: clipping,
    });
    const marks = new THREE.InstancedMesh(warm ? warmMark : coldMark, markMaterial, MARKS);
    marks.renderOrder = 3;
    marks.frustumCulled = false;
    scene.add(line.mesh, marks);
    return { line, material, markMaterial, marks };
  };
  const fronts = {
    cold: weatherFront(false),
    warm: weatherFront(true),
    farCold: weatherFront(false),
    farWarm: weatherFront(true),
  };
  /** A gently bowed path on the chart, from `from` along `dir`. */
  const bowed =
    (from: { x: number; z: number }, dir: THREE.Vector2, bow: number, span: number) =>
    (d: number, out: THREE.Vector3) => {
      const bend = bow * Math.sin((d / span) * Math.PI);
      return out.set(from.x + dir.x * d - dir.y * bend, CHART_Y + 0.01, from.z + dir.y * d + dir.x * bend);
    };
  /** Lays a front along `at` from `start` for `length`, with its marks spaced along it. */
  const placeFront = (
    f: ReturnType<typeof weatherFront>,
    at: (d: number, out: THREE.Vector3) => THREE.Vector3,
    start: number,
    length: number,
    opacity: number,
  ) => {
    const on = opacity > 0.01;
    f.line.mesh.visible = f.marks.visible = on;
    if (!on) return;
    for (let j = 0; j < FRONT_POINTS; j++) at(start + (j / (FRONT_POINTS - 1)) * length, f.line.path[j]);
    f.line.update();
    f.material.uniforms.uOpacity.value = opacity;
    f.markMaterial.opacity = opacity;
    for (let j = 0; j < MARKS; j++) {
      const d = start + 0.5 + j * 0.55;
      at(d, dummy.position);
      at(d + 0.05, next);
      dummy.rotation.set(0, Math.atan2(-(next.z - dummy.position.z), next.x - dummy.position.x), 0);
      dummy.scale.setScalar(d < start + length - 0.15 ? 1 : 0);
      dummy.updateMatrix();
      f.marks.setMatrixAt(j, dummy.matrix);
    }
    f.marks.instanceMatrix.needsUpdate = true;
  };

  // Wind arrows on a loose grid, drifting round the pressure centre: solid, with a dark edge so
  // they read over bright water as well as the dark panel.
  const windRnd = seeded(5);
  const winds = Array.from({ length: 64 }, (_, i) => ({
    x: -7 + (i % 8) * 2 + (windRnd() - 0.5) * 1.2,
    z: -7 + Math.floor(i / 8) * 2 + (windRnd() - 0.5) * 1.2,
    phase: windRnd(),
  }));
  const windEdgeMaterial = new THREE.MeshBasicMaterial({
    color: COLOURS.windEdge,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const windMaterial = new THREE.MeshBasicMaterial({
    color: COLOURS.wind,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const windEdge = new THREE.InstancedMesh(arrowGeometry(0.03), windEdgeMaterial, winds.length);
  const windMesh = new THREE.InstancedMesh(arrowGeometry(), windMaterial, winds.length);
  windEdge.renderOrder = 4;
  windMesh.renderOrder = 5;
  windEdge.frustumCulled = windMesh.frustumCulled = false;
  scene.add(windEdge, windMesh);

  // Rain over the island, and splashes where it lands on the sea.
  const DROPS = 220;
  const dropRnd = seeded(3);
  const drops = Array.from({ length: DROPS }, () => {
    const a = dropRnd() * Math.PI * 2;
    const r = Math.sqrt(dropRnd()) * 3.4;
    return {
      x: ISLAND.x + Math.cos(a) * r,
      z: ISLAND.z + Math.sin(a) * r,
      y: dropRnd() * 2.3,
      speed: 2.8 + dropRnd() * 1.4,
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
  rain.frustumCulled = false;
  rain.renderOrder = 2;
  scene.add(rain);

  const splashGeometry = new THREE.RingGeometry(0.045, 0.065, 20);
  splashGeometry.rotateX(-Math.PI / 2);
  const splashData: { x: number; z: number; phase: number; speed: number }[] = [];
  while (splashData.length < 48) {
    const a = dropRnd() * Math.PI * 2;
    const r = Math.sqrt(dropRnd()) * 3.6;
    const x = ISLAND.x + Math.cos(a) * r;
    const z = ISLAND.z + Math.sin(a) * r;
    if (shore.nearLand(x, z) < 0.35) splashData.push({ x, z, phase: dropRnd(), speed: 0.9 + dropRnd() * 0.6 });
  }
  const splashes = new THREE.InstancedMesh(
    splashGeometry,
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    splashData.length,
  );
  splashes.frustumCulled = false;
  splashes.renderOrder = 1;
  const black = new THREE.Color(0, 0, 0);
  splashData.forEach((_, i) => splashes.setColorAt(i, black));
  scene.add(splashes);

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
  // The shop's name on a little signboard above its roof, so it reads as the customer's business.
  const shopLabel = label('flex flex-col items-center');
  const shopName = document.createElement('span');
  shopName.className =
    'rounded-[2px] bg-paper px-1.5 py-px font-display text-[0.75rem] font-semibold leading-tight text-ink shadow-[0_1px_4px_rgb(6_14_34/0.45)] ring-1 ring-ink/25';
  shopName.textContent = 'Your shop';
  const shopPin = document.createElement('span');
  shopPin.className = 'h-1.5 w-px bg-ink/60';
  shopLabel.append(shopName, shopPin);
  labels.append(...ringLabels, centreLabel, shopLabel);
  const shopTop = new THREE.Vector3(0, bakery.height + 0.04, 0);
  main.group.updateMatrixWorld(true);
  bakery.group.localToWorld(shopTop);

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
  const next = new THREE.Vector3();
  const tint = new THREE.Color();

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
  function project(point: THREE.Vector3, el: HTMLElement, opacity: number, anchor = '-50%') {
    const p = point.clone().project(camera);
    const x = ((p.x + 1) / 2) * width;
    const y = ((1 - p.y) / 2) * height;
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, ${anchor})`;
    el.style.opacity = String(opacity);
    return { x, y };
  }

  function draw() {
    if (!shown) return;
    const s = shown;
    const centre = { x: s.cx, z: s.cz };
    const layer = s.layer;
    const storm = s.rain;

    // Light and sea follow the weather: dimmer and choppier in the rain, bright and calm in a high.
    sun.intensity = 2.1 - 0.9 * storm;
    sky.intensity = 1.9 - 0.5 * storm;
    water.uniforms.uTime.value = time;
    water.uniforms.uChop.value = 0.2 + storm * 0.8;
    water.uniforms.uStorm.value = storm;
    for (const t of trees) {
      t.crown.rotation.z = Math.sin(time * 1.1 + t.phase) * (0.02 + storm * 0.06);
      t.crown.rotation.x = Math.sin(time * 0.9 + t.phase * 2) * (0.01 + storm * 0.03);
    }

    const lit = Math.max(0, Math.min(1, (storm - 0.1) * 2.5));
    light.beam.rotation.y = time * 0.9;
    light.beamMaterial.uniforms.uOpacity.value = 0.32 * lit;
    light.lampMaterial.color.set(COLOURS.lamp).multiplyScalar(0.75 + 0.35 * lit * (0.6 + 0.4 * Math.sin(time * 5.6)));
    bakery.windowMaterial.color.set(COLOURS.shop.window).multiplyScalar(0.85 + 0.3 * lit);

    // Smoke from the bakery's ovens, blown further sideways in the wind and rain.
    for (const puff of bakery.smoke) {
      const u = (time * 0.22 + puff.phase) % 1;
      puff.mesh.position.set(
        bakery.chimneyTop.x + u * (0.1 + storm * 0.35),
        bakery.chimneyTop.y + u * (0.42 - storm * 0.18),
        bakery.chimneyTop.z,
      );
      puff.mesh.scale.setScalar((0.025 + 0.06 * u) * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.08)));
    }

    const cloudScale = THREE.MathUtils.smoothstep(storm, 0.08, 0.6);
    clouds.forEach((c, i) => {
      const drift = Math.sin(time * 0.12 + i * 2) * 0.25;
      c.group.position.set(ISLAND.x + c.x + drift, c.y, ISLAND.z + c.z - drift * 0.5);
      c.group.scale.setScalar(cloudScale);
      c.group.visible = cloudScale > 0.01;
    });

    // Rough seas: rocks take the waves, breakers roll in and crash on the shore.
    const rough = THREE.MathUtils.smoothstep(storm, 0.1, 0.6);
    rocks.forEach((r, i) => {
      const u = ((time / 2.6 + i * 0.29) % 1) / 0.4;
      r.ring.visible = rough > 0.01 && u < 1;
      r.ring.scale.setScalar(1 + u * 1.4);
      r.ringMaterial.opacity = rough * (1 - u) * 0.8;
    });
    for (const b of breakers) {
      const cycle = (time / WAVE_PERIOD + b.phase) % 1;
      const run = Math.min(1, cycle / WAVE_ARRIVES);
      const out = b.reach * (1 - run * run) + 0.04;
      b.points.forEach((p, j) => {
        const r = Math.hypot(p.x, p.y) || 1;
        b.line.path[j].set(b.at.x + p.x + (p.x / r) * out, 0.016, b.at.z - (p.y + (p.y / r) * out));
      });
      b.line.update();
      b.material.uniforms.uOpacity.value =
        rough * THREE.MathUtils.smoothstep(cycle, 0, 0.2) * (1 - THREE.MathUtils.smoothstep(cycle, WAVE_ARRIVES, 0.95));
    }
    emitters.forEach((e, ei) => {
      const period = e.shore ? WAVE_PERIOD : 2.6;
      const cycle = (((time / period + e.offset) % 1) + 1) % 1;
      const u = cycle / 0.4;
      for (let k = 0; k < DROPLETS; k++) {
        const d = droplets[ei * DROPLETS + k];
        const on = rough > 0.01 && u < 1;
        dummy.position.set(
          e.x + Math.cos(d.angle) * e.reach * d.speed * u,
          0.03 + e.height * d.lift * 4 * u * (1 - u),
          e.z + Math.sin(d.angle) * e.reach * d.speed * u,
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(on ? d.size * (1 - u * 0.6) * rough : 0);
        dummy.updateMatrix();
        spray.setMatrixAt(ei * DROPLETS + k, dummy.matrix);
      }
    });
    spray.instanceMatrix.needsUpdate = true;

    // Sharks in a storm turn into manta rays as it calms.
    const sharkness = THREE.MathUtils.smoothstep(storm, 0.3, 0.55);
    for (const w of swimmers) {
      const speed = w.speed * (0.6 + sharkness * 0.8);
      const u = w.phase + time * speed;
      swimPoint(u, w.offset, v);
      swimPoint(u + Math.sign(speed) * 0.004, w.offset, next);
      const heading = Math.atan2(-(next.z - v.z), next.x - v.x);
      w.shark.group.position.set(v.x, -0.035, v.z);
      w.shark.group.rotation.set(0, heading + Math.sin(time * 3 + w.phase * 9) * 0.08, 0);
      w.shark.group.scale.setScalar(1.15 * sharkness);
      w.shark.group.visible = sharkness > 0.01;
      w.shark.tail.rotation.y = Math.sin(time * 6 + w.phase * 9) * 0.45;
      w.manta.group.position.set(v.x, -0.16 + Math.sin(time * 0.8 + w.phase * 7) * 0.04, v.z);
      w.manta.group.rotation.set(0, heading, Math.sin(time * 0.6 + w.phase * 5) * 0.06);
      w.manta.group.scale.setScalar(1.45 * (1 - sharkness));
      w.manta.group.visible = sharkness < 0.99;
      if (w.manta.group.visible) w.manta.flap(Math.sin(time * 1.8 + w.phase * 11));
    }

    // The pressure field and isobars, coloured for a low or a high.
    const ramp = s.kind === 'low' ? COLOURS.fieldLow : COLOURS.fieldHigh;
    field.mesh.position.x = s.cx;
    field.mesh.position.z = s.cz;
    field.material.uniforms.uCentre.value.set(s.cx, s.cz);
    field.material.uniforms.uSpread.value = s.spread;
    field.material.uniforms.uOpacity.value = layer;
    (['uInner', 'uMid', 'uOuter'] as const).forEach((key, i) => field.material.uniforms[key].value.set(ramp[i]));
    isobars.forEach((ring, i) => {
      for (let j = 0; j < RING_POINTS; j++)
        ringPoint(i, (j / RING_POINTS) * Math.PI * 2, s.spread, centre, ring.line.path[j]);
      ring.line.update();
      ring.material.uniforms.uOpacity.value = ring.base * layer;
      fieldColour(s.kind, i, ringColour);
      ring.material.uniforms.uHalo.value.copy(ringColour);
      ring.material.uniforms.uColour.value.copy(white).lerp(ringColour, 0.55);
    });

    // The low's fronts: the cold front leads towards (and, early on, across) the island; the
    // warm front curves off the other way, towards the front of the chart.
    const front = s.kind === 'low' ? s.front : 0;
    const strength = Math.min(1, 0.15 + front * 2) * layer * (s.kind === 'low' ? 1 : 0);
    const toIsland = new THREE.Vector2(ISLAND.x - s.cx, ISLAND.z - s.cz).normalize();
    const away = toIsland.clone().rotateAround(new THREE.Vector2(), (-80 * Math.PI) / 180);
    const centreAt = { x: s.cx, z: s.cz };
    placeFront(fronts.cold, bowed(centreAt, toIsland, 0.7, 9.5), 0.3, 2 + 7.5 * front, strength);
    placeFront(fronts.warm, bowed(centreAt, away, 0.5, 7), 0.3, 1.8 + 4 * front, strength);

    // Under a high, a distant frontal system crosses the right of the chart, opposite the high
    // and clear of the shop, moving further off as the high strengthens.
    const off = THREE.MathUtils.clamp((s.millibars - 1010) / 14, 0, 1) * 0.6;
    const farLow = { x: 5.6 + off, z: -4.6 - off };
    // It fades out as the sky clears, so the chart is completely calm at clear skies.
    const clearing = 1 - THREE.MathUtils.smoothstep(s.millibars, 1015, 1022);
    const distant = s.kind === 'high' ? layer * 0.85 * clearing : 0;
    // The cold front runs down the right-hand edge, past the lighthouse; the warm front along the back.
    placeFront(fronts.farCold, bowed(farLow, new THREE.Vector2(-0.3, 1).normalize(), -0.25, 8), 1.5, 4, distant);
    placeFront(fronts.farWarm, bowed(farLow, new THREE.Vector2(-1, 0.3).normalize(), 0.2, 8), 1.8, 3.6, distant);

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
      dummy.position.set(w.x + dirX * travel * 0.6, CHART_Y + 0.02, w.z + dirZ * travel * 0.6);
      dummy.rotation.set(0, Math.atan2(-dirZ, dirX), 0);
      const edge = Math.max(Math.abs(w.x), Math.abs(w.z)) > HALF ? 0.75 : 1;
      const fade = Math.min(1, Math.sin(travel * Math.PI) * 1.6);
      dummy.scale.setScalar(fade * edge * (0.75 + 0.35 * Math.min(1, 3 / r)) * layer);
      dummy.updateMatrix();
      windMesh.setMatrixAt(i, dummy.matrix);
      windMesh.setColorAt(i, edge < 1 ? windOnPaper : windOnSea);
      windEdge.setMatrixAt(i, dummy.matrix);
    });
    windMesh.instanceMatrix.needsUpdate = true;
    if (windMesh.instanceColor) windMesh.instanceColor.needsUpdate = true;
    windEdge.instanceMatrix.needsUpdate = true;

    // Rain, and its splashes.
    rain.visible = storm > 0.02;
    splashes.visible = rain.visible;
    rainMaterial.opacity = Math.min(0.55, storm * 0.6);
    if (rain.visible) {
      const rp = rainGeometry.getAttribute('position') as THREE.BufferAttribute;
      drops.forEach((d, i) => {
        const y = 2.3 - ((time * d.speed + d.y) % 2.3);
        rp.setXYZ(i * 2, d.x, y, d.z);
        rp.setXYZ(i * 2 + 1, d.x - 0.05, y - 0.26, d.z + 0.05);
      });
      rp.needsUpdate = true;
      splashData.forEach((d, i) => {
        const life = (time * d.speed + d.phase) % 1;
        dummy.position.set(d.x, 0.012, d.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.4 + 2.4 * life);
        dummy.updateMatrix();
        splashes.setMatrixAt(i, dummy.matrix);
        splashes.setColorAt(i, tint.setScalar((1 - life) * (1 - life) * storm * 0.55));
      });
      splashes.instanceMatrix.needsUpdate = true;
      if (splashes.instanceColor) splashes.instanceColor.needsUpdate = true;
    }

    renderer.render(scene, camera);

    // Labels follow the chart.
    centreLetter.textContent = s.kind === 'low' ? 'L' : 'H';
    centreValue.textContent = String(Math.round(s.millibars));
    const placed: { x: number; y: number; half: number }[] = [
      { ...project(new THREE.Vector3(s.cx, CHART_Y, s.cz), centreLabel, layer > 0.05 ? layer : 0), half: 20 },
    ];
    // The shop's sign sits above its roof; isobar readings keep clear of it.
    const sign = project(shopTop, shopLabel, 1, '-100%');
    placed.push({ x: sign.x, y: sign.y - 14, half: shopName.textContent!.length * 3.8 + 8 });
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
      const clear = placed.every((q) => Math.abs(q.x - at.x) > q.half + 20 || Math.abs(q.y - at.y) > 22);
      if (inside && clear && layer > 0.3) {
        el.style.opacity = String(layer);
        placed.push({ ...at, half: 20 });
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
    setShop(name) {
      if (shopName.textContent === name) return;
      shopName.textContent = name;
      if (!running) draw();
    },
    setSize(w, h) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      renderer.setSize(width, height, false);
      // Fit the whole block in the panel, whatever its shape, a little below centre so the chart
      // has room above it.
      const aspect = width / height;
      const viewWidth = Math.max(14.8, 11.2 * aspect);
      const viewHeight = viewWidth / aspect;
      camera.left = -viewWidth / 2;
      camera.right = viewWidth / 2;
      camera.top = viewHeight / 2 - 0.45;
      camera.bottom = -viewHeight / 2 - 0.45;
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
