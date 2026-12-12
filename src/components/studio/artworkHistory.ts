import type { Canvas, FabricObject } from "fabric";

export type ArtObject = FabricObject & {
  hhArt?: boolean;
  hhUpload?: number;
  hhNatW?: number;
  text?: string;
  fontFamily?: string;
};

export const isArtwork = (object: object): object is ArtObject =>
  (object as ArtObject).hhArt === true;

const properties = [
  "left", "top", "originX", "originY", "scaleX", "scaleY", "angle",
  "flipX", "flipY", "skewX", "skewY", "text", "fontFamily", "fill",
] as const;

function capture(canvas: Canvas) {
  return canvas.getObjects().filter(isArtwork).map(object => ({
    object,
    values: Object.fromEntries(properties.filter(key => key in object).map(key => [key, object[key]])),
    selected: object === canvas.getActiveObject(),
  }));
}

type Snapshot = ReturnType<typeof capture>;

// Keep the image objects themselves so undoing an edit never reloads an upload.
export class ArtworkHistory {
  private states: Snapshot[];
  private index = 0;
  restoring = false;

  constructor(private canvas: Canvas) {
    this.states = [capture(canvas)];
  }

  get canUndo() { return this.index > 0; }
  get canRedo() { return this.index + 1 < this.states.length; }

  commit() {
    if (this.restoring) return;
    const next = capture(this.canvas);
    const current = this.states[this.index];
    if (current.length === next.length && next.every((layer, i) =>
      layer.object === current[i].object && Object.entries(layer.values).every(([key, value]) =>
        current[i].values[key] === value))) return;
    this.states.splice(this.index + 1, Infinity, next);
    if (this.states.length > 41) this.states.shift();
    this.index = this.states.length - 1;
  }

  step(direction: -1 | 1) {
    if (direction < 0 ? !this.canUndo : !this.canRedo) return;
    this.restoring = true;
    try {
      this.index += direction;
      const layers = this.states[this.index];
      this.canvas.discardActiveObject();
      this.canvas.remove(...this.canvas.getObjects().filter(isArtwork));
      for (const { object, values, selected } of layers) {
        object.set(values);
        this.canvas.add(object);
        object.setCoords();
        if (selected) this.canvas.setActiveObject(object);
      }
    } finally {
      this.restoring = false;
    }
  }
}
