import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Group, LinearFilter,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, TubeGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ARMHOLE, NECK, collarPoint, sleevePoint, torsoPoint, teeOutlines } from "@/lib/teePanels";
import type { PrintArea } from "@/db/schema";
import { createArtworkSurface, type PreviewModel, type PrintSide } from "./previewModel";

// Centimetres in garment space. Both sleeves start on the body's armhole curve.
const PADDING = 4;
const PI = Math.PI;
type Point = (u: number, v: number) => Vector3;
type PhotoUV = (u: number, v: number) => [number, number];

function panel(columns: number, rows: number, point: Point, photo: PhotoUV, reverse: boolean) {
  const positions = [], photoUV = [], knitUV = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const u = col / columns, v = row / rows;
      const p = point(u, v);
      const [x, y] = photo(u, v);
      positions.push(p.x, p.y, p.z);
      photoUV.push(x / 500, 1 - y / 500);
      knitUV.push(p.x / 1.8, p.y / 1.8);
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

function torso(u: number, h: number, side: PrintSide) {
  const front = side === "front", edge = Math.abs(u);
  const arch = Math.sqrt(Math.max(0, 1 - u * u));
  const neck = Math.sqrt(Math.max(0, 1 - (u / NECK) ** 2));
  const arm = Math.max(0, (h - ARMHOLE) / (1 - ARMHOLE));
  const sideDrape = 0.32 * Math.sin(9 * h + u) * (1 - h) ** 2;
  const width = 23.6 + sideDrape - 0.85 * Math.sin(PI * h) - 3.1 * Math.sin(arm * PI * 0.72);
  const shoulder = 33.2 - 5.6 * Math.max(0, (edge - NECK) / (1 - NECK));
  const hem = -34 + 0.8 * edge ** 2 + 0.42 * Math.sin(u * 6 + 0.2) + 0.26 * Math.cos(u * 13);
  const y = hem + (shoulder - (front ? 7.2 : 2.2) * neck - hem) * h;
  // Folds radiate from the armholes and hang more loosely toward the hem.
  const lower = (1 - h) ** 1.4;
  const folds = lower * (0.88 * Math.sin(18 * u + 4 * h + 0.4 * Math.sin(5 * h)) + 0.46 * Math.sin(29 * u - 6 * h))
    + Math.exp(-((edge - 0.76) ** 2) / 0.048) * Math.sin(20 * h + edge * 9 + u) * 1.3
    + 0.5 * Math.sin(8 * u - 5 * h) * Math.sin(PI * h);
  const shoulderRound = Math.sqrt(Math.max(0, 1 - h ** 7));
  const chest = (6.4 + 1.65 * Math.sin(PI * h) + folds) * shoulderRound * arch;
  const z = chest + neck * h ** 7 * (front ? 4.8 : 3.9) + edge ** 5 * 4.4 * Math.sin(PI * arm);
  return new Vector3(u * width, y, z * (front ? 1 : -0.89));
}

function sleeve(sign: number, t: number, length: number, side: PrintSide) {
  const root = torso(sign, ARMHOLE + t * (1 - ARMHOLE), side);
  const arc = -Math.cos(t * PI);
  const cuff = new Vector3(sign * (31.5 + 3.6 * arc), 9.0 + 6.6 * arc + sign * 0.48,
    Math.sin(PI * t) * (side === "front" ? 3.8 : -3.5));
  const p = root.lerp(cuff, length);
  p.z += (side === "front" ? 1 : -1) * Math.sin(PI * t) * Math.sin(PI * length)
    * (0.75 + 0.85 * Math.sin(12 * t - 3 * length + sign * 0.45));
  return p;
}

// Interior landmarks on each catalogue photograph, measured on a 500 px square.
function bodyPhoto(u: number, h: number, back: boolean): [number, number] {
  const edge = Math.abs(u);
  const neck = Math.sqrt(Math.max(0, 1 - (u / NECK) ** 2));
  const arm = Math.max(0, (h - ARMHOLE) / (1 - ARMHOLE));
  const width = back ? 141 : 116;
  const top = (back ? 31 : 87) + (back ? 39 : 23) * Math.max(0, (edge - NECK) / (1 - NECK))
    + neck * (back ? 17 : 46);
  const bottom = back ? 469 : 417;
  return [250 + (back ? -u : u) * (width - 8 * Math.sin(PI * arm)), bottom + (top - bottom) * h];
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
  const guides = new Group();
  guides.visible = false;
  group.add(guides);
  const innerCuff = new MeshPhysicalMaterial({ roughness: 1, side: DoubleSide });
  const trim = new MeshPhysicalMaterial({ side: DoubleSide, roughness: 0.97 });
  const fabrics: MeshPhysicalMaterial[] = [];
  const surfaces: PreviewModel["surfaces"] = {};

  for (const side of ["front", "back"] as const) {
    const back = side === "back";
    const area = areas.find(entry => entry.side === side);
    const printPanels: BufferGeometry[] = [];
    function addPanel(columns: number, rows: number, point: Point, photo: PhotoUV, reverse: boolean,
      material: MeshPhysicalMaterial, artworkPoint: PhotoUV) {
      const geometry = panel(columns, rows, point, photo, reverse);
      group.add(new Mesh(geometry, material));
      if (!area) return;
      const ink = geometry.clone();
      const uv = [];
      const { x, y, w, h } = area.rect;
      const inset = PADDING / 1024;
      for (let row = 0; row <= rows; row++) {
        for (let col = 0; col <= columns; col++) {
          const [px, py] = artworkPoint(col / columns, row / rows);
          uv.push(inset + (1 - 2 * inset) * (px - x) / w, 1 - inset - (1 - 2 * inset) * (py - y) / h);
        }
      }
      ink.setAttribute("uv", new Float32BufferAttribute(uv, 2));
      printPanels.push(ink);
    }
    const detail = loader.load(`/mockups/fabric/jersey-${side}.webp`, redraw);
    detail.channel = 2;
    // Use catalogue folds as gentle occlusion shared by the cotton and printed ink.
    const clothDetail = { aoMap: detail, aoMapIntensity: 0.55, bumpMap: knit, bumpScale: 0.011 };
    const fabric = new MeshPhysicalMaterial({
      side: DoubleSide, ...clothDetail,
      roughness: 0.98, specularIntensity: 0.28,
    });
    fabrics.push(fabric);
    const span = (u: number) => {
      const t = 2 * u - 1;
      if (Math.abs(t) <= 0.375) return NECK * Math.sin(t / 0.375 * PI / 2);
      const shoulder = (Math.abs(t) - 0.375) / 0.625;
      return Math.sign(t) * (NECK + (1 - NECK) * Math.sin(shoulder * PI / 2));
    };
    addPanel(96, 75, (u, h) => torso(span(u), h, side), (u, h) => bodyPhoto(span(u), h, back),
      back, fabric, (u, h) => torsoPoint(side, span(u), h));

    // A ribbed neckband runs inward from the open neckline on both faces.
    const collar = (u: number, v: number) => {
      const angle = (u - 0.5) * PI;
      const p = torso(NECK * Math.sin(angle), 1, side);
      p.x *= 1 - 0.13 * v;
      p.y += v * (0.28 + (back ? 1.1 : 1.65) * Math.cos(angle));
      p.z *= 1 - 0.19 * v;
      const ribs = 0.035 * Math.cos(2 * PI * u * 52) * Math.sin(PI * v);
      p.z += (back ? -1 : 1) * ribs * Math.cos(angle);
      return p;
    };
    addPanel(208, 6, collar, () => [250, 250], back, trim, (u, v) => collarPoint(side, u, v));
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
      addPanel(36, 42, (l, t) => sleeve(sign, t, l, side), sleevePhoto, back !== (sign < 0),
        fabric, (l, t) => sleevePoint(side, sign, l, t));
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
      roughness: 0.95, specularIntensity: 0.34, ...clothDetail,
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
    fabrics.forEach(material => material.color.set(hex));
    innerCuff.color.set(hex).multiplyScalar(0.58);
    trim.color.set(hex).multiplyScalar(0.88);
  } };
}
