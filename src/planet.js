// Earth's Server: the subscriber planet. One subscriber = one animal from the episodes, spawned on a voxel planet.
// The animals are the episode heroes, baked unchanged by tools/bake-animals.mjs into animals.js (window.ANIMALS).
// Build: node build.mjs  (bundles this file + three.js into site/planet.bundle.js so index.html opens straight from disk)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const CFG = Object.assign({
  channelId: 'UCki5slD1XyxJPHi2DWjMSgA',
  subscribeUrl: 'https://www.youtube.com/channel/UCki5slD1XyxJPHi2DWjMSgA?sub_confirmation=1',
  channelUrl: 'https://www.youtube.com/channel/UCki5slD1XyxJPHi2DWjMSgA',
  source: 'demo', demoCount: 37, countUrl: 'count.json', apiKey: '', refreshSeconds: 300,
  shardCapacity: 153, devPanel: true,
}, window.PLANET_CONFIG || {});
const CUBE = 0.055;             // one animal cube in planet units (a planet cube is 1)
const PROP_CUBE = 0.12;         // scenery cube (trees stay readable from orbit)
              // one animal cube in planet units (a planet cube is 1): the animals are game pieces on the map
const CAP = CFG.shardCapacity;  // animals per planet ("shard"); the next subscriber after that spins up a new shard

// ================================================================ the cast: what each episode animal is, where it lives
// medium: land (walks on dry ground), under (walks on the bottom, under the water), float (swims at the surface)
// speed in planet units a second; float: the waterline ('model' = the episode's own, y = 0 in the hero's cells, or a share of the height)
const SPECIES = {
  'honey-badger': { ep: 1, biome: 'savanna', zone: 'African savanna', home: [[-6, 30, 26], [22, 78, 9]], medium: 'land', speed: 1.3, cls: 'Tank (berserk)', stats: [90, 55, 80, 35, 78, 100], stars: 4, video: 'https://youtu.be/lc4DkfKEfJM',
    line: 'Luck stat: 100. Fear stat: not found.' },
  axolotl: { ep: 2, biome: 'lake', zone: 'Xochimilco canals, Mexico City', home: [[19.3, -99.1, 2.6]], medium: 'under', speed: 0.45, cls: 'Regen Tank', stats: [85, 15, 20, 55, 35, 5], stars: 4,
    line: 'Regrows lost legs. Lives in a lake, technically never finishes the tutorial (stays larval for life).' },
  opossum: { ep: 3, biome: 'woodland', zone: 'Eastern North American woodland', home: [[38, -84, 13]], medium: 'land', speed: 0.9, cls: 'Speedrunner', stats: [55, 20, 30, 40, 40, 20], stars: 3, video: 'https://youtu.be/uUDqYxwFtkc',
    line: 'Plays dead when threatened. The server has marked it AFK.' },
  'mantis-shrimp': { ep: 4, biome: 'reef', zone: 'Indo-Pacific reef', home: [[-3, 122, 26], [-17, 148, 9]], medium: 'under', speed: 0.6, cls: 'Glass Cannon', stats: [40, 35, 85, 45, 55, 35], stars: 4, video: 'https://youtu.be/9bQOrUYeUoY',
    line: 'One of the fastest strikes in the animal kingdom. Please do not tap the glass.' },
  shoebill: { ep: 5, biome: 'swamp', zone: 'East African papyrus swamp', home: [[7.5, 30.8, 5], [-11.1, 29.9, 3.5], [1, 33, 3], [-1.5, 31.6, 2.5]], medium: 'land', speed: 0.45, idle: 2.5, cls: 'AFK Ambusher', stats: [70, 30, 60, 75, 40, 25], stars: 4, video: 'https://youtu.be/MbHXIi_VQDY',
    line: 'Can stand still for a very long time. This is not lag.' },
  'sea-otter': { ep: 6, biome: 'kelp', zone: 'North Pacific kelp coast', home: [[52, -132, 14], [55, -162, 11], [50, 158, 11], [37, -123, 6]], medium: 'float', float: 'model', speed: 0.6, cls: 'Crafter', stats: [50, 40, 25, 30, 75, 30], stars: 4, video: 'https://youtu.be/vTj5pSLZkew',
    line: 'Uses rocks as tools. Wraps up in kelp so it does not drift off the server.' },
  cassowary: { ep: 7, biome: 'rainforest', zone: 'Queensland and New Guinea rainforest', home: [[-17, 145.6, 3.5], [-5.5, 142, 7.5]], medium: 'land', speed: 1.4, cls: 'Gardener / Bruiser', stats: [80, 70, 80, 55, 45, 35], stars: 4, video: 'https://youtu.be/2tWoJUwjotg',
    line: 'Plants the rainforest by spreading fruit seeds. Also has a dagger-like claw. Respect the gardener.' },
  wombat: { ep: 8, biome: 'eucalypt', zone: 'South-eastern Australian eucalypt forest', home: [[-35, 147, 8], [-42, 146.6, 2.5]], medium: 'land', speed: 0.8, cls: 'Tank / Excavator', stats: [85, 45, 40, 55, 40, 45], stars: 4,
    line: 'Produces cube-shaped poop. Not a rendering bug.' },
  platypus: { ep: 9, biome: 'creek', zone: 'Eastern Australian creeks', home: [[-30.5, 151.3, 5.5], [-34.5, 149.5, 4], [-37, 146.5, 3], [-42, 146.6, 2.2]], medium: 'float', float: 0.3, speed: 0.8, cls: 'Unclassifiable', stats: [35, 40, 50, 60, 40, 50], stars: 5,
    line: 'Reported as a hoax in 1799. Still not a bug.' },
};
const STAT_NAMES = ['HP', 'SPD', 'DMG', 'STL', 'INT', 'LCK'];
const ANIMALS = (window.ANIMALS || []).filter((a) => SPECIES[a.id]).sort((a, b) => a.ep - b.ep);
const NS = ANIMALS.length;
const swatch = ANIMALS.map((A) => { const n = new Array(A.colors.length).fill(0); for (let i = 3; i < A.cells.length; i += 4) n[A.cells[i]]++; return A.colors[n.indexOf(Math.max(...n))]; });

// Biomes: the real Earth's (baked from map data into earth.js by tools/bake-earth.py).
// props on land, wet props on the sea floor / lake bottom; tall = how high the tallest prop reaches (camera clearance);
// ground / water: colour choices; animals' habitats are a biome plus home regions (see SPECIES).
const BIOMES = {
  deep: { name: 'Deep ocean', props: [], density: 0, tall: 0, ground: ['#2b3346', '#252c3d', '#30394d'], water: ['#16336a', '#132e61', '#1a3a74'] },
  ocean: { name: 'Open ocean', props: [], density: 0, tall: 0, ground: ['#4a4f5a', '#434852', '#525764'], water: ['#1f4f8f', '#1c4884', '#235698'] },
  shelf: { name: 'Shallow sea', props: [], wet: [['rock', 1], ['weed', 1]], density: 0.08, tall: 0, ground: ['#b9a77c', '#ab9a70', '#c4b386'], water: ['#2c6aa8', '#28629d', '#3172b2'] },
  reef: { name: 'Tropical reef', props: [], wet: [['coral', 3], ['rock', 1]], density: 0.5, tall: 1, ground: ['#e9d9a6', '#dccb93', '#f0dfb0'], water: ['#43b8d0', '#3aaac4', '#4fc3d6'], bright: ['#ff7b8a', '#ffa04a', '#b07ce0', '#ff9fc0'] },
  kelp: { name: 'Kelp coast', props: [], wet: [['kelp', 1], ['rock', 1]], density: 0.45, tall: 1, ground: ['#5b6b5a', '#4f5f4e', '#6b6a5a'], water: ['#2f6f95', '#2a6488', '#357aa1'] },
  ice: { name: 'Ice sheet', props: [], density: 0, tall: 0, ground: ['#eef4fa', '#e3ecf5', '#f7fbff', '#d8e6f2'] },
  tundra: { name: 'Tundra', props: [['rock', 2], ['bush', 1]], density: 0.12, tall: 3, ground: ['#8d8f6c', '#9a9a76', '#7f8462', '#a8a582'] },
  taiga: { name: 'Taiga (boreal forest)', props: [['pine', 5], ['rock', 1]], density: 0.7, tall: 12, ground: ['#4c6b3d', '#557446', '#466336'] },
  woodland: { name: 'Temperate woodland', props: [['oak', 4], ['pine', 1], ['rock', 1]], density: 0.55, tall: 9, ground: ['#6fae4a', '#62a043', '#7bb854'] },
  grassland: { name: 'Grassland', props: [['bush', 2], ['rock', 1], ['oak', 1]], density: 0.14, tall: 8, ground: ['#93b55a', '#88aa52', '#9fc064'] },
  desert: { name: 'Desert', props: [['rock', 2], ['bush', 1]], density: 0.06, tall: 3, ground: ['#e6c98a', '#dcbd7c', '#efd596', '#d4b06e'] },
  savanna: { name: 'Savanna', props: [['acacia', 3], ['mound', 1], ['rock', 1], ['bush', 1]], density: 0.3, tall: 9, ground: ['#d8b660', '#cfa94f', '#c29a45', '#ddbf6c'] },
  rainforest: { name: 'Tropical rainforest', props: [['jungle', 3], ['fern', 2]], density: 0.95, tall: 14, ground: ['#3f7f3a', '#367334', '#4a8a3f', '#2f6a2e'] },
  mountain: { name: 'High mountains', props: [['rock', 3], ['pine', 1]], density: 0.12, tall: 8, ground: ['#8a7f73', '#7b7166', '#968b7e', '#6e655b'] },
  snow: { name: 'Snowy peaks', props: [['rock', 1]], density: 0.04, tall: 3, ground: ['#f4f7fb', '#e6edf5', '#ffffff'] },
  eucalypt: { name: 'Eucalypt forest', props: [['gum', 1]], density: 0.5, tall: 12, ground: ['#a9a86a', '#9c9b60', '#b3b27a'] },
  swamp: { name: 'Papyrus swamp', props: [['papyrus', 3], ['bush', 1]], wet: [['papyrus', 1]], density: 0.85, tall: 7, ground: ['#6f9a3c', '#7fa846', '#5f8a34'], water: ['#6f9a7a', '#679072', '#77a482'] },
  lake: { name: 'Xochimilco canals', props: [['reed', 1]], wet: [['weed', 1]], density: 0.35, tall: 5, ground: ['#6d9b48', '#78a650', '#83b058'], water: ['#5fa38e', '#57977f', '#66ab95'] },
  creek: { name: 'Eastern Australian creek', props: [['gum', 2], ['reed', 1]], wet: [['weed', 1]], density: 0.4, tall: 12, ground: ['#7aa851', '#6f9c49', '#86b35a'], water: ['#4b97b2', '#448aa3', '#529fba'] },
};
const EARTH = window.EARTH, BIOME_IDS = EARTH.biomes;     // biome ids in the map's order
const b64 = (t) => { const bin = atob(t), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
const MAP_B = b64(EARTH.bio), MAP_L = new Int8Array(b64(EARTH.lvl).buffer);
const SHARD_NAMES = ['Pangaea', 'Gondwana', 'Laurasia', 'Rodinia', 'Pannotia', 'Columbia', 'Kenorland', 'Vaalbara', 'Ur', 'Nuna'];
const shardName = (s) => SHARD_NAMES[s % SHARD_NAMES.length] + (s >= SHARD_NAMES.length ? '-' + (Math.floor(s / SHARD_NAMES.length) + 1) : '');

// ================================================================ helpers (the kit's hash, a seeded rng, value noise)
const hash = (x, y = 0, z = 0) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123; return h - Math.floor(h); };
const rngOf = (seed) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
  const h = (a, b, c) => hash(X + a, Y + b, Z + c), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => (vnoise(x, y, z) * 0.57 + vnoise(x * 2.03, y * 2.03, z * 2.03) * 0.29 + vnoise(x * 4.1, y * 4.1, z * 4.1) * 0.14);
