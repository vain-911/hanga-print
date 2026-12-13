import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, LinearFilter,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { PrintArea } from "@/db/schema";
import { teeOutlines } from "../../lib/teePanels";
import { createArtworkSurface, type PreviewModel } from "./previewModel";

const PADDING = 4;

export async function loadTeeTemplate(signal: AbortSignal) {
  const [response, { GLTFLoader }] = await Promise.all([
    fetch("/models/classic-tee-worn.glb", { signal }), import("three/addons/loaders/GLTFLoader.js"),
  ]);
  if (!response.ok) throw new Error("Tee model unavailable");
  return (await new GLTFLoader().parseAsync(await response.arrayBuffer(), "")).scene;
}

export function createTeeModel(template: Group, areas: PrintArea[], redraw: () => void): PreviewModel {
  const group = new Group(), guides = new Group(), loader = new TextureLoader();
  guides.visible = false;
  group.add(guides);
  const knit = loader.load("/mockups/fabric/jersey-knit.png", redraw);
  const yarn = loader.load("/mockups/fabric/jersey-yarn.png", redraw);
  yarn.colorSpace = SRGBColorSpace;
  for (const texture of [knit, yarn]) {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.channel = 1;
    texture.anisotropy = 4;
  }
  const cotton = new MeshPhysicalMaterial({
    side: DoubleSide, vertexColors: true, map: yarn, bumpMap: knit, bumpScale: 0.010,
    roughness: 0.92, specularIntensity: 0.16, sheen: 0.32, sheenRoughness: 0.94,
  });
  // Direct light reaches the outside of the jersey. Its inner face receives
  // bounced light through the cuffs, neck and hem.
  const shadeInside = (shader: { fragmentShader: string }) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>",
      "#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb *= 0.64;");
  };
  cotton.onBeforeCompile = shadeInside;
  const rib = cotton.clone();
  rib.onBeforeCompile = shadeInside;
  rib.bumpScale = 0.022;
  const facing = new MeshPhysicalMaterial({ side: DoubleSide, vertexColors: true, roughness: 1 });
  const thread = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.94, specularIntensity: 0.14 });
  const surfaces: PreviewModel["surfaces"] = {};

  function addPiece(name: string, material: MeshPhysicalMaterial) {
    const source = template.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing tee panel: " + name);
    const geometry = source.geometry.clone() as BufferGeometry;
    geometry.scale(100, 100, 100); // glTF metres to studio centimetres
    group.add(new Mesh(geometry, material));
    return geometry;
  }
  addPiece("inside", facing);
  addPiece("stitching", thread);
  for (const side of ["front", "back"] as const) {
    const pieces = [addPiece(side + "_jersey", cotton), addPiece(side + "_rib", rib)];
    const area = areas.find(a => a.side === side);
    if (!area) continue;
    const print = mergeGeometries(pieces);
    // TEXCOORD_0 stores positions on the original 800 px editor pattern.
    // Use the same padded print rectangle for drawing ink and pointer hit tests.
    const pattern = print.getAttribute("uv"), coords = [];
    const inset = PADDING / 1024;
    for (let i = 0; i < pattern.count; i++) {
      const x = (800 * pattern.getX(i) - area.rect.x) / area.rect.w;
      const y = (800 * pattern.getY(i) - area.rect.y) / area.rect.h;
      coords.push(inset + (1 - 2 * inset) * x, 1 - inset - (1 - 2 * inset) * y);
    }
    print.setAttribute("uv", new Float32BufferAttribute(coords, 2));
    const surface = createArtworkSurface(print, {
      vertexColors: true, roughness: 0.91, specularIntensity: 0.18, bumpMap: knit, bumpScale: 0.008,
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


  const white = new Color(0xffffff);
  return { group, surfaces, guides, setColor(hex) {
    cotton.color.set(hex);
    cotton.sheenColor.copy(cotton.color).lerp(white, 0.12);
    rib.color.copy(cotton.color).multiplyScalar(0.94);
    rib.sheenColor.copy(cotton.sheenColor);
    facing.color.copy(cotton.color).multiplyScalar(0.68);
    thread.color.copy(cotton.color).multiplyScalar(0.84);
  } };
}
