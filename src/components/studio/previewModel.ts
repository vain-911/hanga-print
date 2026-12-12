import { CanvasTexture, LinearFilter, Mesh, MeshPhysicalMaterial, SRGBColorSpace, type BufferGeometry, type Group, type MeshPhysicalMaterialParameters } from "three";
import type { PrintArea } from "@/db/schema";

export type PrintSide = PrintArea["side"];
export type DragMode = "move" | "resize" | "rotate";
export type PreviewProduct = "mug" | "tee";
export type PrintPoint = { side: PrintSide; x: number; y: number };
export type FindArtwork = (point: PrintPoint) => {
  select: () => void;
  finish: () => void;
  move: (point: PrintPoint) => void;
} | undefined;

export type PreviewModel = {
  group: Group;
  guides?: Group;
  setColor: (color: string) => void;
  surfaces: Partial<Record<PrintSide, ReturnType<typeof createArtworkSurface>>>;
};

export function createArtworkSurface(geometry: BufferGeometry, options: MeshPhysicalMaterialParameters, padding = 0) {
  const backing = document.createElement("canvas");
  const texture = new CanvasTexture(backing);
  texture.colorSpace = SRGBColorSpace;
  if (padding) {
    // The garment's UVs extend beyond the print rectangle. Its transparent
    // border clamps those UVs to clear pixels, including at glancing angles.
    backing.width = backing.height = 1024;
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
  }
  const material = new MeshPhysicalMaterial({ ...options, map: texture, transparent: true, depthWrite: false });
  const mesh = new Mesh(geometry, material);
  mesh.visible = false;
  return {
    mesh,
    texture,
    printPoint(u: number, v: number) {
      const inset = padding / backing.width;
      const span = 1 - 2 * inset;
      return { x: (u - inset) / span, y: (1 - v - inset) / span };
    },
    setImage(image: HTMLCanvasElement | null) {
      mesh.visible = image !== null;
      if (!image) return;
      if (padding) {
        const ctx = backing.getContext("2d")!;
        ctx.clearRect(0, 0, backing.width, backing.height);
        ctx.drawImage(image, padding, padding, backing.width - 2 * padding, backing.height - 2 * padding);
      } else {
        texture.image = image;
      }
      texture.needsUpdate = true;
    },
  };
}
