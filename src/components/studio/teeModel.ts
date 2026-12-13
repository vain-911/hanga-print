import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Group, LinearFilter,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, TubeGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ARMHOLE, NECK, chestArtworkPoint, collarPoint, sleevePoint, torsoPoint, teeOutlines } from "../../lib/teePanels";
import type { PrintArea } from "@/db/schema";
import { createArtworkSurface, type PreviewModel, type PrintSide } from "./previewModel";

// Centimetres in garment space. Both sleeves start on the body's armhole curve.
const PADDING = 4;
const PI = Math.PI;
type Point = (u: number, v: number) => Vector3;
type PhotoUV = (u: number, v: number) => [number, number];

// Knit repeats in centimetres along the grain of each cut piece.
type Grain = (u: number, v: number, p: Vector3) => [number, number];
const bodyGrain: Grain = (_u, _v, p) => [p.x, p.y];
const sleeveGrain: Grain = (length, t) => [t * 19, length * 14];

function panel(columns: number, rows: number, point: Point, photo: PhotoUV, reverse: boolean, grain: Grain = bodyGrain) {
  const positions = [], photoUV = [], knitUV = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const u = col / columns, v = row / rows;
      const p = point(u, v);
      const [x, y] = photo(u, v);
      positions.push(p.x, p.y, p.z);
      photoUV.push(x / 500, 1 - y / 500);
      const [crosswise, lengthwise] = grain(u, v, p);
      knitUV.push(crosswise / 1.25, lengthwise / 1.25);
      if (col === columns || row === rows) continue;
      const a = row * (columns + 1) + col, b = a + columns + 1;
      if (reverse) indices.push(a, b, a + 1, a + 1, b, b + 1);
      else indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv2", new Float32BufferAttribute(photoUV, 2));
  geometry.setAttribute("uv1", new Float32BufferAttribute(knitUV, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Fabric drawn up by the armhole falls slightly lower between the supporting
// folds. Apply this displacement after binding the flat artwork to the cloth.
function verticalDrape(u: number, h: number) {
  return 0.22 * Math.sin(PI * h) * (1 - u * u) *
    (0.62 * Math.sin(7 * u - 2 * h) + 0.38 * Math.cos(12 * u + 2 * h));
}

function torso(u: number, h: number, side: PrintSide) {
  const front = side === "front", edge = Math.abs(u);
  const arch = Math.sqrt(Math.max(0, 1 - u * u));
  const neck = Math.sqrt(Math.max(0, 1 - (u / NECK) ** 2));
  const arm = Math.max(0, (h - ARMHOLE) / (1 - ARMHOLE));
  // The cut hangs from the shoulders. Ease and gravity open the hem, while the
  // fabric pulls inward above the waist and gathers diagonally below each pit.
  const lower = (1 - h) ** 1.3;
  const sideDrape = lower * (0.55 * Math.sin(8 * h + u) + 0.36 * Math.sin(17 * h - u));
  const width = 23.8 + sideDrape - 1.15 * Math.sin(PI * h) - 3.05 * Math.sin(arm * PI * 0.72);
  const shoulder = 33.2 - 5.4 * Math.max(0, (edge - NECK) / (1 - NECK)) - 0.35 * u;
  const hem = -34 + 0.85 * edge ** 2 + 0.48 * Math.sin(6 * u + 0.2)
    + 0.38 * Math.cos(12 * u - 0.6) + (front ? 0.48 : -0.35) * arch;
  const neckline = Math.max(0, (h - 0.76) / 0.24);
  const y = hem + (33.2 - hem) * h + (shoulder - 33.2) * h ** 5
    - (front ? 7.2 : 2.2) * neck * neckline ** 2;
  // Rounded fold ridges grade into narrower troughs. Their centre lines drift
  // as they descend, with most of the surplus cloth near the side seams.
  const ridge = (distance: number, breadth: number) => Math.exp(-((distance / breadth) ** 2));
  const grain = u + 0.065 * Math.sin(4.4 * h + u) + (front ? 0 : 0.07);
  const hanging = 1.75 * ridge(grain + 0.62, 0.13) - 1.25 * ridge(grain + 0.46, 0.063)
    + 1.05 * ridge(grain + 0.12, 0.18) - 1.1 * ridge(grain - 0.18, 0.085)
    + 1.7 * ridge(grain - 0.52, 0.12) - 1.35 * ridge(grain - 0.67, 0.067);
  const pull = h - (0.39 + edge * 0.24 + 0.045 * u);
  const gathers = ridge(edge - 0.79, 0.25) * (1.35 * ridge(pull, 0.045)
    - 0.92 * ridge(pull + 0.065, 0.028) + 0.68 * ridge(pull + 0.18, 0.05));
  const folds = (0.12 + lower) * hanging + gathers + 0.42 * Math.sin(7 * u - 5 * h) * Math.sin(PI * h);
  const shoulderRound = Math.sqrt(Math.max(0, 1 - h ** 8));
  const chest = (5.8 + 2.35 * Math.sin(PI * h) + folds) * shoulderRound * arch;
  const z = chest + neck * neckline ** 3 * (front ? 4.8 : 3.9) + edge ** 5 * 4.4 * Math.sin(PI * arm);
  return new Vector3(u * width, y + verticalDrape(u, h), z * (front ? 1 : -0.89));
}

function sleeve(sign: number, t: number, length: number, side: PrintSide) {
  const root = torso(sign, ARMHOLE + t * (1 - ARMHOLE), side);
  const arc = -Math.cos(t * PI);
  const opening = Math.sin(PI * t);
  const face = side === "front" ? 1 : -1;
  const cuff = new Vector3(sign * (30.9 + 3.05 * arc), 9.2 + 6.45 * arc + sign * 0.45,
    opening * (face * 4.05 + 0.55 * arc) - 0.65 * arc);
  const p = root.lerp(cuff, length);
  const cap = Math.sin(PI * length);
  p.x += sign * cap * (0.28 + 0.65 * t);
  p.y += cap * (0.28 + 0.7 * t) - 0.48 * opening * length;
  p.z += face * opening * cap * (1.35 + 0.85 * Math.sin(10 * t - 3.2 * length + sign * 0.45));
  return p;
}

// Interior landmarks on each catalogue photograph, measured on a 500 px square.
function bodyPhoto(u: number, h: number, back: boolean): [number, number] {
  const [x, y] = torsoPoint(back ? "back" : "front", u, h);
  // Sample just inside the photographed seams to exclude the flat-lay backdrop.
  return [250 + (x - 400) * 0.595, 220 + (y * 0.625 - 220) * 0.97];
}

function seam(group: Group, material: MeshPhysicalMaterial, path: (t: number) => Vector3, radius: number) {
  const points = Array.from({ length: 65 }, (_, i) => path(i / 64));
  group.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 72, radius, 5, false), material));
}

