// The island. Everything that moves is a function of one phase p in [0, 1),
// so the same scene plays live on the site and loops cleanly as the README banner.
import * as THREE from "three";

export const LOOP = 8; // seconds
const TAU = Math.PI * 2;

const C = {
  grass: "#7fb84f", grass2: "#6fa945", rock: "#8a7f8f", rock2: "#776c7e", sand: "#ecd9a0",
  path: "#e6cf97", sea: "#3f9fc4", sea2: "#4bacd0", foam: "#d9f2f6",
  red: "#e23d28", red2: "#b92d1d", white: "#f4f3ee", stone: "#cfd0d8", stone2: "#b3b5c2",
  ink: "#26304f", wood: "#9a6238", wood2: "#7c4c2a", leaf: "#3f8a4a", leaf2: "#55a055",
  yellow: "#ffc93c", orange: "#f58a2c", steel: "#6f7d99", steel2: "#566380", blue: "#3b63c9",
  pink: "#f0a3a0", skin: "#b97a4e", cloud: "#66708f", cloud2: "#535c7a", mint: "#8fe0c0",
};

// ---------- voxel helpers ----------
const hash = (x, y, z) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

class Vox {
  constructor() { this.m = new Map(); }
  set(x, y, z, c) { c ? this.m.set(`${x},${y},${z}`, c) : this.m.delete(`${x},${y},${z}`); return this; }
  box(x, y, z, w, h, d, c) {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) this.set(x + i, y + j, z + k, c);
    return this;
  }
  // rows: strings drawn top to bottom, key maps a character to a colour
  art(x, y, z, rows, key, depth = 1) {
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      if (key[ch]) for (let k = 0; k < depth; k++) this.set(x + i, y + rows.length - 1 - j, z + k, key[ch]);
    }));
    return this;
  }
}

const cube = new THREE.BoxGeometry(1, 1, 1);
const solid = new THREE.MeshLambertMaterial();
const glass = new THREE.MeshBasicMaterial(); // windows and lamps: colour swaps with day and night
const glow = new THREE.MeshBasicMaterial();
const sign = new THREE.MeshLambertMaterial({ emissive: "#ffcf73" }); // the name: lights up at night

function mesh(vox, { mat = solid, jitter = 0.035, shadow = true, scale = 1 } = {}) {
  const has = (x, y, z) => vox.m.has(`${x},${y},${z}`);
  const list = [];
  for (const [k, c] of vox.m) {
    const [x, y, z] = k.split(",").map(Number);
    if (has(x + 1, y, z) && has(x - 1, y, z) && has(x, y + 1, z) && has(x, y - 1, z) && has(x, y, z + 1) && has(x, y, z - 1)) continue;
    list.push([x, y, z, c]);
  }
  const im = new THREE.InstancedMesh(cube, mat, list.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  list.forEach(([x, y, z, c], i) => {
    im.setMatrixAt(i, m4.makeTranslation(x + 0.5, y + 0.5, z + 0.5));
    col.set(c);
    if (jitter) col.offsetHSL(0, 0, (hash(x, y, z) - 0.5) * 2 * jitter);
    im.setColorAt(i, col);
  });
  im.castShadow = im.receiveShadow = shadow;
  im.scale.setScalar(scale);
  im.frustumCulled = false;
  return im;
}
const put = (parent, obj, x = 0, y = 0, z = 0) => { obj.position.set(x, y, z); parent.add(obj); return obj; };
const group = (parent, x, y, z) => put(parent, new THREE.Group(), x, y, z);

// ---------- terrain ----------
const inIsland = (x, z) => {
  // rounded slab with a hand-nibbled edge
  const nx = Math.abs(x + 0.5) / 33, nz = Math.abs(z + 0.5) / 15.5;
  return nx ** 5 + nz ** 5 < 1 - (hash(Math.floor(x / 3), 0, Math.floor(z / 3)) * 0.22);
};
// the call's route, left to right
const ROUTE = [[-25, 7], [-25, 2], [-8, 2], [-8, 3], [8, 3], [8, 1], [24, 1], [24, 6]];

function terrain() {
  const v = new Vox();
  for (let x = -33; x < 33; x++) for (let z = -16; z < 16; z++) {
    if (!inIsland(x, z)) continue;
    const c = hash(Math.floor(x / 4), 1, Math.floor(z / 4)) > 0.5 ? C.grass : C.grass2;
    v.set(x, -1, z, c);
    const edge = !inIsland(x + 1, z) || !inIsland(x - 1, z) || !inIsland(x, z + 1) || !inIsland(x, z - 1);
    if (edge) for (let y = -9; y < -1; y++) v.set(x, y, z, y === -2 ? C.grass2 : (hash(Math.floor(x / 2), y, Math.floor(z / 2)) > 0.45 ? C.rock : C.rock2));
  }
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const [ax, az] = ROUTE[i], [bx, bz] = ROUTE[i + 1];
    const n = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
    for (let s = 0; s <= n; s++) {
      const x = Math.round(ax + (bx - ax) * s / n), z = Math.round(az + (bz - az) * s / n);
      for (const dx of [-1, 0]) for (const dz of [-1, 0]) v.set(x + dx, -1, z + dz, C.path);
    }
  }
  return v;
}

