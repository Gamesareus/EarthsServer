// Bakes each episode's hero (assets/motion/<ep>/hero.js.part) at its rest pose into plain cell lists for the planet site.
// Reads the voxel kit and the heroes; writes only subscriber-planet/site/animals.js. Run: node subscriber-planet/tools/bake-animals.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const THREE = await import(new URL('../../tools/three.js-master/build/three.module.js', import.meta.url).href); globalThis.THREE = THREE;
const root = path.resolve(here, '../..'), motion = path.join(root, 'assets/motion');
const rd = (p) => fs.readFileSync(p, 'utf8').replace(/^﻿/, '') + '\n';
const stage = rd(path.join(motion, 'lib/stage.js'));
const Kcode = 'const K = {};\n' + stage.slice(stage.indexOf('  // ---------------------------------------------------------------- maths'), stage.indexOf('K.halton = halton;') + 18);
const ref = rd(path.join(motion, 'styles/voxel.js'));
const cut = (s, a, b) => { const i = s.indexOf(a); return s.slice(i, s.indexOf(b, i)); };
const fmt = cut(ref, '  // ---------------------------------------------------------------- the model format', '  // ---------------------------------------------------------------- the models of this clip');
const eng = cut(ref, '  // ---------------------------------------------------------------- the renderer', '  registerStyle({');
const kit = (f) => { const p = path.join(motion, 'voxel-kit', f); return fs.existsSync(p) ? rd(p) : ''; };
export const EPISODES = [
  { ep: 1, id: 'honey-badger', name: 'Honey Badger', dir: 'honey-badger-ep1', maps: ['map-afr.js.part'] },
  { ep: 3, id: 'opossum', name: 'Virginia Opossum', dir: 'opossum-ep3', maps: [] },
  { ep: 4, id: 'mantis-shrimp', name: 'Peacock Mantis Shrimp', dir: 'mantis-ep4', maps: ['map-ip.js.part'] },
  { ep: 5, id: 'shoebill', name: 'Shoebill', dir: 'shoebill-ep5', maps: ['map-eca.js.part'] },
  { ep: 6, id: 'sea-otter', name: 'Sea Otter', dir: 'otter-ep6', maps: ['map-npac.js.part'] },
  { ep: 7, id: 'cassowary', name: 'Southern Cassowary', dir: 'cass-ep7', maps: ['map-nq.js.part'] },
  { ep: 8, id: 'wombat', name: 'Common Wombat', dir: 'wombat-ep8', maps: ['map-seau.js.part'] },
  { ep: 9, id: 'platypus', name: 'Platypus', dir: 'platypus-ep9', maps: ['map-eau.js.part'] },
];
const R = Math.PI / 180;
function rotXYZ([rx, ry, rz]) { // Euler XYZ (three.js order 'XYZ': R = Rx * Ry * Rz)
  const a = rx * R, b = ry * R, c = rz * R, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [cb * cc, -cb * sc, sb, ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb, sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb];
}
const mul = (A, B) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]));
const app = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const out = [], warned = {};
for (const E of EPISODES) {
  const d = path.join(motion, E.dir);
  const src = '"use strict";\n' + Kcode + kit('pal.js.part') + fmt + kit('core.js.part') + kit('maps.js.part') + E.maps.map(kit).join('') +
    (fs.existsSync(path.join(d, 'range.js.part')) ? rd(path.join(d, 'range.js.part')) : '') + rd(path.join(d, 'hero.js.part')) + eng +
    '\nreturn { HERO, PAL };';
  let H, PAL;
  try { ({ HERO: H, PAL } = new Function('THREE', 'window', 'document', src)(THREE, {}, undefined)); }
  catch (e) { console.log('FAIL', E.id, e.message.split('\n')[0]); continue; }
  const K = new Function(Kcode + '\nreturn K;')(); const pal = {};
  const col = (c) => { const h = (PAL[c] || c || '#ff00ff'); if (!(h in pal)) pal[h] = Object.keys(pal).length; return pal[h]; };
  const bake = (over) => {
    const p = { ...Object.fromEntries((H.keys || []).map((k) => [k, 0])), walk: 0, step: 0, phase: 0, shake: 0, ...H.rest, x: 0, y: 0, z: 0, yaw: 0, ...over };
    let rot = {}; try { rot = H.rig(p, 0) || {}; } catch (e) { console.log('  rig failed', E.id, e.message); }
    const byName = Object.fromEntries(H.parts.map((q) => [q.name, q]));
    const T = {};
    const tf = (name) => { // returns {M, o}: world = M * local + o
      if (T[name]) return T[name];
      const q = byName[name], r = rot[name] || [0, 0, 0], M0 = rotXYZ(r), pv = q.pivot || [0, 0, 0];
      const local = { M: M0, o: pv.map((v, i) => v - app(M0, pv)[i]) };
      let res = local;
      if (q.parent && byName[q.parent]) { const P = tf(q.parent); res = { M: mul(P.M, M0), o: app(P.M, local.o).map((v, i) => v + P.o[i]) }; }
      return (T[name] = res);
    };
  const cells = [];
    for (const q of H.parts) {
      const { M, o } = tf(q.name);
      for (const v0 of q.cells) {
        const v = { ...v0, lx: v0.x, ly: v0.y, lz: v0.z, h: K.hash(v0.x, v0.y * 1.7, v0.z + 0.3), h2: K.hash(v0.z * 3.1, v0.x, v0.y + 9.2) };
        const oo = { x: v.x, y: v.y, z: v.z, s: 1, sx: 1, sy: 1, sz: 1, rx: 0, ry: 0, rz: 0, mix: 0, to: null, glow: 0 };
        if (H.cube) { try { H.cube(v, p, oo, 0); } catch (e) { if (!warned[E.id]) { warned[E.id] = 1; console.log('  cube failed', E.id, e.message); } } }
        if (oo.s <= 0.002) continue;
        let c = PAL[v.c] || v.c;
        if (oo.to && oo.mix > 0) { const a = new THREE.Color(c), b = new THREE.Color(PAL[oo.to] || oo.to); c = '#' + a.lerp(b, Math.min(1, oo.mix)).getHexString(); }
        const w = app(M, [oo.x, oo.y, oo.z]); cells.push(Math.round((w[0] + o[0]) * 10) / 10, Math.round((w[1] + o[1]) * 10) / 10, Math.round((w[2] + o[2]) * 10) / 10, col(c));
      }
    }
    return cells;
  };
  const cells = bake({});
  // walk cycle: eight phases of the episode rig's own walk (the world feeds the rig p.walk and p.phase the same way)
  const walks = (H.keys || []).includes('walk') ? [0, 1, 2, 3, 4, 5, 6, 7].map((k) => bake({ walk: 1, phase: k * Math.PI / 4 + Math.PI / 8, step: k * Math.PI / 4 + Math.PI / 8 })) : [];
  const n = cells.length / 4; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], cells[i * 4 + k]); mx[k] = Math.max(mx[k], cells[i * 4 + k]); }
  console.log('ok', E.id, n, 'cubes', 'size', mx.map((v, k) => (v - mn[k] + 1).toFixed(0)).join('x'), 'parts', H.parts.length);
  out.push({ ep: E.ep, id: E.id, name: E.name, colors: Object.keys(pal), min: mn, max: mx, cells, walks });
}
// Episode 2 (axolotl) predates the kit's HERO format: its models live in axolotl-skilltree/models.js.part. Same parts as the episode's world.
{
  const st = path.join(motion, 'axolotl-skilltree'), head = rd(path.join(st, 'head.js.part'));
  const palSrc = cut(head, '  const PAL = {', '\n  };') + '\n  };\n';
  const src = '"use strict";\n' + Kcode + palSrc + fmt + rd(path.join(st, 'models.js.part')) +
    '\nreturn { PAL, cells: [...bodyModel(), ...tailTip(), ...gillModel(), ...legModel(FRONT.x, 1, FRONT.w, FRONT.out, 4), ...legModel(HIND.x, 1, HIND.w, HIND.out, 5), ...legModel(FRONT.x, -1, 2, 4, 4), ...legModel(HIND.x, -1, 2, 4, 5)] };';
  try {
    const { PAL, cells: cs } = new Function('THREE', src)(THREE);
    const pal = {}, cells = []; const col = (c) => { const h = PAL[c] || c; if (!(h in pal)) pal[h] = Object.keys(pal).length; return pal[h]; };
    const seen = new Set();
    for (const v of cs) { const k = v.x + ',' + v.y + ',' + v.z; if (seen.has(k)) continue; seen.add(k); cells.push(v.x, v.y, v.z, col(v.c)); }
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < cells.length / 4; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], cells[i * 4 + k]); mx[k] = Math.max(mx[k], cells[i * 4 + k]); }
    console.log('ok axolotl', cells.length / 4, 'cubes size', mx.map((v, k) => (v - mn[k] + 1)).join('x'));
    out.push({ ep: 2, id: 'axolotl', name: 'Axolotl', colors: Object.keys(pal), min: mn, max: mx, cells });
  } catch (e) { console.log('FAIL axolotl', e.message); }
}
out.sort((a, b) => a.ep - b.ep);
const dst = path.join(here, '../site/animals.js'); fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.writeFileSync(dst, '// generated by tools/bake-animals.mjs from the episode heroes; do not edit\nwindow.ANIMALS = ' + JSON.stringify(out) + ';\n');
console.log('wrote', dst, fs.statSync(dst).size);
