import {
  CanvasTexture, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial,
  LinearToneMapping, MeshPhysicalMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace,
  Raycaster, Vector2, Vector3, WebGLRenderer, Texture, type BufferGeometry, type Group,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { PrintArea } from "@/db/schema";
import { createMugModel } from "./mugScene";
import { createTeeLighting } from "./teeLighting";
import { createTeeModel } from "./teeModel";
import { teeBackdrops, type TeeBackdrop } from "./teeBackdrop";

import type { FindArtwork, PreviewProduct, PrintPoint, PrintSide } from "./previewModel";

const stages = {
  mug: { camera: [0.9, 8.8, 31], target: [0.9, -0.2, 0], polar: [Math.PI / 8, Math.PI / 2 + 0.1], shadow: [15, 12, 0.45, -4.78] },
  tee: { camera: [0, 39, 158], target: [0, -0.8, 0], polar: [Math.PI / 3, Math.PI * 0.64], shadow: [65, 25, 0, -36.7] },
} as const;

export function createPreviewScene(canvas: HTMLCanvasElement, kind: PreviewProduct, areas: PrintArea[], findArtwork: FindArtwork, onSpinChange: (active: boolean) => void, teeTemplate: Group | null) {
  if (kind === "tee" && !teeTemplate) throw new Error("Tee template is required");
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = kind === "tee" ? LinearToneMapping : NeutralToneMapping;
  if (kind === "tee") renderer.toneMappingExposure = 0.93;
  const scene = new Scene();
  const stage = stages[kind];
  const camera = new PerspectiveCamera(30, 1, 0.1, 500);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  [controls.minPolarAngle, controls.maxPolarAngle] = stage.polar;
  controls.target.fromArray(stage.target);
  camera.position.fromArray(stage.camera);
  const initialDistance = camera.position.distanceTo(controls.target);
  controls.minDistance = initialDistance * 0.52;
  controls.maxDistance = initialDistance * 1.28;
  controls.update();

  const up = new Vector3(0, 1, 0);
  const turnDuration = 8000;
  let turn: { offset: Vector3; started: number } | null = null;
  function stopSpin() {
    if (!turn) return;
    turn = null;
    onSpinChange(false);
  }

  let frame = 0;
  let hasSize = false;
  const render = () => {
    if (frame || !hasSize) return;
    frame = requestAnimationFrame(now => {
      if (turn) {
        const progress = Math.min(1, (now - turn.started) / turnDuration);
        camera.position.copy(turn.offset);
        if (progress < 1) camera.position.applyAxisAngle(up, progress * 2 * Math.PI);
        camera.position.add(controls.target);
        controls.update();
        if (progress === 1) stopSpin();
      }
      frame = 0;
      renderer.render(scene, camera);
      if (turn) render();
    });
  };
  const environment = kind === "tee" ? createTeeLighting(renderer) : undefined;
  if (environment) {
    scene.environment = environment.texture;
  } else {
    const key = new DirectionalLight("#fff7eb", 2.5);
    key.position.set(-6, 9, 8);
    const rim = new DirectionalLight("#e8efff", 2);
    rim.position.set(6, 7, -5);
    const fill = new HemisphereLight("#ffffff", "#b9b1a9", 1.9);
    scene.add(key, rim, fill);
  }

  const model = teeTemplate && kind === "tee" ? createTeeModel(teeTemplate, areas, render) : createMugModel(areas);
  for (const surface of Object.values(model.surfaces)) {
    surface.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }
  scene.add(model.group);

  const printSurfaces = areas.flatMap(({ side }) => {
    const surface = model.surfaces[side];
    return surface ? [{ side, surface }] : [];
  });
  const printMeshes = printSurfaces.map(({ surface }) => surface.mesh);
  const productMeshes = model.group.children.filter((object) => !printSurfaces.some(({ surface }) => object === surface.mesh));
  const raycaster = new Raycaster();
  const pointer = new Vector2();

  function getPrintPoint(event: PointerEvent): PrintPoint | undefined {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    pointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1, 1 - 2 * (event.clientY - bounds.top) / bounds.height);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(printMeshes, false)[0];
    if (!hit?.uv) return;
    const occluder = raycaster.intersectObjects(productMeshes, false)[0];
    if (occluder && occluder.distance < hit.distance - 0.01) return;
    const { side, surface } = printSurfaces.find(({ surface }) => surface.mesh === hit.object)!;
    return { side, ...surface.printPoint(hit.uv.x, hit.uv.y) };
  }

  const activePointers = new Set<number>();
  let drag: { pointerId: number; side: PrintSide; move: (point: PrintPoint) => void; finish: () => void } | undefined;

  function endDrag() {
    drag?.finish();
    drag = undefined;
    controls.enableRotate = true;
    canvas.style.cursor = "";
  }

  function pointerDown(event: PointerEvent) {
    stopSpin();
    activePointers.add(event.pointerId);
    if (activePointers.size > 1) {
      // OrbitControls knows about both pointers and can take over for pinch zoom.
      endDrag();
      return;
    }
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const point = getPrintPoint(event);
    const target = point && findArtwork(point);
    if (!point || !target) return;
    controls.enableRotate = false;
    drag = { pointerId: event.pointerId, side: point.side, move: target.move, finish: target.finish };
    target.select();
    canvas.style.cursor = "grabbing";
  }

  function pointerMove(event: PointerEvent) {
    if (drag?.pointerId === event.pointerId) {
      const point = getPrintPoint(event);
      if (point?.side === drag.side) drag.move(point);
    } else if (!activePointers.size && event.pointerType !== "touch") {
      const point = getPrintPoint(event);
      canvas.style.cursor = point && findArtwork(point) ? "move" : "";
    }
  }

  function pointerEnd(event: PointerEvent) {
    activePointers.delete(event.pointerId);
    if (drag?.pointerId === event.pointerId) endDrag();
  }

  function pointerLeave() {
    if (!drag) canvas.style.cursor = "";
  }

  canvas.addEventListener("pointerdown", pointerDown, true);
  canvas.addEventListener("pointermove", pointerMove, true);
  canvas.addEventListener("pointerup", pointerEnd, true);
  canvas.addEventListener("pointercancel", pointerEnd, true);
  canvas.addEventListener("lostpointercapture", pointerEnd);
  canvas.addEventListener("pointerleave", pointerLeave);

  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext("2d")!;
  const fade = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
  fade.addColorStop(0, "rgba(24, 23, 29, 0.31)");
  fade.addColorStop(0.58, "rgba(24, 23, 29, 0.13)");
  fade.addColorStop(1, "rgba(24, 23, 29, 0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const shadowTexture = new CanvasTexture(shadowCanvas);
  shadowTexture.colorSpace = SRGBColorSpace;
  const [shadowWidth, shadowDepth, shadowX, shadowY] = stage.shadow;
  const shadow = new Mesh(new PlaneGeometry(shadowWidth, shadowDepth), new MeshBasicMaterial({
    map: shadowTexture, transparent: true, opacity: kind === "tee" ? 0.66 : 1, depthWrite: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(shadowX, shadowY, 0);
  scene.add(shadow);

  function handleVisibility() {
    if (document.hidden) stopSpin();
  }
  document.addEventListener("visibilitychange", handleVisibility);
  controls.addEventListener("start", stopSpin);
  controls.addEventListener("change", render);
  const resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    hasSize = width > 0 && height > 0;
    if (!hasSize) {
      stopSpin();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Keep a whole tee in frame when a phone switches to the tall full-screen stage.
    if (kind === "tee") camera.zoom = Math.min(1, camera.aspect);
    camera.updateProjectionMatrix();
    render();
  });
  resize.observe(canvas);

  return {
    toggleSpin() {
      if (turn) return stopSpin();
      if (kind !== "tee" || !hasSize) return;
      turn = { offset: camera.position.clone().sub(controls.target), started: performance.now() };
      onSpinChange(true);
      render();
    },
    setGuide(visible: boolean) {
      if (model.guides) model.guides.visible = visible;
      render();
    },
    async previewPng(backdrop: TeeBackdrop): Promise<Blob> {
      stopSpin();
      const size = renderer.getSize(new Vector2());
      const ratio = renderer.getPixelRatio();
      if (!hasSize || renderer.getContext().isContextLost()) throw new Error("Preview unavailable");
      const scale = 1600 / Math.max(size.x, size.y);
      const image = document.createElement("canvas");
      image.width = Math.max(1, Math.round(size.x * scale));
      image.height = Math.max(1, Math.round(size.y * scale));
      const ctx = image.getContext("2d");
      if (!ctx) throw new Error("Image export unavailable");
      const gradient = ctx.createLinearGradient(0, 0, 0, image.height);
      const [top, bottom] = teeBackdrops[backdrop];
      gradient.addColorStop(0, top);
      gradient.addColorStop(1, bottom);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, image.width, image.height);
      const guideVisible = model.guides?.visible ?? false;
      try {
        if (model.guides) model.guides.visible = false;
        renderer.setDrawingBufferSize(image.width, image.height, 1);
        renderer.render(scene, camera);
        ctx.drawImage(canvas, 0, 0);
      } finally {
        if (model.guides) model.guides.visible = guideVisible;
        renderer.setDrawingBufferSize(size.x, size.y, ratio);
        renderer.render(scene, camera);
      }
      return new Promise((resolve, reject) => image.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error("Image encoding failed"));
      }, "image/png"));
    },
    setColor(hex: string) {
      model.setColor(hex);
      render();
    },
    setArtwork(side: PrintSide, image: HTMLCanvasElement | null) {
      model.surfaces[side]?.setImage(image);
      render();
    },
    rotate(angle: number) {
      stopSpin();
      camera.position.sub(controls.target).applyAxisAngle(up, angle).add(controls.target);
      controls.update();
    },
    zoom(factor: number) {
      stopSpin();
      const offset = camera.position.clone().sub(controls.target);
      offset.setLength(Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor)));
      camera.position.copy(controls.target).add(offset);
      controls.update();
    },
    showSide(side: PrintSide, resetZoom = false, angle = 0) {
      stopSpin();
      const distance = resetZoom ? initialDistance : camera.position.distanceTo(controls.target);
      camera.position.fromArray(stage.camera).sub(controls.target).setLength(distance);
      camera.position.applyAxisAngle(up, (side === "back" ? Math.PI : 0) + angle);
      camera.position.add(controls.target);
      controls.update();
    },
    dispose() {
      cancelAnimationFrame(frame);
      hasSize = false;
      resize.disconnect();
      turn = null;
      document.removeEventListener("visibilitychange", handleVisibility);
      controls.removeEventListener("start", stopSpin);
      canvas.removeEventListener("pointerdown", pointerDown, true);
      canvas.removeEventListener("pointermove", pointerMove, true);
      canvas.removeEventListener("pointerup", pointerEnd, true);
      canvas.removeEventListener("pointercancel", pointerEnd, true);
      canvas.removeEventListener("lostpointercapture", pointerEnd);
      canvas.removeEventListener("pointerleave", pointerLeave);
      endDrag();
      controls.dispose();
      const geometries = new Set<BufferGeometry>();
      const materials = new Set<MeshPhysicalMaterial | MeshBasicMaterial>();
      scene.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        geometries.add(object.geometry);
        materials.add(object.material);
      });
      geometries.forEach((geometry) => geometry.dispose());
      const textures = new Set<Texture>();
      materials.forEach((material) => {
        for (const value of Object.values(material)) {
          if (value instanceof Texture) textures.add(value);
        }
        material.dispose();
      });
      textures.forEach(texture => texture.dispose());
      environment?.dispose();
      renderer.dispose();
    },
  };
}
