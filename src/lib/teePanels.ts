import type { PrintArea } from "@/db/schema";

type Side = PrintArea["side"];
type XY = [number, number];

// Landmarks on the 800px front and back flat lays. The armhole is shared by
// the torso and sleeve so artwork coordinates stay continuous across the seam.
export const ARMHOLE = 0.64;
export const NECK = 0.35;
const layouts = {
  front: { hem: 673, waist: 194, pit: [194, 355], shoulder: [182, 178], neck: [54, 128], dip: 77, cuffLow: [242, 362], cuffHigh: [306, 260] },
  back: { hem: 757, waist: 233, pit: [228, 366], shoulder: [224, 111], neck: [78, 42], dip: 36, cuffLow: [261, 368], cuffHigh: [357, 250] },
} as const;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function torsoPoint(side: Side, u: number, h: number): XY {
  const p = layouts[side];
  const edge = Math.abs(u);
  const neck = Math.sqrt(Math.max(0, 1 - (edge / NECK) ** 2));
  const topX = edge <= NECK ? p.neck[0] * edge / NECK : mix(p.neck[0], p.shoulder[0], (edge - NECK) / (1 - NECK));
  const topY = edge <= NECK ? p.neck[1] + p.dip * neck : mix(p.neck[1], p.shoulder[1], (edge - NECK) / (1 - NECK));
  const t = (h - ARMHOLE) / (1 - ARMHOLE);
  const x = h <= ARMHOLE ? edge * mix(p.waist, p.pit[0], h / ARMHOLE) : mix(edge * p.pit[0], topX, t);
  const y = h <= ARMHOLE ? mix(p.hem, p.pit[1], h / ARMHOLE) : mix(p.pit[1], topY, t);
  return [400 + Math.sign(u) * (side === "back" ? -x : x), y];
}

// At the chest, one centimetre in the editable pattern maps to one garment
// centimetre. Ease back into the photographed pattern at sewn boundaries so a
// single layer can continue onto a sleeve and old flat layouts remain valid.
const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function chestArtworkPoint(area: PrintArea, u: number, h: number, point: { x: number; y: number }): XY {
  const flat = torsoPoint(area.side, u, h);
  const interior = smooth(0, 0.30, h) * (1 - smooth(0.55, 1, Math.abs(u)));
  const x = 400 + (area.side === "back" ? -point.x : point.x) * area.rect.w / area.widthCm;
  // The back photograph fills more of its frame than the front. Register its
  // chest independently so the standard back print fits below the neckband.
  const chestRow = area.side === "front" ? layouts.front.pit[1] : 309;
  const y = chestRow - (point.y - 7) * area.rect.h / area.heightCm;
  const py = mix(flat[1], y, interior * (1 - smooth(0.81, 1, h)));
  const neckEnd = area.side === "front" ? 206 : 156;
  const hem = layouts[area.side].hem;
  const widthBlend = smooth(neckEnd, neckEnd + 62, py) * (1 - smooth(hem - 100, hem, py))
    * (1 - smooth(0.55, 1, Math.abs(u)));
  return [mix(flat[0], x, widthBlend), py];
}

export function sleevePoint(side: Side, sign: number, length: number, t: number): XY {
  const p = layouts[side];
  const [x, y] = torsoPoint(side, sign, ARMHOLE + t * (1 - ARMHOLE));
  const cuffX = 400 + sign * (side === "back" ? -1 : 1) * mix(p.cuffLow[0], p.cuffHigh[0], t);
  return [mix(x, cuffX, length), mix(y, mix(p.cuffLow[1], p.cuffHigh[1], t), length)];
}

export function collarPoint(side: Side, u: number, v: number): XY {
  const angle = (u - 0.5) * Math.PI;
  const [x, y] = torsoPoint(side, NECK * Math.sin(angle), 1);
  return [400 + (x - 400) * (1 - 0.13 * v), y - (side === "front" ? 32 : 17) * Math.cos(angle) * v];
}

function outline(side: Side) {
  const points: XY[] = [torsoPoint(side, -1, 0)];
  for (const sign of [-1, 1]) {
    const arm = [torsoPoint(side, sign, ARMHOLE), sleevePoint(side, sign, 1, 0),
      sleevePoint(side, sign, 1, 1), torsoPoint(side, sign, 1), torsoPoint(side, sign * NECK, 1)];
    if (sign === -1) {
      points.push(...arm);
      for (let i = 0; i <= 40; i++) points.push(collarPoint(side, i / 40, 1));
    } else points.push(...arm.reverse());
  }
  points.push(torsoPoint(side, 1, 0));
  return points.map(([x, y]) => ({ x, y }));
}
export const teeOutlines = { front: outline("front"), back: outline("back") };

export function onTee(side: Side, point: { x: number; y: number }) {
  const polygon = teeOutlines[side];
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.y > point.y) !== (b.y > point.y) &&
        point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function fullTeeArea(area: PrintArea): PrintArea {
  const points = teeOutlines[area.side];
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  const w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  // Keep the catalogue's calibrated pixels/cm and all saved Fabric positions.
  return { ...area, rect: { x, y, w, h }, widthCm: w * area.widthCm / area.rect.w, heightCm: h * area.heightCm / area.rect.h };
}