function sea() {
  const v = new Vox();
  for (let x = -40; x < 40; x++) for (let z = -21; z < 28; z++) {
    const cx = Math.max(0, Math.abs(x + 0.5) - 35), cz = Math.max(0, Math.abs(z - 3 + 0.5) - 19.5);
    if (cx * cx + cz * cz > 22) continue;
    const near = inIsland(x, z - 1) || inIsland(x - 1, z) || inIsland(x + 1, z) || inIsland(x, z + 1);
    v.set(x, -10, z, near ? C.foam : hash(Math.floor(x / 5), 3, z) > 0.72 ? C.sea2 : C.sea);
    v.set(x, -11, z, "#2f83a8");
  }
  return v;
}

const FONT = {
  A: ["011110", "110011", "110011", "111111", "110011", "110011", "110011"],
  B: ["111110", "110011", "110011", "111110", "110011", "110011", "111110"],
  H: ["110011", "110011", "110011", "111111", "110011", "110011", "110011"],
  I: ["11", "11", "11", "11", "11", "11", "11"],
  S: ["011111", "110000", "110000", "011110", "000011", "000011", "111110"],
  E: ["111111", "110000", "110000", "111110", "110000", "110000", "111111"],
  K: ["110011", "110110", "111100", "111000", "111100", "110110", "110011"],
};

// ---------- landmarks: each returns { group, tick(p, night) } ----------
const hop = (p, n) => Math.abs(Math.sin(p * Math.PI * n));

function phoneBox(root) {
  const g = group(root, -28, 0, 6);
  const v = new Vox(), w = new Vox();
  v.box(-1, 0, -1, 9, 1, 9, C.stone).box(0, 1, 0, 7, 13, 7, C.red).box(1, 2, 1, 5, 9, 5, null);
  for (const s of [1, 2, 4, 5]) for (const y of [3, 4, 6, 7, 9, 10]) {
    w.set(s, y, 6, C.yellow).set(6, y, s, C.yellow);
    v.set(s, y, 6).set(6, y, s);
  }
  v.box(1, 12, 6, 5, 1, 1, C.white).box(6, 12, 1, 1, 1, 5, C.white).box(1, 14, 1, 5, 1, 5, C.red).box(2, 15, 2, 3, 1, 3, C.red2);
  g.add(mesh(v), mesh(w, { mat: glass, shadow: false, jitter: 0 }));
  // ringing arcs above the roof
  const arcs = [2, 5, 8].map((r) => {
    const a = new Vox();
    for (let i = -r; i <= r; i++) { const y = Math.round(Math.sqrt(r * r - i * i)); if (y >= r * 0.5) a.set(i, y, 0, C.yellow); }
    return put(g, mesh(a, { mat: glow, shadow: false, jitter: 0, scale: 0.6 }), 3.5, 16.5, 3.5);
  });
  arcs.forEach((a) => (a.rotation.y = -0.42));
  return { g, tick(p) {
    const ring = (p * 4) % 1, on = p % 0.5 < 0.3;
    arcs.forEach((a, i) => (a.visible = on && ring > i * 0.22 && ring < 0.85));
    g.rotation.z = on ? Math.sin(p * TAU * 32) * 0.012 : 0;
  } };
}

