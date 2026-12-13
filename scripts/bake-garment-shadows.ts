import { BufferAttribute, Mesh, Vector3, type Group } from "three";

// Sample visibility around the finished garment. Work in metres, in an
// orthographic depth buffer for each sky direction. Only the baked light
// fraction ships to the phone, including at the sleeve and collar seams.
export function bakeGarmentShadows(model: Group) {
  const pieces = model.children.filter((part): part is Mesh => part instanceof Mesh);
  const size = 192, directions = 40;
  const depth = new Float32Array(size * size);
  const normal = new Vector3(), pos = new Vector3();
  const samples = pieces.map(({ geometry }) => {
    const count = geometry.attributes.position.count;
    return { geometry, points: new Float32Array(3 * count), light: new Float32Array(count), total: new Float32Array(count) };
  });
  for (let k = 0; k < directions; k++) {
    const y = 1 - 2 * (k + 0.5) / directions, radius = Math.sqrt(1 - y * y), phi = k * 2.39996323;
    const sky = new Vector3(radius * Math.cos(phi), y, radius * Math.sin(phi));
    const right = new Vector3().crossVectors(new Vector3(0, 1, 0), sky).normalize();
    const up = new Vector3().crossVectors(sky, right);
    depth.fill(-Infinity);
    for (const { geometry, points } of samples) {
      const vertices = geometry.attributes.position;
      for (let i = 0; i < vertices.count; i++) {
        pos.fromBufferAttribute(vertices, i);
        points[3 * i] = (pos.dot(right) + 0.50) * size;
        points[3 * i + 1] = (pos.dot(up) + 0.50) * size;
        points[3 * i + 2] = pos.dot(sky);
      }
      const index = geometry.index!;
      for (let i = 0; i < index.count; i += 3) {
        const a = 3 * index.getX(i), b = 3 * index.getX(i + 1), c = 3 * index.getX(i + 2);
        const x = points[a], y = points[a + 1], z = points[a + 2];
        const bx = points[b] - x, by = points[b + 1] - y, cx = points[c] - x, cy = points[c + 1] - y;
        const det = bx * cy - by * cx;
        if (Math.abs(det) < 0.00001) continue;
        const left = Math.max(0, Math.floor(Math.min(x, x + bx, x + cx)));
        const bottom = Math.max(0, Math.floor(Math.min(y, y + by, y + cy)));
        const top = Math.min(size - 1, Math.ceil(Math.max(y, y + by, y + cy)));
        const end = Math.min(size - 1, Math.ceil(Math.max(x, x + bx, x + cx)));
        for (let py = bottom; py <= top; py++) for (let px = left; px <= end; px++) {
          const dx = px + 0.5 - x, dy = py + 0.5 - y;
          const u = (dx * cy - dy * cx) / det, v = (bx * dy - by * dx) / det;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const slot = py * size + px;
          depth[slot] = Math.max(depth[slot], z + u * (points[b + 2] - z) + v * (points[c + 2] - z));
        }
      }
    }
    for (const { geometry, points, light, total } of samples) {
      for (let i = 0; i < light.length; i++) {
        const weight = Math.max(0, normal.fromBufferAttribute(geometry.attributes.normal, i).dot(sky));
        const px = Math.floor(points[3 * i]), py = Math.floor(points[3 * i + 1]);
        // Depth bias excludes a vertex's own face at a grazing angle.
        const blocked = depth[py * size + px] - points[3 * i + 2] > 0.009 / Math.max(0.3, weight);
        total[i] += weight;
        if (!blocked) light[i] += weight;
      }
    }
  }
  for (const { geometry, light, total } of samples) {
    const colors = new Uint8Array(light.length * 3);
    for (let i = 0; i < light.length; i++) {
      const value = Math.round(255 * (0.48 + 0.52 * light[i] / Math.max(total[i], 0.001)));
      colors.fill(value, 3 * i, 3 * i + 3);
    }
    geometry.setAttribute("color", new BufferAttribute(colors, 3, true));
  }
}
