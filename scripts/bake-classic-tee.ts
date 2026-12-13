// Run with node --import tsx scripts/bake-classic-tee.ts. Dimensions are cm.
import { writeFile } from "node:fs/promises";
import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  TubeGeometry, Vector3,
} from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ARMHOLE, NECK, chestArtworkPoint, collarPoint, sleevePoint } from "../src/lib/teePanels";
import { bakeGarmentShadows } from "./bake-garment-shadows";
import type { PrintArea } from "../src/db/schema";

type Side = "front" | "back";
type Point = (u: number, v: number) => Vector3;
type UV = (u: number, v: number, point: Vector3, index: number) => [number, number];
const pi = Math.PI;
const bell = (x: number) => Math.exp(-x * x);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

// The cross sections describe a relaxed unisex blank around an invisible form.
// The chest and upper back support the fabric; there is more ease below the ribs.
function backProfile(u: number, h: number) {
  return (1.3 * bell((Math.abs(u) - 0.40) / 0.24) - 1.8 * bell(u / 0.18)) * bell((h - 0.66) / 0.33);
}

function torso(u: number, h: number, side: Side) {
  const front = side === "front", edge = Math.abs(u);
  const arch = Math.sqrt(Math.max(0, 1 - u * u));
  // The neckline has an elliptical cut edge. Further down the panel its
  // influence spreads into the shoulder instead of leaving a vertical crease.
  const neckEdge = 1 - (u / NECK) ** 2;
  const feather = 3 * (1 - h);
  const t = feather > 0 ? clamp((neckEdge + feather) / (2 * feather)) : 0;
  const neck = neckEdge >= feather ? Math.sqrt(neckEdge) : Math.sqrt(feather) * t * t * (2 - t);
  const arm = clamp((h - ARMHOLE) / (1 - ARMHOLE));
  const upper = ease((h - 0.72) / 0.28);
  const shoulder = 33.0 - 5.7 * Math.max(0, (edge - NECK) / (1 - NECK)) - 0.48 * u;
  const waist = bell((h - 0.42) / 0.24);
  const width = 23.6 - 1.7 * waist + 0.65 * bell((h - 0.69) / 0.15) - 3.2 * upper;
  const hem = -34 + 0.82 * Math.sin(5 * u - 0.3) + 0.35 * Math.sin(12 * u + 0.9)
    + edge ** 2 * 1.15 - (front ? 0.4 : 1.05) * arch;
  const y = mix(hem, 33, h) + (shoulder - 33) * h ** 4 - (front ? 7.2 : 2.9) * neck * upper;
  const reach = front ? 10.9 + 2.7 * bell((h - 0.69) / 0.20) : 10.6 + 2.2 * bell((h - 0.76) / 0.22);
  const crown = Math.sqrt(Math.max(0, 1 - h ** 7));
  const phase = u + 0.075 * Math.sin(4.8 * h + u) + (front ? 0 : 0.11);
  const hanging = 1.35 * bell((phase + 0.63) / 0.13) - 1.55 * bell((phase + 0.47) / 0.08)
    + 1.2 * bell((phase + 0.14) / 0.20) - 1.1 * bell((phase - 0.12) / 0.095)
    + 1.7 * bell((phase - 0.51) / 0.13) - 1.35 * bell((phase - 0.70) / 0.075);
  const pull = h - (0.30 + edge * 0.36 + 0.025 * u);
  const tension = bell((edge - 0.78) / 0.24) * (1.3 * bell(pull / 0.047) - 1.15 * bell((pull + 0.053) / 0.034));
  // A shallow spinal hollow and shoulder blades give the back a different
  // bearing surface from the sternum. Soft diagonal folds die out at the chest.
  const scapula = backProfile(u, h);
  const diagonal = h - 0.58 - 0.20 * edge + 0.035 * u;
  const shoulderFold = bell((edge - 0.66) / 0.31) * (0.78 * bell(diagonal / 0.034)
    - 0.68 * bell((diagonal + 0.048) / 0.035));
  const folds = shoulderFold + (front ? 0 : scapula) + (0.10 + 1.15 * (1 - h) ** 1.5) * hanging + tension;
  const armOpening = 6.7 * edge ** 5 * Math.sin(pi * arm) ** 0.83;
  const z = (reach - 0.8 * waist + folds) * crown * arch + armOpening + (front ? 7.8 : 6.8) * neck * h ** 14;
  const neckWidth = 1 + 0.14 * h ** 5 * (1 - edge * edge) ** 2;
  return new Vector3(u * width * neckWidth, y, (front ? 1 : -1) * z);
}