function castle(root) {
  const g = group(root, -23, 0, -12), v = new Vox(), w = new Vox();
  const tower = (x, z, h, roof) => {
    v.box(x, 0, z, 5, h, 5, C.stone);
    for (let i = 0; i < 5; i += 2) v.set(x + i, h, z, C.stone2).set(x + i, h, z + 4, C.stone2).set(x, h, z + i, C.stone2).set(x + 4, h, z + i, C.stone2);
    if (roof) for (let i = 0; i < 3; i++) v.box(x + i, h + i * 2, z + i, 5 - 2 * i, 2, 5 - 2 * i, C.blue);
    w.box(x + 2, h - 4, z + 4, 1, 2, 1, C.yellow); v.box(x + 2, h - 4, z + 4, 1, 2, 1, null);
    w.box(x + 4, h - 4, z + 2, 1, 2, 1, C.yellow); v.box(x + 4, h - 4, z + 2, 1, 2, 1, null);
  };
  v.box(2, 0, 2, 13, 7, 7, C.stone2);
  for (let i = 3; i < 15; i += 2) v.set(i, 7, 8, C.stone);
  v.box(6, 0, 1, 5, 12, 6, C.stone);
  tower(0, 5, 9); tower(12, 5, 9); tower(6, 0, 15, true);
  v.box(7, 0, 8, 3, 4, 1, C.wood2).box(8, 4, 8, 1, 1, 1, C.wood2);
  w.box(7, 9, 6, 1, 2, 1, C.yellow).box(9, 9, 6, 1, 2, 1, C.yellow); v.box(7, 9, 6, 1, 2, 1, null).box(9, 9, 6, 1, 2, 1, null);
  v.box(8, 20, 2, 1, 4, 1, C.wood2);
  g.add(mesh(v), mesh(w, { mat: glass, shadow: false, jitter: 0 }));
  const flag = [0, 1, 2, 3].map((i) => put(g, mesh(new Vox().box(0, 0, 0, 1, 2, 1, C.red)), 9 + i, 22, 2));
  return { g, tick(p) { flag.forEach((f, i) => (f.position.z = 2 + Math.sin(p * TAU * 6 - i * 1.1) * 0.28 * i)); } };
}

function vault(root) {
  const g = group(root, -17, 0, 6), v = new Vox();
  v.box(0, 0, 0, 8, 8, 6, C.steel).box(0, 0, 5, 8, 8, 1, C.steel2).box(1, 1, 5, 6, 6, 1, C.stone);
  for (const [x, y] of [[0, 0], [7, 0], [0, 7], [7, 7]]) v.set(x, y, 5, C.yellow);
  g.add(mesh(v));
  const wheel = new Vox().box(-2, 0, 0, 5, 1, 1, C.ink).box(0, -2, 0, 1, 5, 1, C.ink).set(0, 0, 1, C.yellow);
  const wg = group(g, 4, 4, 6.2);
  put(wg, mesh(wheel, { scale: 0.9 }), -0.45, -0.45, 0);
  // the penguin that guards it
  const pv = new Vox();
  pv.box(0, 1, 0, 6, 8, 5, C.ink).box(1, 1, 4, 4, 5, 1, C.white).box(1, 6, 4, 4, 2, 1, C.white)
    .set(1, 7, 4, C.ink).set(4, 7, 4, C.ink).box(2, 6, 5, 2, 1, 1, C.orange).box(0, 0, 3, 2, 1, 3, C.orange).box(4, 0, 3, 2, 1, 3, C.orange)
    .box(-1, 2, 1, 1, 4, 3, C.ink).box(6, 2, 1, 1, 4, 3, C.ink);
  const pg = group(g, 11, 0, 5);
  put(pg, mesh(pv, { scale: 0.55 }), -1.6, 0, -1.4);
  return { g, tick(p) {
    wg.rotation.z = -Math.PI * (1 - Math.cos(p * TAU));
    pg.rotation.z = Math.sin(p * TAU * 8) * 0.09;
    pg.rotation.y = 0.35;
    pg.position.x = 11 + Math.sin(p * TAU) * 1.2;
    pg.position.y = p > 0.45 && p < 0.7 ? hop((p - 0.45) / 0.25, 2) * 1.8 : 0;
  } };
}