const pick = (arr, h) => arr[Math.min(arr.length - 1, Math.floor(h * arr.length))];
const C = (hex) => new THREE.Color(hex);
const easeOutBounce = (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; };
const pad4 = (n) => String(n).padStart(4, '0');

// ================================================================ who spawns as what
// Subscriber g (1-based) spawns in block b = floor((g-1)/9): every block has each animal once, so the roster stays even.
// Block 0 is episode order (Player #1 is the honey badger); later blocks are shuffled the same way every time.
const permCache = new Map();
function blockPerm(b) {
  if (permCache.has(b)) return permCache.get(b);
  const p = ANIMALS.map((_, i) => i);
  if (b > 0) { const r = rngOf(b * 977 + 13); for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } }
  permCache.set(b, p); return p;
}
const speciesOf = (g) => blockPerm(Math.floor((g - 1) / NS))[(g - 1) % NS];
function totalsUpTo(n) {
  const t = new Array(NS).fill(Math.floor(n / NS)), last = blockPerm(Math.floor(n / NS));
  for (let j = 0; j < n % NS; j++) t[last[j]]++;
  return t;
}
const radiusFor = () => EARTH_R;   // the planet is the real Earth now: one fixed size

// ================================================================ meshing: cubes -> one geometry with only the faces you can see
const FACES = [
  [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]],
];
const UVS = [0, 0, 0, 1, 1, 1, 1, 0];
class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.a = []; this.i = []; }
  // aCell: the corner in cube-lattice units (cube x spans x .. x+1); the shader draws the cube lines and per-cube shade from it
  face(f, x, y, z, s, col, anim) {
    const [nrm, vs] = FACES[f], b = this.p.length / 3;
    for (let k = 0; k < 4; k++) { const v = vs[k]; this.p.push((x + v[0] - 0.5) * s, (y + v[1] - 0.5) * s, (z + v[2] - 0.5) * s); this.n.push(...nrm); this.c.push(col.r, col.g, col.b); this.uv.push(Math.round(x) + v[0], Math.round(y) + v[1], Math.round(z) + v[2]); this.a.push(anim); }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  // a merged face: w x h cube faces in one quad (greedy meshing). c0: lattice corner, du/dv: lattice spans; off: the lattice's offset in cubes
  quad(f, c0, du, dv, s, off, col, anim) {
    const nrm = FACES[f][0], b = this.p.length / 3, cs = [c0, [c0[0] + du[0], c0[1] + du[1], c0[2] + du[2]], [c0[0] + du[0] + dv[0], c0[1] + du[1] + dv[1], c0[2] + du[2] + dv[2]], [c0[0] + dv[0], c0[1] + dv[1], c0[2] + dv[2]]];
    const cr = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]], flip = cr[0] * nrm[0] + cr[1] * nrm[1] + cr[2] * nrm[2] < 0;
    for (const q of cs) { this.p.push((q[0] - 0.5 + off[0]) * s, (q[1] - 0.5 + off[1]) * s, (q[2] - 0.5 + off[2]) * s); this.n.push(...nrm); this.c.push(col.r, col.g, col.b); this.uv.push(q[0], q[1], q[2]); this.a.push(anim); }
    if (flip) this.i.push(b, b + 2, b + 1, b, b + 3, b + 2); else this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aCell', new THREE.Float32BufferAttribute(this.uv, 3));
    g.setAttribute('aAnim', new THREE.Float32BufferAttribute(this.a, 1));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}
// the kit's cube shading: every cube a touch lighter or darker, a hair warmer or cooler
function shade(hex, x, y, z, amt = 0.085) {
  const c = C(hex), h = hash(x, y * 1.7, z + 0.3), h2 = hash(z * 3.1, x, y + 9.2);
  c.multiplyScalar(1 + (h - 0.5) * 2 * amt); c.r *= 1 + (h2 - 0.5) * 0.05; c.b *= 1 - (h2 - 0.5) * 0.05;
  return c;
}
// greedy meshing: faces of the same kind side by side become one quad.
// faces[f]: flat list of visible faces t, u, v, kind (t along the face's axis, u and v across it; kind > 0).
// emit(f, c0, du, dv, kind) gets the merged quad's lattice corner and spans.
const AX = [0, 0, 1, 1, 2, 2];
function greedyFaces(faces, emit) {
  for (let f = 0; f < 6; f++) {
    const L = faces[f], n = L.length / 4; if (!n) continue;
    const a = AX[f], sg = f & 1 ? -1 : 1, u = (a + 1) % 3, v = (a + 2) % 3;
    const order = new Uint32Array(n); for (let i = 0; i < n; i++) order[i] = i; order.sort((p, q) => L[p * 4] - L[q * 4]);
    let mask = new Int32Array(1024);
    for (let s0 = 0; s0 < n;) {
      const t = L[order[s0] * 4]; let s1 = s0, u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      while (s1 < n && L[order[s1] * 4] === t) { const o = order[s1] * 4; u0 = Math.min(u0, L[o + 1]); u1 = Math.max(u1, L[o + 1]); v0 = Math.min(v0, L[o + 2]); v1 = Math.max(v1, L[o + 2]); s1++; }
      const nu = u1 - u0 + 1, nv = v1 - v0 + 1; if (mask.length < nu * nv) mask = new Int32Array(nu * nv * 2); mask.fill(0, 0, nu * nv);
      for (let q = s0; q < s1; q++) { const o = order[q] * 4; mask[(L[o + 2] - v0) * nu + L[o + 1] - u0] = L[o + 3]; }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu;) {
        const k = mask[j * nu + i]; if (!k) { i++; continue; }
        let w = 1; while (i + w < nu && mask[j * nu + i + w] === k) w++;
        let h = 1; grow: while (j + h < nv) { for (let q = 0; q < w; q++) if (mask[(j + h) * nu + i + q] !== k) break grow; h++; }
        for (let r = 0; r < h; r++) mask.fill(0, (j + r) * nu + i, (j + r) * nu + i + w);
        const c0 = [0, 0, 0], du = [0, 0, 0], dv = [0, 0, 0];
        c0[a] = t + (sg > 0 ? 1 : 0); c0[u] = u0 + i; c0[v] = v0 + j; du[u] = w; dv[v] = h;
        emit(f, c0, du, dv, k); i += w;
      }
      s0 = s1;
    }
  }
}
const pushFace = (faces, f, x, y, z, k) => { const a = AX[f], p = [x, y, z]; faces[f].push(p[a], p[(a + 1) % 3], p[(a + 2) % 3], k); };
// cells: [{ x, y, z, c (hex), anim }] (x, y, z may be fractional: rotated parts). Culling uses the rounded grid.
// Cells sharing a lattice (same fractional offset) are greedy-meshed together; the cube look comes from the shader.
function cellsToGeo(cells, s) {
  if (cells.some((v) => v.slab || v.col)) return cellsToGeoCubes(cells, s);
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const v of cells) { const r = [Math.round(v.x), Math.round(v.y), Math.round(v.z)]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], r[i]); hi[i] = Math.max(hi[i], r[i]); } }
  const X = hi[0] - lo[0] + 3, Y = hi[1] - lo[1] + 3, Z = hi[2] - lo[2] + 3, occ = new Uint8Array(X * Y * Z);
  const at = (x, y, z) => ((x - lo[0] + 1) * Y + (y - lo[1] + 1)) * Z + (z - lo[2] + 1);
  for (const v of cells) occ[at(Math.round(v.x), Math.round(v.y), Math.round(v.z))] = 1;
  const groups = new Map(), kinds = [], kindIx = new Map();
  for (const v of cells) {
    const ox = Math.round((v.x - Math.round(v.x)) * 100), oy = Math.round((v.y - Math.round(v.y)) * 100), oz = Math.round((v.z - Math.round(v.z)) * 100), gk = ox * 40000 + oy * 200 + oz;
    let G = groups.get(gk); if (!G) { G = { off: [ox / 100, oy / 100, oz / 100], faces: [[], [], [], [], [], []] }; groups.set(gk, G); }
    const kk = v.c + '|' + (v.anim || 0); let k = kindIx.get(kk); if (!k) { k = kinds.length + 1; kindIx.set(kk, k); kinds.push({ col: C(v.c), anim: v.anim || 0 }); }
    const x = Math.round(v.x), y = Math.round(v.y), z = Math.round(v.z);
    for (let f = 0; f < 6; f++) { const d = FACES[f][0]; if (!occ[at(Math.round(v.x + d[0]), Math.round(v.y + d[1]), Math.round(v.z + d[2]))]) pushFace(G.faces, f, x, y, z, k); }
  }
  const B = new GeoBuilder();
  for (const G of groups.values()) greedyFaces(G.faces, (f, c0, du, dv, k) => B.quad(f, c0, du, dv, s, G.off, kinds[k - 1].col, kinds[k - 1].anim));
  return B.build();
}
const shadeFlat = (hex) => C(hex);
// half detail for far away: every 2x2x2 block of cubes becomes one cube (draw it at twice the cube size), colour by majority
function halfCells(cells) {
  const m = new Map();
  for (const v of cells) { const X = Math.floor(v.x / 2), Y = Math.floor(v.y / 2), Z = Math.floor(v.z / 2), k = X + ',' + Y + ',' + Z; let b = m.get(k); if (!b) { b = { x: X + 0.5, y: Y + 0.5, z: Z + 0.5, n: new Map(), anim: 0 }; m.set(k, b); } b.n.set(v.c, (b.n.get(v.c) || 0) + 1); b.anim = Math.max(b.anim, v.anim || 0); }
  const out = []; for (const b of m.values()) { let best = null, bn = -1; for (const [c, n] of b.n) if (n > bn) { bn = n; best = c; } out.push({ x: b.x, y: b.y, z: b.z, c: best, anim: b.anim }); }
  return out;
}
function cellsToGeoCubes(cells, s) {
  const key = (x, y, z) => Math.round(x) + ',' + Math.round(y) + ',' + Math.round(z), has = new Set(cells.map((v) => key(v.x, v.y, v.z)));
  const B = new GeoBuilder();
  for (const v of cells) {
    const col = v.col || C(v.c);
    for (let f = 0; f < 6; f++) { const d = FACES[f][0]; if (v.slab && (f === 3 || (d[1] === 0 && has.has(key(v.x - d[0], v.y, v.z - d[2]))))) continue; if (!has.has(key(v.x + d[0], v.y + d[1], v.z + d[2]))) B.face(f, v.x, v.y, v.z, s, col, v.anim || 0); }
  }
  return B.build();
}

