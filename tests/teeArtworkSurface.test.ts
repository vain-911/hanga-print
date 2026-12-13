import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BufferAttribute, Mesh, Raycaster, Texture, TextureLoader, Vector2, Vector3 } from "three";
import { createTeeModel } from "../src/components/studio/teeModel";
import { fullTeeArea } from "../src/lib/teePanels";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const template = readFile("public/models/classic-tee-worn.glb").then(async file =>
  (await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, "")).scene);

it("STUDIO-05: the baked Classic Tee has a hollow neck and a worn chest profile", async () => {
  const shell: Mesh[] = [];
  (await template).traverse(piece => { if (piece instanceof Mesh) shell.push(piece); });
  const throughNeck = new Raycaster(new Vector3(0, 0.5, 0), new Vector3(0, -1, 0));
  expect(throughNeck.intersectObjects(shell)).toHaveLength(0);
  const from = (sign: number) => new Raycaster(new Vector3(0, 0.07, sign), new Vector3(0, 0, -sign))
    .intersectObjects(shell)[0].point.z;
  // The asset is in metres. Front and back readings must span an adult chest.
  expect(from(1) - from(-1)).toBeGreaterThan(0.22);
  expect(from(1) - from(-1)).toBeLessThan(0.30);
  for (const side of ["front", "back"]) {
    const cloth = shell.find(piece => piece.name === side + "_jersey")!.geometry.attributes;
    expect(cloth.uv.count).toBe(cloth.position.count);
    expect(cloth.uv1.count).toBe(cloth.position.count);
    expect(cloth.color.count).toBe(cloth.position.count);
  }
});

describe.each(["front", "back"] as const)("%s printed garment", side => {
  it("binds the chest grid to the length of the fabric and keeps the pattern unfolded", async () => {
    vi.spyOn(TextureLoader.prototype, "load").mockImplementation(() => new Texture());
    const pen = { beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, setLineDash() {} };
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen }) });
    const back = side === "back";
    const rect = back ? { x: 292, y: 150, w: 216, h: 278 } : { x: 296, y: 214, w: 214, h: 275 };
    const area = fullTeeArea({ side, label: side, mockup: "", rect, widthCm: 28, heightCm: 36, extraFee: 0 });
    const surface = createTeeModel(await template, [area], () => {}).surfaces[side]!;
    const ray = new Raycaster();
    function sample(x: number, y: number) {
      ray.set(new Vector3(x, y, back ? -50 : 50), new Vector3(0, 0, back ? 1 : -1));
      const hit = ray.intersectObject(surface.mesh)[0];
      const { x: u, y: v } = surface.printPoint(hit.uv!.x, hit.uv!.y);
      return { design: new Vector2(u * area.widthCm, v * area.heightCm), position: hit.point };
    }
    // A square's width is measured over the folds. Its centre can rise or
    // sink with the fabric, within a few millimetres on the relaxed chest.
    for (const height of [2, 7, 12]) {
      for (const direction of [-1, 1]) {
        const center = sample(0, height);
        let last = center, clothLength = 0;
        for (let step = 1; step <= 18; step++) {
          const next = sample(direction * step / 2, height);
          clothLength += last.position.distanceTo(next.position);
          last = next;
        }
        expect(clothLength).toBeGreaterThan(9.02);
        expect(Math.abs(last.design.y - center.design.y)).toBeLessThan(0.38);
        expect(Math.abs(Math.abs(last.design.x - center.design.x) - clothLength)).toBeLessThan(0.09);
      }
    }
    expect(Math.abs(sample(0, 2).design.y - sample(0, 12).design.y - 10)).toBeLessThan(0.12);

    const { index, attributes } = surface.mesh.geometry;
    const uv = attributes.uv;
    if (!(uv instanceof BufferAttribute)) throw new Error("Expected a garment UV buffer");
    const a = new Vector2(), b = new Vector2(), c = new Vector2();
    let smallest = Infinity;
    for (let i = 0; i < index!.count; i += 3) {
      a.fromBufferAttribute(uv, index!.getX(i));
      b.fromBufferAttribute(uv, index!.getX(i + 1));
      c.fromBufferAttribute(uv, index!.getX(i + 2));
      smallest = Math.min(smallest, b.sub(a).cross(c.sub(a)));
    }
    expect(smallest).toBeGreaterThanOrEqual(-1e-9);
  });
});