function monitor(root) {
  const g = group(root, -3, 0, -11), v = new Vox();
  v.box(3, 0, 1, 6, 2, 5, C.stone2).box(0, 2, 0, 12, 10, 6, C.white).box(1, 4, 5, 10, 7, 1, C.ink).set(10, 3, 5, C.red);
  v.box(2, 0, 8, 8, 1, 3, C.white);
  for (let i = 3; i < 9; i += 2) v.set(i, 1, 9, C.stone2);
  g.add(mesh(v));
  const px = (rows) => put(g, mesh(new Vox().art(0, 0, 0, rows, { "#": C.mint }), { mat: glow, shadow: false, jitter: 0 }), 1, 4, 5.15);
  const faces = [
    px(["..........", "..##..##..", "..##..##..", "..........", ".#......#.", "..######..", ".........."]),
    px(["..........", "..........", "..##..##..", "..........", ".#......#.", "..######..", ".........."]),
    px(["..........", "..#....#..", ".#.#..#.#.", "..........", "...####...", "...####...", ".........."]),
  ];
  return { g, tick(p) {
    const f = p > 0.6 && p < 0.85 ? 2 : (p * LOOP) % 2.0 < 0.14 ? 1 : 0;
    faces.forEach((m, i) => (m.visible = i === f));
  } };
}

function stormHouse(root) {
  const g = group(root, 13, 0, -12), v = new Vox(), w = new Vox();
  v.box(0, 0, 0, 10, 6, 8, C.pink);
  for (let i = 0; i < 5; i++) v.box(-1 + i, 6 + i, -1, 12 - 2 * i, 1, 10, i % 2 ? C.red2 : C.red);
  v.box(4, 0, 7, 2, 4, 1, C.wood2);
  for (const x of [1, 7]) { v.box(x, 2, 7, 2, 2, 1, null); w.box(x, 2, 7, 2, 2, 1, C.yellow); }
  v.box(9, 2, 3, 1, 2, 2, null); w.box(9, 2, 3, 1, 2, 2, C.yellow);
  g.add(mesh(v), mesh(w, { mat: glass, shadow: false, jitter: 0 }));
  const c = new Vox();
  c.box(0, 0, 0, 13, 3, 6, C.cloud).box(2, 3, 1, 8, 2, 4, C.cloud).box(4, 5, 1, 4, 1, 4, C.cloud).box(1, -1, 1, 10, 1, 4, C.cloud2);
  const cg = group(g, -1, 14, 0); cg.add(mesh(c));
  const bolt = put(cg, mesh(new Vox().art(0, 0, 0, ["..##", ".##.", "####", "..#.", ".#.."], { "#": C.yellow }), { mat: glow, shadow: false, jitter: 0 }), 4, -6, 3);
  const drops = [0, 1, 2, 3, 4, 5].map((i) => put(cg, mesh(new Vox().set(0, 0, 0, "#9fd0ee"), { mat: glow, shadow: false, jitter: 0, scale: 0.45 }), 1 + i * 2, 0, 1 + (i * 2) % 5));
  return { g, tick(p) {
    cg.position.y = 14 + Math.sin(p * TAU * 2) * 0.5;
    const f = (p * 3) % 1; bolt.visible = f < 0.07 || (f > 0.12 && f < 0.2);
    drops.forEach((d, i) => (d.position.y = -1 - ((p * 12 + i * 0.37) % 1) * 5));
  } };
}

