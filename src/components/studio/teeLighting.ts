import {
  DataTexture, EquirectangularReflectionMapping, HalfFloatType, DataUtils, PMREMGenerator,
  RGBAFormat, Vector3, type WebGLRenderer,
} from "three";

// One neutral softbox with diffuse room bounce. Filtering the small radiance
// map once gives cotton and ink the same stationary light throughout an orbit.
export function createTeeLighting(renderer: WebGLRenderer) {
  const width = 128, height = 64;
  const data = new Uint16Array(width * height * 4);
  const key = new Vector3(-0.83, 0.66, 0.50).normalize();
  const direction = new Vector3();
  for (let y = 0; y < height; y++) {
    const latitude = ((y + 0.5) / height - 0.5) * Math.PI;
    for (let x = 0; x < width; x++) {
      const longitude = ((x + 0.5) / width - 0.5) * 2 * Math.PI;
      direction.set(Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude), Math.cos(latitude) * Math.sin(longitude));
      const bounce = 0.80 + 0.14 * direction.y;
      const radiance = bounce + 2.05 * Math.max(0, direction.dot(key)) ** 5;
      const i = 4 * (y * width + x);
      data[i] = data[i + 1] = data[i + 2] = DataUtils.toHalfFloat(radiance);
      data[i + 3] = DataUtils.toHalfFloat(1);
    }
  }
  const texture = new DataTexture(data, width, height, RGBAFormat, HalfFloatType);
  texture.mapping = EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  const filter = new PMREMGenerator(renderer);
  try {
    return filter.fromEquirectangular(texture);
  } finally {
    texture.dispose();
    filter.dispose();
  }
}