// ================================================================ materials: voxel look (edge darkening as the kit's bevel), idle bob
const U = { time: { value: 0 } };
function voxelMat(extra = {}, edge = 0.78, shadeAmt = 0.085) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.82, metalness: 0 }, extra));
  m.customProgramCacheKey = () => 'vox' + edge + '/' + shadeAmt;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCell; attribute float aAnim; varying vec3 vCell; varying vec3 vCellN; uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vCell = aCell; vCellN = normal;
        #ifdef USE_INSTANCING
          float ph = dot(instanceMatrix[3].xyz, vec3(0.13, 0.21, 0.17));
          float b = sin(uTime * 2.1 + ph);
          transformed.y += aAnim * (0.16 * max(0.0, b) * max(0.0, b) + 0.02 * transformed.y * sin(uTime * 1.3 + ph * 2.0));
        #endif`);
    // the kit's cube look, per cube: a touch lighter or darker, a hair warmer or cooler, darker at the cube's edges
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCell; varying vec3 vCellN; float vhash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(vCellN), fc = fract(vCell), e3 = min(fc, 1.0 - fc) + an * 9.0; float ee = min(e3.x, min(e3.y, e3.z));
        vec3 cid = floor(vCell - vCellN * 0.5 + 0.001);
        float h1 = vhash(cid), h2 = vhash(cid + 17.31);
        diffuseColor.rgb *= 1.0 + (h1 - 0.5) * ${(2 * shadeAmt).toFixed(3)}; diffuseColor.r *= 1.0 + (h2 - 0.5) * 0.05; diffuseColor.b *= 1.0 - (h2 - 0.5) * 0.05;
        diffuseColor.rgb *= mix(${edge.toFixed(2)}, 1.0, smoothstep(0.0, 0.1, ee));`);
  };
  return m;
}


// ================================================================ the animals: rest pose + four walk frames from the episode rig, no plate
function speciesGeometry(A) {
  const S = SPECIES[A.id];
  const cx = Math.round((A.min[0] + A.max[0]) / 2), cz = Math.round((A.min[2] + A.max[2]) / 2), height = A.max[1] - A.min[1] + 1;
  // y = 0 is the feet (land, under) or the waterline (float)
  const y0 = S.medium !== 'float' ? A.min[1] : S.float === 'model' ? 0 : A.min[1] + height * S.float;
  const toCells = (arr) => { const cells = []; for (let i = 0; i < arr.length; i += 4) cells.push({ x: arr[i] - cx, y: arr[i + 1] - y0, z: arr[i + 2] - cz, c: A.colors[arr[i + 3]], anim: 1 }); return cells; };
  const src = [A.cells]; if (S.medium !== 'float') (A.walks || []).forEach((w) => src.push(w));
  const frames = [], lo = [];
  for (const arr of src) { const cells = toCells(arr); frames.push(cellsToGeo(cells, CUBE)); lo.push(cellsToGeo(halfCells(cells), CUBE * 2)); }
  const top = (A.max[1] - y0 + 1) * CUBE;
  return { frames, lo, height: top, full: height * CUBE, len: (A.max[0] - A.min[0] + 1) * CUBE, radius: Math.hypot(A.max[0] - A.min[0], A.max[2] - A.min[2]) * CUBE / 2 };
}

// ================================================================ props (scenery), drawn with the same cube as the animals
function propCells(kind, seed) {
  const r = rngOf(seed), cells = [], put = (x, y, z, c) => cells.push({ x, y, z, c });
  const ell = (cx, cy, cz, rx, ry, rz, cols, keep = 1) => { for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1 && hash(x, y, z + seed) < keep) put(x, y, z, pick(cols, hash(x + 3, y, z))); };
  const trunk = (h, w, cols, lean = 0) => { for (let y = -3; y < h; y++) for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) put(a + Math.round(lean * y), y, b, pick(cols, hash(a, y, b))); };
  if (kind === 'acacia') { const h = 12 + Math.floor(r() * 5); trunk(h, 2, ['#7a5a3a', '#6b4e33'], 0.12); ell(1 + h * 0.12, h + 1, 1, 9 + r() * 3, 2.2, 8, ['#7d8f3a', '#6e8033', '#8a9a44']); }
  if (kind === 'mound') { const h = 8 + Math.floor(r() * 5); for (let y = -2; y < h; y++) { const w = Math.max(0.6, 3.2 * (1 - y / h)); for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (x * x + z * z <= w * w) put(x, y, z, pick(['#b4794a', '#a66d42', '#bf8656'], hash(x, y, z))); } }
  if (kind === 'rock') ell(0, 0.5, 0, 3 + r() * 2, 2 + r(), 2.5 + r() * 2, ['#a9a297', '#8f887f', '#9b958b']);
  if (kind === 'oak') { const h = 8 + Math.floor(r() * 4); trunk(h, 2, ['#6e5038', '#5f4430']); ell(1, h + 4, 1, 6 + r() * 2, 5 + r(), 6 + r() * 2, ['#5c9e3e', '#4f8f37', '#6aab48']); }
  if (kind === 'jungle') { const h = 18 + Math.floor(r() * 8); trunk(h, 3, ['#6a5440', '#5a4636']); for (let a = 0; a < 4; a++) put(a % 2 ? 3 : -1, 0, a < 2 ? 1 : -1, '#5a4636'); ell(1, h + 3, 1, 9 + r() * 3, 4.5, 9 + r() * 3, ['#2f6f30', '#3a7d36', '#276428']); ell(-3, h - 3, 3, 4, 3, 4, ['#3a7d36', '#2f6f30']); }
  if (kind === 'fern') { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + r(); for (let i = 0; i < 6; i++) put(Math.round(Math.cos(a) * i), Math.round(i * 0.9 - i * i * 0.12), Math.round(Math.sin(a) * i), i > 4 ? '#6aab48' : '#4f8f37'); } }
  if (kind === 'gum') { const h = 15 + Math.floor(r() * 6); trunk(h, 2, ['#ddd6c6', '#c9bfae', '#e8e2d4'], 0.05); for (let k = 0; k < 4; k++) ell(1 + (r() - 0.5) * 8, h - 1 + r() * 5, 1 + (r() - 0.5) * 8, 3.5 + r() * 1.5, 2.5, 3.5 + r() * 1.5, ['#7f9a76', '#6f8b68', '#8aa582']); }
  if (kind === 'papyrus') { for (let k = 0; k < 7; k++) { const x = Math.round((r() - 0.5) * 6), z = Math.round((r() - 0.5) * 6), h = 9 + Math.floor(r() * 6); for (let y = -2; y < h; y++) put(x, y, z, '#5f8f2f'); for (let d = 0; d < 8; d++) { const a = d / 8 * Math.PI * 2; for (let i = 1; i < 3; i++) put(x + Math.round(Math.cos(a) * i), h + (i === 2 ? 0 : 1), z + Math.round(Math.sin(a) * i), '#9cc45a'); } } }
  if (kind === 'reed') { for (let k = 0; k < 6; k++) { const x = Math.round((r() - 0.5) * 5), z = Math.round((r() - 0.5) * 5), h = 6 + Math.floor(r() * 5); for (let y = -2; y < h; y++) put(x, y, z, '#7a9a3a'); if (r() > 0.4) { put(x, h, z, '#6b4a2a'); put(x, h + 1, z, '#6b4a2a'); } } }
  if (kind === 'kelp') { for (let k = 0; k < 4; k++) { const x = Math.round((r() - 0.5) * 6), z = Math.round((r() - 0.5) * 6), h = 18 + Math.floor(r() * 10); for (let y = -1; y < h; y++) { const sx = x + Math.round(Math.sin(y * 0.35 + k) * 1.2); put(sx, y, z, y % 3 ? '#6b6a2c' : '#5a5a24'); if (y % 4 === 2) put(sx + 1, y, z, '#8a8436'); } } }
  if (kind === 'coral') { const cols = [['#ff7b8a', '#e86574'], ['#ffa04a', '#e8893a'], ['#b07ce0', '#9a66cc'], ['#ff9fc0', '#ee86ab'], ['#f2e3b8', '#ddcc9c']][Math.floor(r() * 5)]; for (let k = 0; k < 6; k++) { let x = Math.round((r() - 0.5) * 5), z = Math.round((r() - 0.5) * 5); const h = 3 + Math.floor(r() * 6); for (let y = -1; y < h; y++) { put(x, y, z, pick(cols, hash(x, y, z))); if (y > 1 && r() > 0.6) x += r() > 0.5 ? 1 : -1; } } ell(0, 0, 0, 3, 1.5, 3, cols); }
  if (kind === 'weed') { for (let k = 0; k < 5; k++) { const x = Math.round((r() - 0.5) * 5), z = Math.round((r() - 0.5) * 5), h = 5 + Math.floor(r() * 8); for (let y = -1; y < h; y++) put(x + Math.round(Math.sin(y * 0.5 + k) * 0.8), y, z, y % 2 ? '#5f8f3a' : '#4f7f31'); } }
  if (kind === 'pine') { const h = 14 + Math.floor(r() * 6); trunk(h, 2, ['#5e4632', '#4f3a29']); for (let y = 4; y < h + 4; y++) { const w = Math.max(0.6, (h + 4 - y) / (h) * 5.2) * (y % 3 === 0 ? 0.8 : 1); for (let x = -6; x <= 7; x++) for (let z = -6; z <= 7; z++) if ((x - 0.5) ** 2 + (z - 0.5) ** 2 <= w * w) put(x, y, z, pick(['#2f5a3a', '#284f33', '#376641'], hash(x, y, z))); } }
  if (kind === 'bush') { for (let k = 0; k < 3; k++) ell((r() - 0.5) * 4, 1.2 + r(), (r() - 0.5) * 4, 2.2 + r(), 1.6, 2.2 + r(), ['#8c8a4a', '#7d7b40', '#99975a']); }
  return cells;
}


// ================================================================ the planet surface for one shard
// The planet is the real Earth: biome and height per direction come from the baked map (earth.js).
// lvl: cells above R (sea floor: below). Water sits on top of a water biome up to its water line wl (sea: 0; lakes and creeks: their own height).
const EARTH_R = 128;
const toDir = (lat, lon) => { const la = lat * Math.PI / 180, lo = lon * Math.PI / 180; return new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)); };
function makeWorld(shard, R) {
  const W = EARTH.w, H = EARTH.h;
  const cellAt = (x, y, z) => { const lat = Math.asin(Math.max(-1, Math.min(1, y))), lon = Math.atan2(-z, x); const i = Math.min(W - 1, Math.floor((lon + Math.PI) / (2 * Math.PI) * W)), j = Math.min(H - 1, Math.floor((Math.PI / 2 - lat) / Math.PI * H)); return j * W + i; };
  const biomeAt = (x, y, z) => MAP_B[cellAt(x, y, z)];
  // surface at a direction: { b, lvl, col (ground colour), water, wcol (water colour), wl (water line) }
  const surf = (x, y, z) => {
    const k = cellAt(x, y, z), b = MAP_B[k], id = BIOME_IDS[b], B = BIOMES[id], px = x * 90, py = y * 90, pz = z * 90, n = fbm(px * 0.06, py * 0.06, pz * 0.06), h = hash(Math.round(x * R), Math.round(y * R), Math.round(z * R));
    let lvl = MAP_L[k], col = pick(B.ground, h), water = false, wcol = null, wl = 0;
    switch (id) {
      case 'deep': case 'ocean': case 'shelf': case 'kelp': water = true; break;
      case 'reef': water = true; if (n > 0.6) col = pick(B.bright, h); break;
      case 'ice': lvl = Math.max(lvl, 0) + (n > 0.62 ? 1 : 0); break;
      case 'lake': { const gx = ((Math.floor(px + pz * 0.3) % 11) + 11) % 11, gz = ((Math.floor(pz - px * 0.3) % 11) + 11) % 11; if (!(gx < 6 && gz < 7 && n > 0.25)) { water = true; wl = Math.max(lvl, 1); lvl = wl - 4; col = pick(['#6a5a3c', '#5f5035', '#74633f'], h); } else if (gx === 2) col = '#8a6a48'; break; }
      case 'swamp': if (fbm(x * R * 0.22 + 3, y * R * 0.22, z * R * 0.22) < 0.44) { water = true; wl = Math.max(lvl, 1); lvl = wl - 2; col = pick(['#4a3f2c', '#544733'], h); } break;
      case 'creek': { const rv = Math.abs(fbm(x * R * 0.06 + 7, y * R * 0.06, z * R * 0.06) - 0.5); if (rv < 0.045) { water = true; wl = Math.max(lvl, 1); lvl = wl - 3; col = pick(['#8a7a5a', '#7a6c50'], h); } else if (rv < 0.065) col = '#c2a878'; break; }
      case 'desert': case 'savanna': case 'grassland': case 'tundra': if (lvl < 4 && n > 0.66) lvl += 1; if (id === 'savanna' && n < 0.33) col = '#b98a4c'; break;
      case 'woodland': case 'taiga': case 'eucalypt': case 'rainforest': if (lvl < 4 && n > 0.64) lvl += 1; break;
    }
    if (water) wcol = pick(B.water, h);
    return { b, lvl, col, water, wcol, wl };
  };
  return { R, shard, biomeAt, surf };
}

// The ground and the water surface as cubes, in six chunks (one per side of the cube round the planet) so the far side can be skipped.
// 24 chunks: each side of the cube round the planet split in four
const CHUNK_N = [];
for (let a = 0; a < 3; a++) for (const sg of [1, -1]) for (const s1 of [1, -1]) for (const s2 of [1, -1]) { const v = [0, 0, 0], o = [0, 1, 2].filter((k) => k !== a); v[a] = sg; v[o[0]] = s1 * 0.5; v[o[1]] = s2 * 0.5; CHUNK_N.push(new THREE.Vector3(...v).normalize()); }
const chunkOf = (x, y, z) => {
  const p = [x, y, z], ab = p.map(Math.abs), a = ab[0] >= ab[1] && ab[0] >= ab[2] ? 0 : ab[1] >= ab[2] ? 1 : 2, o = [0, 1, 2].filter((k) => k !== a);
  return a * 8 + (p[a] >= 0 ? 0 : 4) + (p[o[0]] >= 0 ? 0 : 2) + (p[o[1]] >= 0 ? 0 : 1);
};
const terrainCache = new Map();
function buildTerrain(W) {
  const R = W.R, Rmax = R + 15, Rmin = R - 14.5, M = Math.ceil(Rmax) + 2, N = 2 * M + 1;
  const grid = new Uint8Array(N * N * N);   // grid: colour + 1; water cells: colour + 1 + 128
  const pal = [], palIx = new Map(); const ix = (hex) => { if (!palIx.has(hex)) { palIx.set(hex, pal.length); pal.push(hex); } return palIx.get(hex); };
  const id = (x, y, z) => ((x + M) * N + (y + M)) * N + (z + M);
  const cache = new Map(); const WTR = 128;
  for (let x = -M; x <= M; x++) for (let y = -M; y <= M; y++) {
    const rr = x * x + y * y; if (rr > Rmax * Rmax) continue;
    const zo = Math.floor(Math.sqrt(Rmax * Rmax - rr)) + 1, zi = rr < Rmin * Rmin ? Math.max(0, Math.ceil(Math.sqrt(Rmin * Rmin - rr)) - 1) : 0;
    for (let zz = zi; zz <= zo; zz++) for (let sg = zz === 0 ? 1 : 0; sg < 2; sg++) {
      const z = sg ? zz : -zz, d = Math.sqrt(rr + z * z); if (d < 1) continue;
      const vx = x / d, vy = y / d, vz = z / d, ck = (Math.round(vx * R) + 512) * 1048576 + (Math.round(vy * R) + 512) * 1024 + (Math.round(vz * R) + 512);
      let s = cache.get(ck); if (!s) { s = W.surf(vx, vy, vz); cache.set(ck, s); }
      const top = R + s.lvl;
      if (d <= top + 0.5 && d > Rmin) {      // solid down to the inner shell, so steep shores and cliffs have walls
        const depth = top + 0.5 - d;
        grid[id(x, y, z)] = ix(depth < 1 ? s.col : s.water ? '#c9b47f' : depth < 2 ? SOIL[0] : SOIL[1]) + 1;
      } else if (s.water && s.wl > 0 && d > top + 0.5 && d <= R + s.wl - 0.5) grid[id(x, y, z)] = ix(s.wcol) + 1 + WTR;
    }
  }
  if (pal.length >= WTR - 1) console.warn('[planet] too many terrain colours', pal.length);
  const cols = pal.map((h) => C(h));
  const ground = CHUNK_N.map(() => new GeoBuilder()), water = CHUNK_N.map(() => new GeoBuilder()), tmp = new THREE.Color();
  // ground: visible faces are collected, then greedy-meshed per chunk and colour (the per-cube shade is drawn by the shader)
  const gf = [[], [], [], [], [], []];
  for (let x = -M + 1; x < M; x++) for (let y = -M + 1; y < M; y++) for (let z = -M + 1; z < M; z++) {
    const g = grid[id(x, y, z)]; if (!g || g > WTR) continue;
    let ch = -1;
    for (let f = 0; f < 6; f++) {
      const n = FACES[f][0], ng = grid[id(x + n[0], y + n[1], z + n[2])]; if (ng && ng < WTR) continue;
      if (Math.hypot(x + n[0], y + n[1], z + n[2]) < Rmin + 1) continue;     // faces into the hollow core: never seen
      if (ch < 0) ch = chunkOf(x, y, z);
      pushFace(gf, f, x, y, z, ch * 1024 + g);
    }
  }
  greedyFaces(gf, (f, c0, du, dv, k) => ground[k >> 10].quad(f, c0, du, dv, 1, [0, 0, 0], cols[(k & 1023) - 1], 0));
  for (let x = -M + 1; x < M; x++) for (let y = -M + 1; y < M; y++) for (let z = -M + 1; z < M; z++) {
    const k = id(x, y, z), g = grid[k]; if (g <= WTR) continue;
    const wet = g > WTR, ch = chunkOf(x, y, z);
    const h = hash(x, y * 1.7, z + 0.3), h2 = hash(z * 3.1, x, y + 9.2);
    tmp.copy(cols[(wet ? g - WTR : g) - 1]).multiplyScalar(1 + (h - 0.5) * (wet ? 0.08 : 0.17)); tmp.r *= 1 + (h2 - 0.5) * 0.05; tmp.b *= 1 - (h2 - 0.5) * 0.05;
    for (let f = 0; f < 6; f++) {
      const n = FACES[f][0], ng = grid[id(x + n[0], y + n[1], z + n[2])];
      if (wet) { if (ng) continue; const nd = Math.hypot(x + n[0], y + n[1], z + n[2]); if (nd < Math.hypot(x, y, z) - 0.3) continue; water[ch].face(f, x, y, z, 1, tmp, 0); continue; }
    }
  }
  return { ground: ground.map((b) => b.build()), water: water.map((b) => b.build()) };
}

// waves: the same sum in the water shader and here (floaters ride it)
const WAVES = [[0.16, 0.31, 0.17, 0.23, 1.3], [0.11, -0.21, 0.29, 0.37, 1.9], [0.05, 0.9, -0.7, 0.5, 3.1]];
const waveAt = (x, y, z, t) => WAVES.reduce((s, w) => s + w[0] * Math.sin(x * w[1] + y * w[2] + z * w[3] + t * w[4]), 0);
function waterMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.45, roughness: 0.08, metalness: 0.1, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time;
    const sum = WAVES.map((w) => `vec4(${w.map((v) => v.toFixed(3)).join(', ')})`), wv = WAVES.map((w, i) => `float a${i} = dot(position, vec3(${w[1]}, ${w[2]}, ${w[3]})) + uTime * ${w[4].toFixed(2)};`).join(' ');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying float vWave;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 rad = normalize(position); ${wv}
        vec3 grad = ${WAVES.map((w, i) => `${w[0]} * cos(a${i}) * vec3(${w[1]}, ${w[2]}, ${w[3]})`).join(' + ')};
        grad -= rad * dot(grad, rad);
        if (dot(objectNormal, rad) > 0.7) objectNormal = normalize(objectNormal - grad * 1.6);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wv = ${WAVES.map((w, i) => `${w[0]} * sin(a${i})`).join(' + ')};
        transformed += rad * wv; vWave = wv;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWave;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.97, 1.0), smoothstep(0.2, 0.3, vWave) * 0.25);');
    void sum;
  };
  return m;
}

// ================================================================ scene
const app = document.getElementById('app');
// high-performance: on laptops with two GPUs this asks the browser for the strong one (the RTX, not the built-in Intel)
// phones and tablets: fewer pixels, a smaller shadow map and earlier half detail (they are small screens held close)
const MOBILE = window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('still') });
renderer.setPixelRatio(Math.min(MOBILE ? 1.25 : 1.5, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
app.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 1, 6000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false; controls.autoRotate = true; controls.autoRotateSpeed = 0.35; controls.rotateSpeed = 0.6;

// sky: deep blue gradient, square stars
{
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float t = vP.y * 0.5 + 0.5; vec3 a = vec3(0.05, 0.07, 0.16), b = vec3(0.13, 0.17, 0.34); gl_FragColor = vec4(mix(a, b, t), 1.0); }' }));
  scene.add(sky);
  const r = rngOf(5), sp = [], sc = [];
  for (let i = 0; i < 1800; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(3000); sp.push(v.x, v.y, v.z); const w = 0.6 + r() * 0.4; sc.push(w, w, w * (0.9 + r() * 0.2)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, depthWrite: false })));
}
scene.add(new THREE.HemisphereLight('#cfe6ff', '#4a3a2a', 0.85));
const sun = new THREE.DirectionalLight('#fff1dc', 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#8ab8ff', 0.6); scene.add(rim);

const world = new THREE.Group(); scene.add(world);      // the current shard: terrain, plots, props, clouds
const atmo = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); gl_FragColor = vec4(vec3(0.45, 0.75, 1.0) * f * 0.55, f); }' }));
scene.add(atmo);


// ================================================================ state
const state = { total: 0, shard: 0, follow: true, built: null, selected: null, sim: null };
const SOIL = ['#8a6a48', '#74583b', '#5f4630'];
const speciesGeo = ANIMALS.map(speciesGeometry);
const animalMat = voxelMat(), propMat = voxelMat(), terrainMat = voxelMat({ roughness: 0.9 }, 0.9), wMat = waterMat(), oceanMat = waterMat(); oceanMat.opacity = 1; oceanMat.roughness = 0.3;
// one instanced mesh per animal per frame (rest + walk frames); filled every frame with the animals that can be seen
const instOf = (geo) => { const m = new THREE.InstancedMesh(geo, animalMat, CAP); m.castShadow = true; m.receiveShadow = true; m.count = 0; m.frustumCulled = false; world.add(m); return m; };
const meshes = speciesGeo.map((G) => G.frames.map(instOf)), meshesLo = speciesGeo.map((G) => G.lo.map(instOf));     // full detail and half detail (far away)
const PROP_KINDS = ['acacia', 'mound', 'rock', 'oak', 'jungle', 'fern', 'gum', 'papyrus', 'reed', 'kelp', 'coral', 'weed', 'pine', 'bush'];
// scenery is drawn bigger (1.6x as many cubes per side), never with bigger cubes
function enlarge(cells, k) {
  const has = new Map(cells.map((v) => [v.x + ',' + v.y + ',' + v.z, v])), out = [];
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; cells.forEach((v) => [v.x, v.y, v.z].forEach((a, i) => { mn[i] = Math.min(mn[i], a); mx[i] = Math.max(mx[i], a); }));
  for (let x = Math.floor(mn[0] * k); x < (mx[0] + 1) * k; x++) for (let y = Math.floor(mn[1] * k); y < (mx[1] + 1) * k; y++) for (let z = Math.floor(mn[2] * k); z < (mx[2] + 1) * k; z++) { const v = has.get(Math.floor(x / k) + ',' + Math.floor(y / k) + ',' + Math.floor(z / k)); if (v) out.push({ x, y, z, c: v.c }); }
  return out;
}
const propVariants = Object.fromEntries(PROP_KINDS.map((k) => [k, [0, 1, 2].map((s) => cellsToGeo(enlarge(propCells(k, s * 31 + k.length), 1.6), PROP_CUBE))]));
const propVariantsLo = Object.fromEntries(PROP_KINDS.map((k) => [k, [0, 1, 2].map((s) => cellsToGeo(halfCells(enlarge(propCells(k, s * 31 + k.length), 1.6)), PROP_CUBE * 2))]));
let chunkMeshes = [], cloudMesh = null, oceanMesh = null; const oceanCache = new Map();   // chunkMeshes: { mesh, n } (n = chunk normal, planet space) for culling
const cloudGeo = cellsToGeo((() => { const cs = [], r = rngOf(3); for (let k = 0; k < 4; k++) { const cx = (r() - 0.5) * 22, cz = (r() - 0.5) * 8, rx = 6 + r() * 5, ry = 3 + r() * 2; for (let x = -12; x <= 12; x++) for (let y = 0; y <= 5; y++) for (let z = -6; z <= 6; z++) if (((x - cx) / rx) ** 2 + ((y - 1) / ry) ** 2 + ((z - cz) / 5) ** 2 <= 1) cs.push({ x, y, z, c: y < 2 ? '#e4edf5' : '#ffffff' }); } return cs; })(), 0.5);
const cloudMat = voxelMat({ transparent: true, opacity: 0.92 });

function frameAt(dir, yaw, r) {     // matrix: model y along dir, at radius r, turned by yaw about dir
  const up = dir.clone().normalize(), ref = Math.abs(up.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const x0 = new THREE.Vector3().crossVectors(ref, up).normalize(), z0 = new THREE.Vector3().crossVectors(x0, up);
  const X = x0.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(z0, Math.sin(yaw)), Z = new THREE.Vector3().crossVectors(X, up);
  return new THREE.Matrix4().makeBasis(X, up, Z).setPosition(up.clone().multiplyScalar(r));
}
// the shard's roster: players shardStart+1 .. shardStart+n
function shardPlayers(shard, total) {
  const start = shard * CAP, n = Math.max(0, Math.min(CAP, total - start)), list = [];
  for (let i = 0; i < n; i++) { const g = start + i + 1; list.push({ g, s: speciesOf(g) }); }
  return list;
}

// ================================================================ roaming: every animal wanders inside its own habitat
// valid ground for an animal: its own biome, and dry land (land) or water (under, float)
// ... and inside one of its real home regions (SPECIES home: [lat, lon, radius in degrees])
const homesOf = (S) => S._homes || (S._homes = S.home.map(([la, lo, rad]) => ({ v: toDir(la, lo), c: Math.cos(rad * Math.PI / 180), rad: rad * Math.PI / 180 })));
const inHome = (S, x, y, z) => homesOf(S).some((h) => h.v.x * x + h.v.y * y + h.v.z * z > h.c);
function validFor(W, S, b, x, y, z) { const s = W.surf(x, y, z); return s.b === b && (S.medium === 'land' ? !s.water : s.water) && inHome(S, x, y, z); }
const nearestHome = (S, dir) => homesOf(S).reduce((a, h) => (h.v.dot(dir) > a.v.dot(dir) ? h : a));
function makeEntity(W, p, born) {
  const A = ANIMALS[p.s], S = SPECIES[A.id], b = BIOME_IDS.indexOf(S.biome), r = rngOf(p.g * 7 + W.shard * 131 + 3), v = new THREE.Vector3();
  let dir = null;
  // spawn point: random spots inside a home region (bigger regions get more animals) until one is valid ground
  const hs = homesOf(S), wsum = hs.reduce((t, h) => t + h.rad * h.rad, 0);
  for (let i = 0; i < 900 && !dir; i++) {
    let pk = r() * wsum, H = hs[0]; for (const h of hs) { if ((pk -= h.rad * h.rad) < 0) { H = h; break; } }
    const c = H.v, spread = H.rad * 1.1;
    v.set(c.x + (r() - 0.5) * 2 * spread, c.y + (r() - 0.5) * 2 * spread, c.z + (r() - 0.5) * 2 * spread).normalize();
    if (validFor(W, S, b, v.x, v.y, v.z)) dir = v.clone();
  }
  if (!dir) { dir = hs[0].v.clone(); console.warn('[planet] no valid spawn for', A.id); }
  const t = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5); const head = t.sub(dir.clone().multiplyScalar(t.dot(dir))).normalize();
  return { g: p.g, s: p.s, S, b, dir, head, h: groundR(W, S, dir, 0), mode: r() < 0.5 ? 'walk' : 'idle', timer: 1 + r() * 4, chk: 0, turn: 0, ph: r() * 4, rnd: r, born, out: 0 };
}
function groundR(W, S, dir, t) {
  const s = W.surf(dir.x, dir.y, dir.z), R = W.R;
  if (S.medium === 'float') return R + s.wl - 0.5 + waveAt(dir.x * (R - 0.5), dir.y * (R - 0.5), dir.z * (R - 0.5), t);
  return R + s.lvl + 0.5;
}
const _v = new THREE.Vector3(), _ax = new THREE.Vector3();
function stepEntity(e, W, dt, now) {
  const S = e.S, R = W.R;
  e.timer -= dt;
  if (e.timer <= 0) {
    if (e.mode === 'walk') { e.mode = 'idle'; e.timer = (S.idle || 1) * (1.5 + e.rnd() * 4); }
    else { e.mode = 'walk'; e.timer = 2.5 + e.rnd() * 6; e.turn = (e.rnd() - 0.5) * 1.2; }
  }
  if (e.mode === 'walk') {
    // look ahead; turn away from the habitat's edge (or the shore)
    e.chk -= dt;
    if (e.chk <= 0) {
      e.chk = 0.25; const ahead = (S.speed * 1.5 + 1.5) / R;
      _v.copy(e.dir).addScaledVector(e.head, ahead).normalize();
      if (!validFor(W, S, e.b, _v.x, _v.y, _v.z)) { if (!e.blocked) e.spin = (e.rnd() > 0.5 ? 1 : -1) * (2.2 + e.rnd() * 1.2); e.blocked = (e.blocked || 0) + 1; }
      else e.blocked = 0;
    }
    if (e.blocked) {
      // edge ahead: turn on the spot (smoothly), and if stuck for a while walk slowly back toward home
      e.head.applyAxisAngle(e.dir, e.spin * dt);
      e.ph += 0.5 * dt;
      if (e.blocked > 12) { e.dir.addScaledVector(_ax.copy(nearestHome(S, e.dir).v).sub(e.dir), 0.25 * dt).normalize(); e.head.sub(_ax.copy(e.dir).multiplyScalar(e.head.dot(e.dir))).normalize(); }
    } else {
      e.head.applyAxisAngle(e.dir, e.turn * dt);
      e.dir.addScaledVector(e.head, S.speed * dt / R).normalize();
      e.head.sub(_ax.copy(e.dir).multiplyScalar(e.head.dot(e.dir))).normalize();
      e.ph += S.speed * dt / Math.max(0.6, speciesGeo[e.s].len * 0.22);
    }
  }
  const target = groundR(W, S, e.dir, now);
  e.h += (target - e.h) * Math.min(1, dt * (S.medium === 'float' ? 20 : 8));
}
const _M = new THREE.Matrix4(), _S = new THREE.Matrix4(), _X = new THREE.Vector3(), _Z = new THREE.Vector3();
function entityMatrix(e, now, out) {
  _X.copy(e.head); _Z.crossVectors(_X, e.dir);
  out.makeBasis(_X, e.dir, _Z).setPosition(_v.copy(e.dir).multiplyScalar(e.h));
  if (e.S.medium === 'float') { const sway = Math.sin(now * 1.7 + e.g) * 0.06; out.multiply(_S.makeRotationX(sway)); }
  // spawn: drop in from the sky with a bounce; leave: shrink away
  if (e.born && now < e.born + 1.1) { const u = Math.max(0, (now - e.born) / 1.1), hgt = now < e.born ? 1 : 1 - easeOutBounce(u), sc = now < e.born ? 0.001 : Math.min(1, 0.3 + u * 2); out.premultiply(_S.makeTranslation(e.dir.x * hgt * 45, e.dir.y * hgt * 45, e.dir.z * hgt * 45)); out.multiply(_S.makeScale(sc, sc, sc)); if (!e.landed && u > 0.36) { e.landed = true; addPuff(out, swatch[e.s], e); } }
  if (e.out) { const sc = Math.max(0.001, 1 - (now - e.out) / 0.5); out.multiply(_S.makeScale(sc, sc, sc)); }
  return out;
}

// ================================================================ build / rebuild a shard
function buildShard(shard, total, R) {
  const t0 = performance.now();
  const W = makeWorld(shard, R);
  chunkMeshes.forEach(({ mesh }) => { world.remove(mesh); }); chunkMeshes = [];
  const T = terrainCache.get(R) || buildTerrain(W); terrainCache.set(R, T);     // the same Earth on every shard: build it once
  T.ground.forEach((g, i) => { const m = new THREE.Mesh(g, terrainMat); m.castShadow = true; m.receiveShadow = true; world.add(m); chunkMeshes.push({ mesh: m, n: CHUNK_N[i] }); });
  T.water.forEach((g, i) => { if (!g.index.count) return; const m = new THREE.Mesh(g, wMat); m.receiveShadow = true; m.renderOrder = 3; world.add(m); chunkMeshes.push({ mesh: m, n: CHUNK_N[i] }); });
  // props: on land, or on the bottom under the water; grouped by chunk so the far side is skipped
  const byGeo = new Map(), r = rngOf(shard * 31 + R), area = 4 * Math.PI * R * R, tries = Math.floor(area / 80), v = new THREE.Vector3();
  for (let i = 0; i < tries; i++) {
    const y = 1 - (i + r()) / tries * 2, rr = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + r() * 0.3; v.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
    const s = W.surf(v.x, v.y, v.z), B = BIOMES[BIOME_IDS[s.b]], list = s.water ? B.wet : B.props;
    if (!list || !list.length || r() > B.density) continue;
    const wsum = list.reduce((t, p) => t + p[1], 0); let pk = r() * wsum, kind = list[0][0]; for (const [k, w] of list) { if ((pk -= w) < 0) { kind = k; break; } }
    const gi = Math.floor(r() * 3), key = kind + '|' + gi + '|' + chunkOf(v.x, v.y, v.z);
    if (!byGeo.has(key)) byGeo.set(key, []);
    byGeo.get(key).push(frameAt(v.clone(), r() * 6.28, R + s.lvl + 0.35));
  }
  for (const [key, mats] of byGeo) {
    const [kind, gi, ch] = key.split('|');
    const m = new THREE.InstancedMesh(propVariants[kind][+gi], propMat, mats.length);
    mats.forEach((M, i) => m.setMatrixAt(i, M)); m.castShadow = true; m.receiveShadow = true; world.add(m); chunkMeshes.push({ mesh: m, n: CHUNK_N[+ch], hi: propVariants[kind][+gi], lo: propVariantsLo[kind][+gi] });
  }
  // the sea: one smooth ball at sea level (voxel sea water read as stripes from orbit); colour and see-through per biome
  if (oceanMesh) world.remove(oceanMesh);
  oceanMesh = oceanCache.get(R);
  if (!oceanMesh) {
    const g = new THREE.SphereGeometry(R - 0.15, 360, 180), P = g.attributes.position, C = new Float32Array(P.count * 4), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).normalize(); const sf = W.surf(v.x, v.y, v.z), id = BIOME_IDS[sf.b];
      c.set(sf.water && sf.wl === 0 ? sf.wcol : '#2c6aa8');
      C.set([c.r, c.g, c.b, id === 'deep' ? 0.97 : id === 'ocean' ? 0.92 : id === 'shelf' ? 0.72 : 0.58], i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 4));
    oceanMesh = new THREE.Mesh(g, oceanMat); oceanMesh.receiveShadow = true; oceanMesh.renderOrder = 3; oceanCache.set(R, oceanMesh);
  }
  world.add(oceanMesh);
  // clouds drifting round the planet
  if (cloudMesh) world.remove(cloudMesh);
  const nc = 4 + Math.floor(R / 20); cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, nc); cloudMesh.castShadow = true; cloudMesh.frustumCulled = false;
  const cr = rngOf(shard + 99); for (let i = 0; i < nc; i++) cloudMesh.setMatrixAt(i, frameAt(new THREE.Vector3(cr() - 0.5, cr() - 0.5, cr() - 0.5).normalize(), cr() * 6.28, R + 24 + cr() * 8));
  world.add(cloudMesh);
  atmo.scale.setScalar(R * 1.16);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -R * 1.35; sun.shadow.camera.right = sun.shadow.camera.top = R * 1.35; sun.shadow.camera.near = 1; sun.shadow.camera.far = R * 6; sun.shadow.camera.updateProjectionMatrix();
  state.built = { shard, R, W, ents: [], players: [] };
  syncEntities(shardPlayers(shard, total), false);
  setTimeout(() => console.log('[planet] draw', JSON.stringify(renderer.info.render)), 600);
  console.log('[planet] shard', shard, 'R', R, 'players', state.built.players.length, 'built in', Math.round(performance.now() - t0), 'ms');
}
// add new players' animals (dropping in when animate), send leaving ones off
function syncEntities(players, animate) {
  const B = state.built, have = new Map(B.ents.map((e) => [e.g, e])), keep = new Set(players.map((p) => p.g)), now = performance.now() / 1000;
  let i = 0;
  for (const p of players) if (!have.has(p.g)) B.ents.push(makeEntity(B.W, p, animate ? now + 0.2 + (i++) * 0.35 : 0));
  for (const e of B.ents) if (!keep.has(e.g) && !e.out) { if (animate) e.out = now; else e.dead = true; }
  B.ents = B.ents.filter((e) => !e.dead);
  B.players = players;
}
const entOf = (g) => state.built.ents.find((e) => e.g === g && !e.out);

// ================================================================ spawn effects: a puff of cubes on landing
const puffGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35), puff = new THREE.InstancedMesh(puffGeo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), 400);
puff.count = 0; puff.frustumCulled = false; world.add(puff); const puffs = [];
function addPuff(M, col, e) {
  const pos = new THREE.Vector3().setFromMatrixPosition(M), up = pos.clone().normalize(), r = rngOf(Math.floor(performance.now()));
  const wet = e && e.S.medium !== 'land', c = wet ? C('#e8f6ff') : C(col);
  for (let i = 0; i < 24; i++) { const d = new THREE.Vector3(r() - 0.5, r() * 0.6 + (wet ? 0.6 : 0), r() - 0.5).normalize(); const v = d.applyMatrix4(new THREE.Matrix4().extractRotation(M)).multiplyScalar(5 + r() * 7); puffs.push({ p: pos.clone().addScaledVector(up, 0.5), v, t: 0, life: 0.7 + r() * 0.4, c }); }
}
function stepPuffs(dt) {
  const M = new THREE.Matrix4(); let n = 0;
  for (let i = puffs.length - 1; i >= 0; i--) { puffs[i].t += dt; if (puffs[i].t > puffs[i].life) puffs.splice(i, 1); }
  for (const p of puffs) { if (n >= 400) break; p.p.addScaledVector(p.v, dt); p.v.multiplyScalar(0.9); const sc = 1 - p.t / p.life; M.makeScale(sc, sc, sc).setPosition(p.p); puff.setMatrixAt(n, M); puff.setColorAt(n, p.c); n++; }
  puff.count = n; puff.instanceMatrix.needsUpdate = true; if (puff.instanceColor) puff.instanceColor.needsUpdate = true;
}

// every frame: move the animals, then put the ones facing the camera into the instanced meshes
const camLocal = new THREE.Vector3(), camP = new THREE.Vector3(), tgtP = new THREE.Vector3(), invQ = new THREE.Quaternion(), EM = new THREE.Matrix4(), _c = new THREE.Vector3();
// level of detail: past this distance a half-detail cube (2 x CUBE) is under LOD_PX pixels tall, so nobody can tell
const LOD_PX = MOBILE ? 6 : 4;
const loDistance = () => 2 * CUBE * renderer.getDrawingBufferSize(_c).y / (LOD_PX * 2 * Math.tan(camera.fov * Math.PI / 360));
function stepAnimals(now, dt) {
  const B = state.built; if (!B) return;
  invQ.copy(world.quaternion).invert(); camP.copy(camera.position).applyQuaternion(invQ); camLocal.copy(camP).normalize();
  const loD = loDistance(), loD2 = loD * loD;
  const counts = meshes.map((f) => f.map(() => 0)), countsLo = meshesLo.map((f) => f.map(() => 0)), dd = camera.position.length(), cutA = Math.cos(Math.min(Math.PI, Math.acos(Math.min(1, B.R / Math.max(B.R + 0.01, dd))) + 0.12));
  for (let i = B.ents.length - 1; i >= 0; i--) {
    const e = B.ents[i];
    if (e.out && now > e.out + 0.5) { B.ents.splice(i, 1); continue; }
    if (!e.born || now > e.born + 1.1) stepEntity(e, B.W, dt, now);
    if (e.dir.dot(camLocal) < cutA && e !== state.selectedEnt) continue;          // the far side of the planet: skip
    const fr = meshes[e.s], f = e.mode === 'walk' && fr.length > 1 ? 1 + (Math.floor(e.ph * (fr.length - 1)) % (fr.length - 1)) : 0;
    const far = e !== state.selectedEnt && _c.copy(e.dir).multiplyScalar(e.h).distanceToSquared(camP) > loD2;
    if (far) meshesLo[e.s][f].setMatrixAt(countsLo[e.s][f]++, entityMatrix(e, now, EM)); else fr[f].setMatrixAt(counts[e.s][f]++, entityMatrix(e, now, EM));
  }
  meshes.forEach((fr, s) => fr.forEach((m, f) => { m.count = counts[s][f]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }));
  meshesLo.forEach((fr, s) => fr.forEach((m, f) => { m.count = countsLo[s][f]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }));
  // the ground, water and props on the far side are skipped too (and so cast no shadow work)
  const dist = camera.position.distanceTo(world.position), cap = Math.acos(Math.min(1, B.R / Math.max(B.R + 0.01, dist))), cut = Math.cos(Math.min(Math.PI, cap + 0.85));
  // close-ups: the shadow only covers the area round the animal, and only things there cast one
  const R = B.R, dT = camera.position.distanceTo(controls.target), close = dT < R * 0.8;
  tgtP.copy(controls.target).applyQuaternion(invQ);
  const half = close ? Math.min(R * 1.35, Math.max(22, dT * 1.2)) : R * 1.35;
  for (const c of chunkMeshes) {
    c.mesh.visible = c.n.dot(camLocal) > cut;
    if (!c.mesh.visible) continue;
    if (c.hi) { const d = _c.copy(c.n).multiplyScalar(R).distanceTo(camP) - 18; c.mesh.geometry = d > loD ? c.lo : c.hi; }
    if (c.mesh.material !== wMat) c.mesh.castShadow = !close || _c.copy(c.n).multiplyScalar(R).distanceTo(tgtP) < half + 34;
  }
  state.shadowBox = { close, half };
  stepPuffs(dt);
}

// ================================================================ the selection pin (the kit's map pin, in UI yellow)
const pin = new THREE.Mesh(cellsToGeo((() => { const cs = []; for (let y = 0; y < 12; y++) { const w = y < 5 ? Math.floor(y / 2) : 3; for (let x = -w; x <= w; x++) for (let z = -1; z <= 1; z++) if (y < 5 || Math.abs(x) + (y > 9 ? y - 9 : 0) <= 3) cs.push({ x, y, z, c: y >= 6 && y <= 8 && Math.abs(x) <= 1 ? '#fff6e6' : '#ffd23f' }); } return cs; })(), 0.1), voxelMat({ emissive: '#ffb000', emissiveIntensity: 0.25 }));
pin.visible = false; world.add(pin);

// ================================================================ the other shards in the sky (small planets)
const moonGroup = new THREE.Group(); scene.add(moonGroup);
const moonGeoCache = new Map();
function moonGeo(s) {
  if (moonGeoCache.has(s)) return moonGeoCache.get(s);
  const W = makeWorld(s, 9), cs = [];
  for (let x = -9; x <= 9; x++) for (let y = -9; y <= 9; y++) for (let z = -9; z <= 9; z++) { const d = Math.hypot(x, y, z); if (d > 9.3 || d < 7.4) continue; const su = W.surf(x / d, y / d, z / d); cs.push({ x, y, z, c: su.col }); }
  const g = cellsToGeo(cs, 1); moonGeoCache.set(s, g); return g;
}
function layoutMoons() {
  moonGroup.clear();
  const nShards = Math.max(1, Math.ceil(state.total / CAP)), R = state.built.R;
  const others = []; for (let s = 0; s < nShards && others.length < 8; s++) if (s !== state.shard) others.push(s);
  others.forEach((s, i) => {
    const m = new THREE.Mesh(moonGeo(s), propMat); const a = i / Math.max(1, others.length) * Math.PI * 2 + 0.6;
    m.position.set(Math.cos(a) * R * 3.2, (i % 2 ? 0.55 : -0.4) * R, Math.sin(a) * R * 3.2); m.scale.setScalar(R / 46); m.userData.shard = s; moonGroup.add(m);
  });
}

// ================================================================ UI
const $ = (id) => document.getElementById(id);
function toast(html, kind = '') { const d = document.createElement('div'); d.className = 'toast ' + kind; d.innerHTML = html; $('toasts').appendChild(d); setTimeout(() => d.classList.add('gone'), 3600); setTimeout(() => d.remove(), 4200); while ($('toasts').children.length > 4) $('toasts').firstChild.remove(); }
function log(html) { const d = document.createElement('div'); d.innerHTML = html; $('log').prepend(d); while ($('log').children.length > 6) $('log').lastChild.remove(); }
const nameOf = (s) => ANIMALS[s].name;
function renderHud() {
  const nShards = Math.max(1, Math.ceil(state.total / CAP)), here = state.built.players.length;
  $('pop').textContent = pad4(state.total);
  $('shard').textContent = 'SHARD ' + (state.shard + 1) + ' / ' + nShards + ' · ' + shardName(state.shard).toUpperCase();
  $('cap-fill').style.width = (here / CAP * 100).toFixed(1) + '%';
  $('cap-text').textContent = here + ' / ' + CAP + (here >= CAP ? '  SHARD FULL' : '');
  $('prev').disabled = state.shard <= 0; $('next').disabled = state.shard >= nShards - 1;
  const tot = totalsUpTo(state.total), local = new Array(NS).fill(0); state.built.players.forEach((p) => local[p.s]++);
  $('roster').innerHTML = ANIMALS.map((A, s) => `<button class="row" data-s="${s}"><span class="sw" style="background:${swatch[s]}"></span><span class="nm">${A.name}</span><span class="ct">${local[s]}</span><span class="tt">${tot[s].toLocaleString()}</span></button>`).join('');
  $('roster').querySelectorAll('.row').forEach((b) => b.onclick = () => { const s = +b.dataset.s; const p = state.built.players.filter((q) => q.s === s).pop(); if (p) select(p); else toast('No ' + nameOf(s) + ' on this shard yet. Subscribe to fix that.'); });
  $('empty').style.display = state.total === 0 ? 'block' : 'none';
  $('next-sub').textContent = '#' + pad4(state.total + 1) + ' will spawn as: ' + nameOf(speciesOf(state.total + 1));
}
function select(p, quiet) {
  state.selected = p; const A = ANIMALS[p.s], S = SPECIES[A.id], B = BIOMES[S.biome];
  if (!quiet) $('card').style.display = 'block';
  $('card').innerHTML = `<button class="x" id="card-x">×</button>
    <div class="pl">PLAYER #${pad4(p.g)}</div><div class="sp">${A.name}</div>
    <div class="meta">Class: <b>${S.cls}</b> · Zone: ${S.zone || B.name} · Ep ${S.ep}</div>
    <div class="stats">${S.stats.map((v, i) => `<div class="st"><span>${STAT_NAMES[i]}</span><i><b style="width:${v}%"></b></i><em>${v}</em></div>`).join('')}</div>
    <div class="stars">${'★'.repeat(S.stars)}${'☆'.repeat(5 - S.stars)}</div>
    <div class="line">${S.line}</div>
    <a class="watch" href="${S.video || CFG.channelUrl}" target="_blank" rel="noopener">▶ WATCH THE EPISODE</a>`;
  $('card-x').onclick = () => { state.selected = null; state.selectedEnt = null; $('card').style.display = 'none'; pin.visible = false; unfocus(); };
  const e = entOf(p.g); if (!e) return; state.selectedEnt = e;
  pin.visible = true;
  if (!quiet) flyTo(e.dir, e.h + speciesGeo[p.s].height * 0.45, Math.max(speciesGeo[p.s].height, speciesGeo[p.s].radius), S.medium === 'under');
}
let fly = null;
// focus: turn the planet so the animal stands on top, then bring the camera to a three-quarter view of it
const Y = new THREE.Vector3(0, 1, 0);
function flyTo(up, focusH, size, under) {
  const az = Math.atan2(camera.position.x, camera.position.z), d = Math.max(9, size * 5), lift = under ? 0.85 : 0.45;
  const g1 = new THREE.Vector3(0, focusH, 0), c1 = g1.clone().add(new THREE.Vector3(Math.sin(az) * d * 0.9, d * lift, Math.cos(az) * d * 0.9));
  fly = { q0: world.quaternion.clone(), q1: new THREE.Quaternion().setFromUnitVectors(up, Y), c0: camera.position.clone(), c1, g0: controls.target.clone(), g1, t0: performance.now() / 1000 };
  controls.autoRotate = false; controls.minDistance = 3;
}
// new spawn: turn the planet so it faces the camera (no zoom)
function turnTo(dir) { const want = camera.position.clone().normalize().add(new THREE.Vector3(0, 0.2, 0)).normalize(); fly = { q0: world.quaternion.clone(), q1: new THREE.Quaternion().setFromUnitVectors(dir, want), c0: camera.position.clone(), c1: camera.position.clone(), g0: controls.target.clone(), g1: controls.target.clone(), t0: performance.now() / 1000 }; }
function unfocus() { const R = state.built.R; fly = { q0: world.quaternion.clone(), q1: world.quaternion.clone(), c0: camera.position.clone(), c1: camera.position.clone().sub(controls.target).setY(R * 1.4).normalize().multiplyScalar(R * 4.4 * fitK()), g0: controls.target.clone(), g1: new THREE.Vector3(), t0: performance.now() / 1000, done: () => { controls.minDistance = R * 1.35; } }; }

// picking: rays against each animal's bounding sphere, ignoring the far side of the planet
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
let touchK = 1;
renderer.domElement.addEventListener('pointerup', (e) => {
  touchK = e.pointerType === 'touch' ? 1.8 : 1;     // fingers are less exact than a mouse: easier taps
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > (e.pointerType === 'touch' ? 14 : 5)) return;
  ndc.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const moon = ray.intersectObjects(moonGroup.children)[0]; if (moon) { gotoShard(moon.object.userData.shard); return; }
  const lr = ray.ray.clone().applyMatrix4(world.matrixWorld.clone().invert());
  const R = state.built.R, o = lr.origin, d = lr.direction, b = o.dot(d), disc = b * b - (o.lengthSq() - R * R), tPlanet = disc > 0 ? -b - Math.sqrt(disc) : 1e9;
  let best = null, bt = 1e9; const c = new THREE.Vector3();
  for (const e of state.built.ents) {
    const p = e, G = speciesGeo[e.s]; c.copy(e.dir).multiplyScalar(e.h + G.height / 2);
    const rr = Math.max(G.radius * 0.7, G.height / 2) * touchK, oc = c.clone().sub(o), tc = oc.dot(d), dd = oc.lengthSq() - tc * tc;
    if (dd < rr * rr && tc > 0 && tc < tPlanet + rr && tc < bt) { bt = tc; best = state.built.players.find((q) => q.g === p.g); }
  }
  if (best) select(best);
});

// ================================================================ the subscriber number
function setTotal(n, animate = true) {
  n = Math.max(0, Math.floor(n)); const prev = state.total; if (n === prev && state.built) return;
  state.total = n;
  const nShards = Math.max(1, Math.ceil(n / CAP));
  if (state.follow) state.shard = nShards - 1;
  state.shard = Math.min(state.shard, nShards - 1);
  const players = shardPlayers(state.shard, n), R = radiusFor(state.shard < nShards - 1 ? CAP : players.length);
  if (!state.built || state.built.shard !== state.shard || state.built.R !== R) {
    const grew = state.built && state.built.shard === state.shard && R > state.built.R;
    const newShard = state.built && state.built.shard !== state.shard && state.shard > state.built.shard && animate;
    const first = !state.built || !animate;
    buildShard(state.shard, n, R); if (first || !state.selected) frameCamera(first);
    // on arrival, turn the planet so the newest animal faces the camera
    if (first && players.length) { const d = entOf(players[players.length - 1].g).dir; world.quaternion.setFromUnitVectors(d, camera.position.clone().normalize().add(new THREE.Vector3(0, 0.25, 0)).normalize()); }
    if (grew && animate) toast('SERVER EXPANDED · map size ' + (R * 2) + ' blocks', 'blue');
    if (newShard) toast('SHARD ' + state.shard + ' FULL · SPINNING UP SHARD ' + (state.shard + 1) + ': ' + shardName(state.shard).toUpperCase(), 'gold');
    if (animate && n > prev) { const now = performance.now() / 1000; state.built.ents.filter((e) => e.g > prev).forEach((e, i) => { e.born = now + 0.2 + i * 0.35; }); }
  } else syncEntities(players, animate);
  if (animate && n > prev) {
    const fresh = []; for (let g = prev + 1; g <= n; g++) fresh.push(g);
    fresh.slice(-3).forEach((g) => { toast(`<b>PLAYER #${pad4(g)}</b> JOINED THE SERVER<br><span>spawned as ${nameOf(speciesOf(g))}</span>`); log(`<i>[SERVER]</i> Player #${pad4(g)} joined as <b>${nameOf(speciesOf(g))}</b>`); });
    if (fresh.length > 3) log(`<i>[SERVER]</i> …and ${fresh.length - 3} more players`);
  }
  if (animate && n < prev) { log(`<i>[SERVER]</i> Player #${pad4(prev)} left the game` + (prev - n > 1 ? ` (+${prev - n - 1} more)` : '')); toast('A PLAYER LEFT THE SERVER<br><span>their animal has despawned</span>', 'red'); }
  const fresh = animate && n > prev ? state.built.players.filter((p) => p.g > prev) : [];
  if (state.selected && state.selected.g <= n) { const sp = state.built.players.find((p) => p.g === state.selected.g); if (sp) select(sp, true); }
  else if (fresh.length) { const e = entOf(fresh[fresh.length - 1].g); if (e) turnTo(e.dir); }
  layoutMoons(); renderHud();
  if (state.selected && state.selected.g > n) { state.selected = null; state.selectedEnt = null; $('card').style.display = 'none'; pin.visible = false; }
}
function gotoShard(s) { const nShards = Math.max(1, Math.ceil(state.total / CAP)); s = Math.max(0, Math.min(nShards - 1, s)); state.follow = s === nShards - 1; state.shard = s; state.built = state.built && { ...state.built, shard: -1 }; const keep = state.total; state.total = -1; setTotal(keep, false); }
// tall (portrait) screens see less sideways, so the camera stands further back to fit the whole planet
const fitK = () => Math.max(1, 1.1 / camera.aspect);
function frameCamera(snap) { const R = state.built.R, k = fitK(); controls.minDistance = R * 1.35; controls.maxDistance = R * 7 * k; if (snap || camera.position.length() < 1) camera.position.set(R * 2.0, R * 1.45, R * 3.6).multiplyScalar(k); else camera.position.setLength(Math.max(camera.position.length(), R * 3.2 * k)); controls.target.set(0, 0, 0); controls.update(); }