function canary(root) {
  const g = group(root, 0, 0, 7), v = new Vox();
  v.box(0, 0, 0, 8, 1, 8, C.wood).box(0, 10, 0, 8, 1, 8, C.wood).box(2, 11, 2, 4, 1, 4, C.wood).box(3, 12, 3, 2, 1, 2, C.yellow);
  g.add(mesh(v));
  // thin bars, so the bird stays visible
  const n = [];
  for (let i = 0; i <= 2; i++) for (const s of [0, 1]) { const a = 0.4 + i * 3.6, b = s ? 7.6 : 0.4; n.push([a, b], [b, a]); }
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 9, 0.24), solid, n.length), m4 = new THREE.Matrix4(), col = new THREE.Color(C.yellow);
  n.forEach(([x, z], i) => { bars.setMatrixAt(i, m4.makeTranslation(x, 5.5, z)); bars.setColorAt(i, col); });
  bars.castShadow = true; g.add(bars);
  const b = new Vox();
  b.box(0, 0, 0, 6, 5, 5, C.yellow).box(1, 5, 0, 5, 3, 5, C.yellow).box(6, 5, 2, 2, 1, 1, C.orange).set(4, 6, 4, C.ink).set(4, 6, 0, C.ink)
    .set(5, 6, 4, C.ink).box(-3, 2, 1, 3, 2, 3, "#f0b429").box(1, 1, 5, 3, 3, 1, "#f0b429").set(2, -1, 1, C.orange).set(2, -1, 3, C.orange);
  const bg = group(g, 4, 2.6, 4);
  put(bg, mesh(b, { scale: 0.55 }), -1.5, 0, -1.3);
  return { g, tick(p) {
    bg.position.y = 1.6 + (p < 0.3 ? hop(p / 0.3, 3) * 2 : 0);
    bg.rotation.y = -0.95 + (p > 0.5 && p < 0.75 ? Math.sin((p - 0.5) * 4 * Math.PI) * 1.4 : 0);
  } };
}

function digger(root) {
  const g = group(root, 13, 0, 6), v = new Vox();
  for (let i = 0; i < 4; i++) v.box(7 + i, i, 1 + i, 7 - 2 * i, 1, 6 - 2 * i < 1 ? 1 : 6 - 2 * i, i % 2 ? C.wood2 : C.wood);
  v.box(3, -1, 2, 3, 1, 4, C.wood2);
  v.box(9, 4, 3, 2, 1, 1, C.white).box(8, 4, 3, 1, 2, 1, C.white).box(11, 4, 3, 1, 2, 1, C.white); // the bone
  g.add(mesh(v));
  const d = new Vox();
  d.box(0, 2, 0, 9, 4, 5, C.orange).box(8, 3, 0, 5, 5, 5, C.orange).box(13, 3, 1, 2, 2, 3, C.white).set(15, 4, 2, C.ink)
    .set(12, 6, 4, C.ink).box(8, 5, 5, 2, 3, 1, C.wood2).box(8, 5, -1, 2, 3, 1, C.wood2)
    .box(0, 0, 0, 2, 2, 2, C.white).box(0, 0, 3, 2, 2, 2, C.white).box(3, 1, 4, 4, 2, 1, C.white);
  const dg = group(g, -3.5, 0, 2);
  put(dg, mesh(d, { scale: 0.5 }), 0, 0, 0);
  const paws = [0, 1].map((i) => put(dg, mesh(new Vox().box(0, 0, 0, 2, 3, 2, C.white), { scale: 0.5 }), 4, 0, i * 1.5));
  const tail = group(dg, 0, 2.6, 1.2); put(tail, mesh(new Vox().box(-1, 0, 0, 1, 4, 1, C.orange), { scale: 0.5 }), 0, 0, 0);
  const dirt = [0, 1, 2, 3, 4].map(() => put(g, mesh(new Vox().set(0, 0, 0, C.wood), { scale: 0.6 }), 0, 0, 0));
  return { g, tick(p) {
    paws.forEach((m, i) => { m.position.y = 0.4 + Math.sin(p * TAU * 16 + i * Math.PI) * 0.5; m.position.x = 4.2 + Math.cos(p * TAU * 16 + i * Math.PI) * 0.4; });
    tail.rotation.x = Math.sin(p * TAU * 16) * 0.5;
    dg.rotation.z = -0.1 + Math.sin(p * TAU * 16) * 0.02;
    dirt.forEach((m, i) => { const t = (p * 8 + i / 5) % 1; m.position.set(4 + t * 6, 0.5 + Math.sin(t * Math.PI) * (4 + i * 0.5), 3 + (i - 2) * 0.5); });
  } };
}

function bars(root) {
  const g = group(root, 26, 0, -9);
  g.add(mesh(new Vox().box(-2, 0, -1, 9, 1, 12, C.stone)));
  const cols = [C.blue, C.mint, C.yellow, C.red].map((c, i) => {
    const m = mesh(new Vox().box(0, 0, 0, 4, 12, 2, c)); put(g, m, 0, 1, i * 2.6 - 0.4); return m;
  });
  const base = [0.35, 0.55, 0.75, 1.0].reverse();
  return { g, tick(p) { cols.forEach((m, i) => (m.scale.y = base[i] * (0.85 + 0.15 * Math.sin(p * TAU * 2 + i * 1.3)))); } };
}