// Parameterise both edges of the sleeve by the same armhole height as the
// pattern, with finer sampling at the rounded shoulder and underarm.
const armholeT = (t: number) => (1 - Math.cos(pi * t)) / 2;

function sleeve(sign: number, t: number, length: number, side: Side) {
  const face = side === "front" ? 1 : -1;
  const root = torso(sign, ARMHOLE + armholeT(t) * (1 - ARMHOLE), side);
  const arc = -Math.cos(pi * t), round = Math.sin(pi * t);
  const opening = new Vector3(sign * (31.15 + 6.7 * arc), 5.3 + 4.55 * arc - sign * 0.4,
    1.8 + face * 5.9 * round - 0.6 * arc);
  const cap = Math.sin(pi * length);
  const crease = (0.48 * bell((t - 0.39 - 0.22 * length) / 0.09)
    - 0.54 * bell((t - 0.49 - 0.20 * length) / 0.075)) * cap;
  const p = root.lerp(opening, length);
  p.x += sign * cap * (0.35 + 1.55 * t);
  p.y += cap * (0.4 + 1.6 * t) - 0.48 * round * length;
  p.z += face * round * (crease + cap * (1.8 + 0.85 * Math.cos(8 * t + sign * 0.4 - 4 * length)));
  return p;
}