async function readCount() {
  try {
    if (CFG.source === 'json') { const r = await fetch(CFG.countUrl + '?t=' + Date.now(), { cache: 'no-store' }); const j = await r.json(); return +j.subscribers; }
    if (CFG.source === 'youtube') { const r = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${CFG.channelId}&key=${CFG.apiKey}`); const j = await r.json(); return +j.items[0].statistics.subscriberCount; }
  } catch (e) { console.warn('[planet] count failed', e); }
  return null;
}

// ================================================================ dev panel (prototype only)
function devPanel() {
  const qs = new URLSearchParams(location.search), d = $('dev');
  if (!CFG.devPanel && !qs.has('dev')) { d.remove(); return; }
  d.innerHTML = `<div class="dt">PROTOTYPE · count source: ${CFG.source.toUpperCase()}</div>
    <div class="dr"><button id="m1">−1</button><input id="cnt" type="number" min="0" value="${state.total}"><button id="p1">+1</button><button id="p5">+5</button></div>
    <div class="dr">${[1, 9, 37, 153, 400, 5000, 100000].map((n) => `<button class="pre" data-n="${n}">${n >= 1000 ? n / 1000 + 'k' : n}</button>`).join('')}</div>
    <div class="dr"><button id="sim">▶ simulate subs</button></div>`;
  const set = (n) => { setTotal(n); $('cnt').value = state.total; };
  $('m1').onclick = () => set(state.total - 1); $('p1').onclick = () => set(state.total + 1); $('p5').onclick = () => set(state.total + 5);
  $('cnt').onchange = () => set(+$('cnt').value);
  d.querySelectorAll('.pre').forEach((b) => b.onclick = () => { state.follow = true; set(+b.dataset.n); });
  $('sim').onclick = () => { if (state.sim) { clearInterval(state.sim); state.sim = null; $('sim').textContent = '▶ simulate subs'; } else { state.sim = setInterval(() => set(state.total + 1), 1800); $('sim').textContent = '■ stop'; } };
}

// ================================================================ boot
$('sub').href = CFG.subscribeUrl;
$('prev').onclick = () => gotoShard(state.shard - 1); $('next').onclick = () => gotoShard(state.shard + 1);
const MOTD = ['Patch notes: wombat poop is cube-shaped on purpose.', 'Reminder: animals cannot be renamed. YouTube does not tell us who you are. Privacy: working as intended.', 'Server rule 1: do not tap the mantis shrimp glass.', 'Lag reports for the shoebill have been closed: it is just standing still.', 'The platypus is not a bug. We checked twice.'];
log('<i>[MOTD]</i> ' + MOTD[Math.floor(Date.now() / 86400000) % MOTD.length]);
(async () => {
  const qs = new URLSearchParams(location.search);
  let n = qs.has('subs') ? +qs.get('subs') : CFG.source === 'demo' ? CFG.demoCount : await readCount();
  if (n == null || isNaN(n)) n = CFG.demoCount;
  setTotal(n, false); devPanel();
  if (qs.has('shard')) gotoShard(+qs.get('shard') - 1);
  if (qs.has('pick')) { const p = state.built.players.find((q) => q.g === +qs.get('pick')) || state.built.players[state.built.players.length - 1]; if (p) select(p); }
  if (qs.has('cam')) { const [a, b, dd] = qs.get('cam').split(',').map(Number), R = state.built.R; camera.position.setFromSphericalCoords(R * dd, b * Math.PI / 180, a * Math.PI / 180); controls.autoRotate = false; controls.update(); }
  if (qs.has('xray')) world.add(new THREE.Mesh(new THREE.SphereGeometry(state.built.R - 9, 64, 32), new THREE.MeshBasicMaterial({ color: '#ff00ff' })));   // testing: a magenta ball inside; any magenta on screen is a hole
  if (qs.has('still')) { controls.autoRotate = false; document.body.classList.add('still'); }
  $('loading').style.display = 'none';
  if (CFG.source !== 'demo' && !qs.has('subs')) setInterval(async () => { const m = await readCount(); if (m != null && !isNaN(m)) setTotal(m); }, CFG.refreshSeconds * 1000);
  window.__ready = true;
})();

// the camera never goes into the planet: it stays above the ground (and the tallest trees) under it
function keepCameraOut() {
  const B = state.built; if (!B) return;
  const loc = camera.position.clone().applyQuaternion(invQ.copy(world.quaternion).invert()), d = loc.length(); if (d < 1) return;
  const s = B.W.surf(loc.x / d, loc.y / d, loc.z / d), ground = B.R + Math.max(0, s.lvl) + 0.5, clear = ground + 2.5 + (s.water ? 0.5 : BIOMES[BIOME_IDS[s.b]].tall * 0.6);
  if (d < clear) camera.position.setLength(camera.position.length() + (clear - d));
}

// ================================================================ FPS counter (testing): frame rate, frame times, hitches, draw load, which GPU
const fpsBox = $('fps'), perf = { times: [], lastShow: 0, hitches: 0, gpu: '?', shadows: true, res: renderer.getPixelRatio(), auto: CFG.autoResolution !== false && !new URLSearchParams(location.search).has('still'), top: renderer.getPixelRatio(), ceil: renderer.getPixelRatio(), next: 0, good: 0, raised: 0 };
const setRes = (r) => { perf.res = r; renderer.setPixelRatio(r); renderer.setSize(window.innerWidth, window.innerHeight); };
{
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  perf.gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  perf.gpu = String(perf.gpu).replace(/^ANGLE \((.*)\)$/, '$1').replace(/ Direct3D.*$/, '').replace(/, or similar/, '');
  if (fpsBox && (CFG.fpsCounter || new URLSearchParams(location.search).has('fps'))) fpsBox.style.display = 'block';
  window.addEventListener('keydown', (ev) => { if (ev.key === 'f' || ev.key === 'F') { if (ev.target && ev.target.tagName === 'INPUT') return; fpsBox.style.display = fpsBox.style.display === 'none' ? 'block' : 'none'; } });
  fpsBox && fpsBox.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.k === 'sh') { perf.shadows = !perf.shadows; renderer.shadowMap.enabled = perf.shadows; scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); }); }
    if (b.dataset.k === 'res') { perf.auto = false; setRes(perf.res > 1.2 ? 1 : perf.res > 0.9 ? 0.75 : perf.top); }
    if (b.dataset.k === 'auto') { perf.auto = !perf.auto; perf.ceil = perf.top; perf.next = 0; }
    if (b.dataset.k === 'rot') controls.autoRotate = !controls.autoRotate;
    perf.lastShow = 0;
  });
}
function tickFps(nowMs, cpuMs) {
  const T = perf.times; T.push([nowMs, cpuMs]); while (T.length && T[0][0] < nowMs - 1000) T.shift();
  if (T.length > 1 && T[T.length - 1][0] - T[T.length - 2][0] > 50) perf.hitches++;
  // auto resolution: under 50 FPS, draw fewer pixels (down to 0.6x); after 6 s at 58+, try one step up again.
  // A step up that drops the rate again becomes the ceiling, so it doesn't bounce.
  if (perf.auto && T.length > 20 && nowMs > perf.next) {
    const f = (T.length - 1) * 1000 / (T[T.length - 1][0] - T[0][0]);
    if (f < 50 && perf.res > 0.6) { if (nowMs - perf.raised < 3000) perf.ceil = perf.res - 0.1; setRes(Math.max(0.6, +(perf.res - 0.15).toFixed(2))); perf.next = nowMs + 1500; perf.good = 0; T.length = 0; }
    else if (f >= 58) { if (!perf.good) perf.good = nowMs; if (nowMs - perf.good > 6000 && perf.res < perf.ceil - 0.01) { setRes(Math.min(perf.ceil, +(perf.res + 0.1).toFixed(2))); perf.raised = nowMs; perf.good = 0; perf.next = nowMs + 1500; T.length = 0; } }
    else perf.good = 0;
  }
  if (!fpsBox || fpsBox.style.display === 'none' || nowMs - perf.lastShow < 250) return;
  perf.lastShow = nowMs;
  let worst = 0, cpu = 0; for (let i = 1; i < T.length; i++) worst = Math.max(worst, T[i][0] - T[i - 1][0]); T.forEach((t) => { cpu += t[1]; });
  const fps = T.length > 1 ? (T.length - 1) * 1000 / (T[T.length - 1][0] - T[0][0]) : 0, cls = fps >= 50 ? 'big' : fps >= 30 ? 'big ok' : 'big bad';
  const info = renderer.info.render, tri = info.triangles >= 1e6 ? (info.triangles / 1e6).toFixed(1) + 'M' : Math.round(info.triangles / 1e3) + 'k';
  fpsBox.innerHTML = `<span class="${cls}">${fps.toFixed(0)} FPS</span>  frame ${(1000 / Math.max(1, fps)).toFixed(1)} ms · worst ${worst.toFixed(0)} ms · JS ${(cpu / Math.max(1, T.length)).toFixed(1)} ms
hitches (>50 ms): <span class="${perf.hitches ? 'bad' : ''}">${perf.hitches}</span> · draws ${info.calls} · tris ${tri} (+shadows)
GPU: ${perf.gpu.slice(0, 60)}
<button data-k="sh">shadows ${perf.shadows ? 'ON' : 'OFF'}</button><button data-k="res">res ${perf.res.toFixed(2)}x</button><button data-k="auto">auto res ${perf.auto ? 'ON' : 'OFF'}</button><button data-k="rot">spin ${controls.autoRotate ? 'ON' : 'OFF'}</button>`;
}
let last = performance.now() / 1000;
function frame(ts) {
  const t0 = performance.now(), now = t0 / 1000, dt = Math.min(0.05, now - last); last = now;
  U.time.value = now;
  if (fly) {
    const u = Math.min(1, (now - fly.t0) / 1.6), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    world.quaternion.slerpQuaternions(fly.q0, fly.q1, e);
    camera.position.lerpVectors(fly.c0, fly.c1, e); controls.target.lerpVectors(fly.g0, fly.g1, e);
    const minR = (state.built ? state.built.R : 60) * 1.12; if (camera.position.length() < minR) camera.position.setLength(minR);
    if (u >= 1) { if (fly.done) fly.done(); fly = null; }
  }
  controls.update();
  // the sun stays over the camera's shoulder so the visible side is always lit
  const cp = camera.position.clone().normalize(), R = state.built ? state.built.R : 60;
  const sb = state.shadowBox || { close: false, half: R * 1.35 }, sc = sun.shadow.camera, ctr = sb.close ? controls.target : _c.set(0, 0, 0);
  sun.position.copy(cp.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.7).add(new THREE.Vector3(0, 0.6, 0)).normalize().multiplyScalar(R * 3)).add(ctr); sun.target.position.copy(ctr);
  if (sc.right !== sb.half) { sc.left = sc.bottom = -sb.half; sc.right = sc.top = sb.half; sc.updateProjectionMatrix(); }
  rim.position.copy(cp.clone().multiplyScalar(-1).add(new THREE.Vector3(0, 0.5, 0)));
  if (cloudMesh) cloudMesh.rotation.y = now * 0.012;
  if (cloudMesh) cloudMesh.visible = !state.selectedEnt;   // clouds out of the way in close-ups
  moonGroup.children.forEach((m, i) => { m.rotation.y = now * 0.05 + i; });
  stepAnimals(now, dt);
  const se = state.selectedEnt;
  if (se && pin.visible) { pin.position.copy(se.dir).multiplyScalar(se.h + speciesGeo[se.s].height + 0.5 + Math.sin(now * 3) * 0.2); pin.quaternion.setFromUnitVectors(Y, se.dir); pin.rotateY(now * 1.5); }
  // follow the selected animal as it roams: keep it on top of the planet and the camera on it
  if (se && !fly) {
    const wd = se.dir.clone().applyQuaternion(world.quaternion), dq = new THREE.Quaternion().setFromUnitVectors(wd, Y);
    world.quaternion.premultiply(new THREE.Quaternion().slerp(dq, Math.min(1, dt * 2)));
    const ty = se.h + speciesGeo[se.s].height * 0.45, dy = (ty - controls.target.y) * Math.min(1, dt * 3);
    controls.target.y += dy; camera.position.y += dy;
  }
  keepCameraOut();
  renderer.render(scene, camera);
  tickFps(ts || t0, performance.now() - t0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); if (state.built && !state.selectedEnt) controls.maxDistance = state.built.R * 7 * fitK(); });
window.PLANET = { setTotal, gotoShard, state, select, camera, controls, world };