function scenery(root) {
  const v = new Vox();
  const tree = (x, z, h = 4) => {
    v.box(x, 0, z, 1, 2, 1, C.wood2).box(x - 1, 2, z - 1, 3, h - 1, 3, C.leaf).box(x, h + 1, z, 1, 1, 1, C.leaf2);
    v.set(x - 1, h, z - 1).set(x + 1, h, z + 1).set(x - 1, h, z + 1).set(x + 1, h, z - 1).set(x, h, z + 1, C.leaf2).set(x + 1, h, z, C.leaf2);
  };
  [[-29, -4, 5], [-30, 1, 4], [-5, -12, 5], [-7, -8, 4], [11, -11, 5], [10, -6, 4], [24, -12, 5], [29, 8, 4], [30, 3, 5], [-3, -3, 3]].forEach((t) => tree(...t));
  for (let i = 0; i < 34; i++) {
    const x = Math.floor(hash(i, 5, 1) * 60) - 30, z = Math.floor(hash(i, 6, 2) * 26) - 13;
    if (inIsland(x, z) && !ROUTE.some(([a, b]) => Math.abs(a - x) < 3 && Math.abs(b - z) < 3) && Math.abs(z - 2) > 3) v.m.has(`${x},0,${z}`) || v.set(x, 0, z, [C.white, C.pink, C.yellow][i % 3]);
  }
  root.add(mesh(v));
}

function person(root) {
  // me, on the path, waving
  const v = new Vox();
  v.box(0, 0, 0, 2, 3, 2, C.ink).box(3, 0, 0, 2, 3, 2, C.ink).box(0, 3, 0, 5, 4, 2, C.white).box(0, 7, 0, 5, 4, 3, C.skin).box(0, 10, -1, 5, 2, 4, "#1d1a22")
    .box(0, 8, -1, 5, 3, 1, "#1d1a22").set(1, 8, 3, C.ink).set(3, 8, 3, C.ink).box(-1, 8, 0, 1, 2, 2, C.red).box(5, 8, 0, 1, 2, 2, C.red).box(-1, 3, 0, 1, 4, 2, C.white);
  const g = group(root, -18.5, 0, 12.2); g.rotation.y = -0.3;
  g.scale.setScalar(1.25);
  g.add(mesh(v, { scale: 0.5 }));
  const arm = group(g, 2.6, 3.2, 0.5); put(arm, mesh(new Vox().box(0, 0, 0, 1, 4, 2, C.white).box(0, 4, 0, 1, 1, 2, C.skin), { scale: 0.5 }), 0, 0, -0.5);
  return { tick(p) { arm.rotation.z = p < 0.5 ? -0.35 + Math.sin(p * TAU * 6) * 0.35 : -2.9; } };
}

