import { CubicBezierCurve3, CurvePath, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, TubeGeometry, Vector2, Vector3 } from "three";
import type { PrintArea } from "@/db/schema";
import { createArtworkSurface, type PreviewModel } from "./previewModel";

// Dimensions in centimetres, estimated from the catalogue's 11 oz mug.
const RADIUS = 4.1;
const BASE = -4.75;

export function createMugModel(areas: PrintArea[]): PreviewModel {
  const area = areas.find(({ side }) => side === "front")!;
  const { widthCm, heightCm } = area;
  const mug = new Group();
  const glaze = new MeshPhysicalMaterial({ roughness: 0.26, clearcoat: 0.65, clearcoatRoughness: 0.24 });
  const profile = [
    [0, BASE + 0.14], [3.25, BASE + 0.14], [3.42, BASE], [3.62, BASE],
    [3.9, -4.64], [4.05, -4.42], [RADIUS, -4.08], [RADIUS, 4.24],
    [4.09, 4.52], [4.02, 4.66], [3.91, 4.72], [3.8, 4.66],
    [3.74, 4.54], [3.71, 4.23], [3.68, -3.55], [3.6, -3.81],
    [3.42, -3.96], [3.15, -4.04], [0, -4.04],
  ];
  const body = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 96);
  mug.add(new Mesh(body, glaze));

  const handlePath = new CurvePath<Vector3>();
  const handleTop = new Vector3(4.01, 2.7, 0);
  const handleOutside = new Vector3(6.72, 0.6, 0);
  handlePath.add(new CubicBezierCurve3(handleTop, new Vector3(5.65, 3.51, 0), new Vector3(6.77, 2.62, 0), handleOutside));
  handlePath.add(new CubicBezierCurve3(handleOutside, new Vector3(6.64, -1.05, 0), new Vector3(5.16, -2.05, 0), new Vector3(4.02, -2.4, 0)));
  const handle = new TubeGeometry(handlePath, 48, 0.55, 16);
  handle.scale(1, 1, 0.88);
  mug.add(new Mesh(handle, glaze));

  // The template is cut from the outside wall. Its width follows the arc,
  // and its UVs read left to right with the handle to the right of the print.
  const halfArc = widthCm / (2 * RADIUS);
  const print = new LatheGeometry([
    new Vector2(RADIUS + 0.012, 0.1 - heightCm / 2),
    new Vector2(RADIUS + 0.012, 0.1 + heightCm / 2),
  ], 96, -halfArc, 2 * halfArc);
  const front = createArtworkSurface(print, { roughness: 0.35, clearcoat: 0.3 });
  mug.add(front.mesh);
  return { group: mug, surfaces: { front }, setColor: (hex) => glaze.color.set(hex) };
}