function panel(cols: number, rows: number, point: Point, reverse: boolean, grain: UV) {
  const xyz = [], knit = [], indices = [];
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
    const u = col / cols, v = row / rows, a = row * (cols + 1) + col;
    const p = point(u, v);
    xyz.push(p.x, p.y, p.z);
    knit.push(...grain(u, v, p, a));
    if (col === cols || row === rows) continue;
    const b = a + cols + 1;
    if (reverse) indices.push(a, b, a + 1, a + 1, b, b + 1);
    else indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  g.setAttribute("uv1", new Float32BufferAttribute(knit, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const model = new Group(), material = new MeshStandardMaterial();
function part(name: string, geometries: BufferGeometry[]) {
  const geometry = mergeGeometries(geometries);
  geometry.scale(0.01, 0.01, 0.01);
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  model.add(mesh);
}

function printPattern(g: BufferGeometry, cols: number, rows: number, uv: UV) {
  const values = [], p = new Vector3();
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const index = r * (cols + 1) + c;
    p.fromBufferAttribute(g.getAttribute("position"), index);
    const [x, y] = uv(c / cols, r / rows, p, index);
    values.push(x / 800, y / 800);
  }
  g.setAttribute("uv", new Float32BufferAttribute(values, 2));
}

const seams: BufferGeometry[] = [], facings: BufferGeometry[] = [];
function seam(path: (t: number) => Vector3, radius: number) {
  const curve = new CatmullRomCurve3(Array.from({length: 65}, (_, i) => path(i / 64)));
  seams.push(new TubeGeometry(curve, 80, radius, 4, false));
}

for (const side of ["front", "back"] as const) {
  const back = side === "back";
  const reference: PrintArea = { side, label: side, mockup: "", widthCm: 28, heightCm: 36, extraFee: 0,
    rect: back ? { x: 292, y: 150, w: 216, h: 278 } : { x: 296, y: 214, w: 214, h: 275 } };
  const span = (u: number) => {
    const t = 2 * u - 1;
    if (Math.abs(t) <= 0.375) return NECK * Math.sin(t / 0.375 * pi / 2);
    return Math.sign(t) * (NECK + (1 - NECK) * Math.sin((Math.abs(t) - 0.375) / 0.625 * pi / 2));
  };
  // Rows include the armhole and the first hem turn. Preserve the flat-pattern
  // landmarks at the seams while measuring the centre across the worn cloth.
  const cols = 64, rows = 50;
  const body = panel(cols, rows, (u, h) => torso(span(u), h, side), back, (_u, _h, p) => [p.x / 1.55, p.y / 1.55]);
  const positions = body.getAttribute("position"), across = new Float32Array(positions.count);
  for (let row = 0; row <= rows; row++) for (const dir of [-1, 1]) {
    let prev = row * (cols + 1) + cols / 2;
    for (let col = 1; col <= cols / 2; col++) {
      const i = prev + dir;
      across[i] = across[prev] + dir * Math.hypot(positions.getX(i) - positions.getX(prev), positions.getZ(i) - positions.getZ(prev));
      prev = i;
    }
  }
  printPattern(body, cols, rows, (u, h, p, i) => chestArtworkPoint(reference, span(u), h, { x: across[i], y: p.y }));
  const outer = [body];
  const band = (u: number, v: number) => {
    const angle = (u - 0.5) * pi, curve = Math.cos(angle);
    const p = torso(NECK * Math.sin(angle), 1, side);
    p.x *= 1 - 0.16 * v;
    p.y += v * (0.46 + (back ? 1.0 : 1.6) * curve);
    p.z *= 1 - 0.13 * v;
    p.z += (back ? -1 : 1) * 0.22 * Math.sin(pi * v) * curve;
    return p;
  };
  const neck = panel(80, 6, band, back, (u, v) => [u * 25, v * 1.2]);
  printPattern(neck, 80, 6, (u, v) => collarPoint(side, u, v));
  part(side + "_rib", [neck]);
  seam(u => band(u, 1), 0.105);
  seam(u => band(u, 0.04), 0.054);
  for (const h of [0.022, 0.028]) seam(u => torso(span(u), h, side), 0.036);
  const plain: UV = (u, v) => [u, v];
  facings.push(panel(64, 3, (u, v) => {
    const p = torso(span(u), v * 0.025, side);
    p.x *= 1 - 0.012 * v; p.z *= 1 - 0.022 * v; return p;
  }, !back, plain));
  for (const sign of [-1, 1]) {
    const reverse = back !== (sign < 0);
    const arm = panel(24, 36, (l, t) => sleeve(sign, t, l, side), reverse, (l, t) => [t * 16, l * 12]);
    printPattern(arm, 24, 36, (l, t) => sleevePoint(side, sign, l, armholeT(t)));
    outer.push(arm);
    facings.push(panel(4, 36, (l, t) => {
      const p = sleeve(sign, t, 1 - 0.13 * l, side);
      p.z *= 1 - 0.04 * l; p.x -= sign * 0.10 * l; return p;
    }, !reverse, plain));
    seam(t => sleeve(sign, t, 0, side), 0.064);
    for (const l of [0.898, 0.922]) seam(t => sleeve(sign, t, l, side), 0.038);
  }
  part(side + "_jersey", outer);
}
// Separate print coordinates meet at the shoulders and side seams. Average
// coincident exterior normals across those UV splits to keep the cotton round.
const normals = new Map<string, Vector3>();
const jersey = model.children.filter((m): m is Mesh => m instanceof Mesh && m.name.endsWith("_jersey"));
for (const pass of ["collect", "apply"]) {
  for (const mesh of jersey) {
    const { position, normal } = mesh.geometry.attributes;
    const p = new Vector3(), n = new Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const key = [p.x, p.y, p.z].map(v => Math.round(v * 100000)).join("/");
      if (pass === "collect") {
        const sum = normals.get(key) ?? new Vector3();
        normals.set(key, sum.add(n.fromBufferAttribute(normal, i)));
      } else {
        n.copy(normals.get(key)!).normalize();
        normal.setXYZ(i, n.x, n.y, n.z);
      }
    }
  }
}
part("inside", facings);
part("stitching", seams);

// GLTFExporter uses the browser FileReader interface for binary output.
class BlobReader {
  result?: ArrayBuffer;
  onloadend?: () => void;
  async readAsArrayBuffer(blob: Blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
}
Object.assign(globalThis, { FileReader: BlobReader });
async function bake() {
  bakeGarmentShadows(model);
  const data = await new GLTFExporter().parseAsync(model, { binary: true });
  await writeFile("public/models/classic-tee-worn.glb", Buffer.from(data as ArrayBuffer));
}
void bake();