function calls(root) {
  // lit blocks leaving the phone box: one phone call moving through the island
  const seg = ROUTE.slice(1).map((b, i) => Math.hypot(b[0] - ROUTE[i][0], b[1] - ROUTE[i][1]));
  const total = seg.reduce((a, b) => a + b);
  const at = (t) => {
    let d = t * total, i = 0;
    while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
    const [a, b] = [ROUTE[i], ROUTE[i + 1]], k = d / seg[i];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  const N = 8;
  const m = Array.from({ length: N }, () => put(root, mesh(new Vox().set(0, 0, 0, C.red), { mat: glow, shadow: false, jitter: 0, scale: 0.9 })));
  return { tick(p) { m.forEach((c, i) => { const t = (p * 1 + i / N) % 1, [x, z] = at(t); c.position.set(x - 0.45, 0.15 + hop(t, 24) * 0.5, z - 0.45); }); } };
}

export const LANDMARKS = [
  { id: "contact", name: "Contact", make: phoneBox, at: [3, 21, 3], hit: [8, 17, 8, 3, 8, 3] },
  { id: "memory-kingdom", name: "memory-kingdom", make: castle, at: [8, 26, 4], hit: [17, 22, 10, 8, 11, 5] },
  { id: "keyprompt", name: "keyprompt", make: vault, at: [5, 11, 3], hit: [14, 9, 7, 6, 4, 3] },
  { id: "shiro", name: "shiro", make: monitor, at: [6, 15, 3], hit: [12, 12, 10, 6, 6, 5] },
  { id: "karen", name: "Karen", make: stormHouse, at: [5, 22, 3], hit: [12, 24, 9, 5, 12, 4] },
  { id: "deletion-canary", name: "deletion-canary", make: canary, at: [4, 16, 4], hit: [8, 13, 8, 4, 6, 4] },
  { id: "research-council", name: "research-council", make: digger, at: [5, 8, 3], hit: [17, 6, 7, 5, 3, 3] },
  { id: "graphify", name: "graphify", make: bars, at: [2, 17, 4], hit: [9, 13, 12, 2, 6, 5] },
];

const SKY = {
  day: { hemi: ["#eaf6ff", "#a89f8c", 2.1], sun: ["#fff1d6", 2.5], glass: "#ffffff" },
  night: { hemi: ["#7f8fe0", "#2c2a55", 1.6], sun: ["#9db0ff", 0.9], glass: "#ffffff" },
};

export function createIsland(canvas, { only = null, name = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: !!only });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), world = new THREE.Group();
  scene.add(world);
  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight();
  sun.position.set(-34, 52, 38); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 40, bottom: -40, near: 1, far: 140 });
  sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.06;
  scene.add(hemi, sun);

  const parts = [], marks = [];
  if (!only) {
    world.add(mesh(terrain()), mesh(sea(), { jitter: 0.012 }));
    scenery(world);
    parts.push(person(world), calls(world));
    if (name) {
      let x = -26; const v = new Vox();
      for (const ch of "ABHISHEK") { const r = FONT[ch]; v.art(x, 0, 0, r.map((s) => s.replace(/0/g, ".")), { 1: C.white }, 1); x += r[0].length + 1; }
      put(world, mesh(v, { mat: sign, jitter: 0.01 }), 0, -9, 20);
    }
  }
  for (const L of LANDMARKS) {
    if (only && L.id !== only) continue;
    const m = L.make(world); parts.push(m);
    const [w, h, d, x, y, z] = L.hit;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(x, y, z); hit.userData.id = L.id; m.g.add(hit);
    marks.push({ ...L, g: m.g, hit, lift: 0, base: m.g.position.y });
  }

  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
  const view = { yaw: -0.42, pitch: 0.56, x: 0, y: 0, z: 2, halfW: 42, ox: 0, oy: 0 };
  let W = 1, H = 1;
  function aim() {
    const hw = view.halfW, hh = hw * H / W;
    cam.left = -hw - view.ox * hw; cam.right = hw - view.ox * hw; cam.top = hh - view.oy * hh; cam.bottom = -hh - view.oy * hh;
    const d = 160, cp = Math.cos(view.pitch);
    cam.position.set(view.x + Math.sin(view.yaw) * cp * d, view.y + Math.sin(view.pitch) * d, view.z + Math.cos(view.yaw) * cp * d);
    cam.lookAt(view.x, view.y, view.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  let mode;
  function setNight(n) {
    if (mode === n) return; mode = n;
    const s = n ? SKY.night : SKY.day;
    hemi.color.set(s.hemi[0]); hemi.groundColor.set(s.hemi[1]); hemi.intensity = s.hemi[2];
    sun.color.set(s.sun[0]); sun.intensity = s.sun[1]; glass.color.set(s.glass); sign.emissiveIntensity = n ? 0.75 : 0;
  }
  setNight(false);
  const v3 = new THREE.Vector3(), ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  return {
    view, marks, renderer,
    size(w, h, dpr) { W = w; H = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); },
    setNight,
    render(t, hot) {
      const p = (((t / LOOP) % 1) + 1) % 1;
      parts.forEach((m) => m.tick(p));
      for (const m of marks) { m.lift += ((m.id === hot ? 1.6 : 0) - m.lift) * 0.22; m.g.position.y = m.base + m.lift; }
      aim(); renderer.render(scene, cam);
    },
    screen(m) { v3.set(...m.at).add(m.g.position).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; },
    pick(x, y) { v2.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(v2, cam); return ray.intersectObjects(marks.map((m) => m.hit))[0]?.object.userData.id ?? null; },
    dispose() { renderer.dispose(); },
  };
}