export function createTeeModel(areas: PrintArea[], redraw: () => void): PreviewModel {
  const group = new Group(), loader = new TextureLoader();
  const knit = loader.load("/mockups/fabric/jersey-knit.png", redraw);
  knit.wrapS = knit.wrapT = RepeatWrapping;
  knit.channel = 1;
  const yarn = loader.load("/mockups/fabric/jersey-yarn.png", redraw);
  yarn.wrapS = yarn.wrapT = RepeatWrapping;
  yarn.colorSpace = SRGBColorSpace;
  yarn.channel = 1;
  const guides = new Group();
  guides.visible = false;
  group.add(guides);
  const innerCuff = new MeshPhysicalMaterial({ roughness: 1, side: DoubleSide });
  const trim = new MeshPhysicalMaterial({ side: DoubleSide, roughness: 0.97 });
  const whiteFiber = new Color(0xffffff);
  const fabrics: MeshPhysicalMaterial[] = [];
  const surfaces: PreviewModel["surfaces"] = {};

  for (const side of ["front", "back"] as const) {
    const back = side === "back";
    const area = areas.find(entry => entry.side === side);
    const printPanels: BufferGeometry[] = [];
    function addPanel(columns: number, rows: number, geometry: BufferGeometry, material: MeshPhysicalMaterial,
      artworkPoint: (u: number, v: number, area: PrintArea, index: number) => [number, number]) {
      group.add(new Mesh(geometry, material));
      if (!area) return;
      const ink = geometry.clone();
      const uv = [];
      const { x, y, w, h } = area.rect;
      const inset = PADDING / 1024;
      for (let row = 0; row <= rows; row++) {
        for (let col = 0; col <= columns; col++) {
          const [px, py] = artworkPoint(col / columns, row / rows, area, row * (columns + 1) + col);
          uv.push(inset + (1 - 2 * inset) * (px - x) / w, 1 - inset - (1 - 2 * inset) * (py - y) / h);
        }
      }
      ink.setAttribute("uv", new Float32BufferAttribute(uv, 2));
      printPanels.push(ink);
    }
    const detail = loader.load(`/mockups/fabric/jersey-${side}.webp`, redraw);
    detail.channel = 2;
    // Use catalogue folds as gentle occlusion shared by the cotton and printed ink.
    const clothDetail = { aoMap: detail, aoMapIntensity: 1.65, bumpMap: knit, bumpScale: 0.022 };
    const fabric = new MeshPhysicalMaterial({
      side: DoubleSide, ...clothDetail, map: yarn,
      roughness: 0.93, specularIntensity: 0.14, sheen: 0.22, sheenRoughness: 0.90,
    });
    fabrics.push(fabric);
    const span = (u: number) => {
      const t = 2 * u - 1;
      if (Math.abs(t) <= 0.375) return NECK * Math.sin(t / 0.375 * PI / 2);
      const shoulder = (Math.abs(t) - 0.375) / 0.625;
      return Math.sign(t) * (NECK + (1 - NECK) * Math.sin(shoulder * PI / 2));
    };
    const columns = 96, rows = 75;
    const body = panel(columns, rows, (u, h) => torso(span(u), h, side),
      (u, h) => bodyPhoto(span(u), h, back), back);
    const positions = body.getAttribute("position");
    // Measure each row around the draped cross-section. A logo crossing a
    // ridge uses the length of fabric over it, including the depth change.
    const acrossCloth = new Float32Array(positions.count);
    for (let row = 0; row <= rows; row++) {
      const center = row * (columns + 1) + columns / 2;
      for (const direction of [-1, 1]) {
        for (let step = 1; step <= columns / 2; step++) {
          const i = center + step * direction, prev = i - direction;
          const length = Math.hypot(positions.getX(i) - positions.getX(prev), positions.getZ(i) - positions.getZ(prev));
          acrossCloth[i] = acrossCloth[prev] + direction * length;
        }
      }
    }
    addPanel(columns, rows, body, fabric, (u, h, area, i) => {
      const across = span(u);
      return chestArtworkPoint(area, across, h, { x: acrossCloth[i], y: positions.getY(i) - verticalDrape(across, h) });
    });

    // A ribbed neckband runs inward from the open neckline on both faces.
    const collar = (u: number, v: number) => {
      const angle = (u - 0.5) * PI;
      const p = torso(NECK * Math.sin(angle), 1, side);
      p.x *= 1 - 0.13 * v;
      p.y += v * (0.28 + (back ? 1.1 : 1.65) * Math.cos(angle));
      p.z *= 1 - 0.19 * v;
      p.z += (back ? -1 : 1) * 0.23 * Math.sin(PI * v) * Math.cos(angle);
      const ribs = 0.035 * Math.cos(2 * PI * u * 52) * Math.sin(PI * v);
      p.z += (back ? -1 : 1) * ribs * Math.cos(angle);
      return p;
    };
    addPanel(208, 6, panel(208, 6, collar, () => [250, 250], back), trim, (u, v) => collarPoint(side, u, v));
    seam(group, trim, (u) => collar(u, 1), 0.095);
    seam(group, trim, (u) => collar(u, 0), 0.065);
    for (const height of [0.018, 0.023]) seam(group, trim, u => torso(span(u), height, side), 0.048);

    for (const sign of [-1, 1]) {
      const sleevePhoto: PhotoUV = (length, t) => {
        const [x, y] = bodyPhoto(sign, ARMHOLE + t * (1 - ARMHOLE), back);
        // Use the intact right sleeve of the front flat lay for both cuffs.
        const outward = back ? -sign : 1;
        const rootX = back ? x : 250 + Math.abs(x - 250);
        const endX = 250 + outward * ((back ? 151 : 149) + (back ? 65 : 36) * t);
        const endY = (back ? 224 : 219) - (back ? 72 : 57) * t;
        return [rootX + length * (endX - rootX), y + length * (endY - y)];
      };
      addPanel(36, 42, panel(36, 42, (l, t) => sleeve(sign, t, l, side), sleevePhoto, back !== (sign < 0), sleeveGrain),
        fabric, (l, t) => sleevePoint(side, sign, l, t));
      // The set-in seam follows the boundary shared with the printable torso.
      seam(group, trim, t => sleeve(sign, t, 0.012, side), 0.045);
      // A turned-in cuff has thickness and a darker inner face at oblique angles.
      group.add(new Mesh(panel(6, 42, (l, t) => {
        const p = sleeve(sign, t, 1 - 0.13 * l, side);
        p.z *= 1 - 0.09 * Math.sin(l * PI / 2);
        p.y += 0.12 * Math.cos(PI * t) * l;
        return p;
      }, sleevePhoto, back === (sign < 0)), innerCuff));
      seam(group, trim, t => sleeve(sign, t, 0.92, side), 0.058);
      seam(group, trim, t => sleeve(sign, t, 0.945, side), 0.048);
    }
    if (!area) continue;
    const print = mergeGeometries(printPanels);
    printPanels.forEach(geometry => geometry.dispose());
    const surface = createArtworkSurface(print, {
      ...clothDetail, roughness: 0.86, specularIntensity: 0.24, bumpScale: 0.014,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    }, PADDING);
    surfaces[side] = surface;
    group.add(surface.mesh);
    const guideCanvas = document.createElement("canvas");
    guideCanvas.width = guideCanvas.height = 1024;
    const ctx = guideCanvas.getContext("2d")!;
    const { x, y, w, h } = area.rect;
    const textureSpan = 1024 - 2 * PADDING;
    ctx.beginPath();
    teeOutlines[side].forEach((p, index) => {
      const px = PADDING + textureSpan * (p.x - x) / w, py = PADDING + textureSpan * (p.y - y) / h;
      if (!index) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = "#294371";
    ctx.setLineDash([12, 8]);
    ctx.stroke();
    const guideTexture = new CanvasTexture(guideCanvas);
    guideTexture.colorSpace = SRGBColorSpace;
    guideTexture.minFilter = LinearFilter;
    const guide = new Mesh(print, new MeshBasicMaterial({ map: guideTexture, transparent: true,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }));
    guide.renderOrder = 3;
    guides.add(guide);
  }

  return { group, surfaces, guides, setColor(hex) {
    fabrics.forEach(material => {
      material.color.set(hex);
      material.sheenColor.copy(material.color).lerp(whiteFiber, 0.18);
    });
    innerCuff.color.set(hex).multiplyScalar(0.58);
    trim.color.set(hex).multiplyScalar(0.81);
  } };
}
