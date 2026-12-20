import { hairBrush, portrait } from "./portrait";
import {
  appearance,
  type Appearance,
  buildModel,
  spot,
  type Mesh,
  type Pose,
} from "./model";

// A small orthographic software renderer keeps the pixel grid stable and avoids
// a WebGL dependency for a single 96px portrait.
export const resolution = 288;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const skin = gradient([
  0x48251e, 0x76402c, 0x99593e, 0xb97755, 0xd28f6a, 0xe4a77c, 0xf0b78e,
  0xf8c69d, 0xffd5aa, 0xffe3be, 0xffefd2,
]);
const copper = gradient([
  0x3d1b10, 0x57250f, 0x733314, 0x803f16, 0x9d531e, 0xb76728, 0xcf8239,
  0xe4a34d, 0xf5bc66, 0xffce79, 0xffe1a1,
]);
const cotton = gradient([
  0x08080a, 0x0e0e10, 0x121214, 0x171719, 0x1c1c1e, 0x212123, 0x262629,
  0x2b2b2e, 0x373738, 0x454546, 0x515153,
]);
function gradient(stops: number[]) {
  return Array.from({ length: 256 }, (_, i) => {
    const n = (i * (stops.length - 1)) / 255;
    const low = stops[Math.floor(n)] ?? 0,
      high = stops[Math.ceil(n)] ?? low;
    const channel = (shift: number) =>
      Math.round(
        ((low >> shift) & 255) * (1 - (n % 1)) +
          ((high >> shift) & 255) * (n % 1)
      );
    return (channel(16) << 16) | (channel(8) << 8) | channel(0);
  });
}
function shade(palette: number[], light: number) {
  return palette[Math.round(clamp(light) * (palette.length - 1))] ?? 0;
}

function noise(x: number, y: number) {
  const h =
    Math.imul(Math.floor(x), 73856093) ^ Math.imul(Math.floor(y), 19349663);
  return (Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) / 4294967296 - 0.5;
}

function tint(abgr: number, light: number) {
  const channel = (shift: number) =>
    Math.max(0, Math.min(255, ((abgr >>> shift) & 255) + light * 185));
  return (channel(0) << 16) | (channel(8) << 8) | Math.floor(channel(16));
}

function paint(
  part: Mesh["part"],
  x: number,
  y: number,
  l: number,
  sample: (x: number, y: number) => number,
  brush: (x: number, y: number) => number,
  style: Appearance
) {
  // A small grain anchored in object space keeps the shading from looking plastic.
  const grain =
    style.texture *
    (0.055 * noise(x / 4, y / 5) +
      0.03 * noise(x / 2, y / 2) +
      0.04 * noise(x / 9, y / 10));
  l += style.brightness + grain;
  switch (part) {
    case "hair":
      return shade(
        copper,
        0.09 * l +
          0.025 -
          0.0014 * x +
          style.copper +
          brush(x, y) * 0.86 +
          0.085 * noise(x / 6, y / 4) +
          0.14 * spot((x + 38) / 21, (y + 72) / 24) +
          0.12 * spot(x / 26, (y + 97) / 9) -
          0.13 * spot((x - 27) / 23, (y + 55) / 15)
      );
    case "face": {
      const pigment = sample(x, y);
      if (!pigment) return shade(skin, l + style.skin);
      const rim = 0.32 * clamp((y - 82 + 0.01 * x * x) / 4);
      const contrast = clamp((pigment & 255) / 150);
      return tint(
        pigment,
        contrast *
          (style.skin + style.brightness + grain + 0.27 * (l - 0.73) - rim)
      );
    }
    case "ear": {
      const pigment = sample(x, y + 81);
      if (!pigment) return shade(skin, l + style.skin);
      return tint(
        pigment,
        style.skin + grain + style.brightness + 0.17 * (l - 0.64)
      );
    }
    case "neck": {
      const tendon = x + 27 - 0.24 * (y - 108);
      l +=
        0.23 * spot(tendon / 9, (y - 118) / 35) -
        0.1 * spot((tendon - 17) / 6, (y - 112) / 38);
      l -= 0.47 * clamp((105 - y - 0.012 * x * x) / 23);
      return shade(skin, l + style.skin - 0.09 + 0.09 * noise(x / 5, y / 8));
    }
    case "shirt": {
      const collar = y - 155 + 0.011 * x * x;
      if (Math.abs(x) < 71 && collar < 18)
        l += 0.22 * Math.sin(collar * 0.84) - 0.19;
      const fold = y - 177 + 0.004 * x * x;
      l +=
        0.19 * Math.sin(0.5 * fold) * spot((Math.abs(x) - 66) / 34, fold / 10);
      const seam = y - 138 + 0.48 * (Math.abs(x) - 84);
      if (Math.abs(x) > 75 && Math.abs(seam) < 2) l -= 0.23;
      l +=
        0.14 * spot((x + 100) / 35, (y - 153) / 14) -
        0.13 * spot((x - 85) / 37, (y - 142) / 16);
      return shade(cotton, l - 0.26 + style.shirt + 0.12 * noise(x / 4, y / 4));
    }
  }
}

export function createRenderer(resolution = 288) {
  const scale = resolution / 532;
  const meshes = buildModel();
  const drawPortrait = portrait();
  const brush = hairBrush();
  const depth = new Float32Array(resolution ** 2);
  const facePixels = new Uint8Array(resolution ** 2);
  const colors = new Uint32Array(resolution ** 2);

  function rasterize(
    mesh: Mesh,
    sample: ReturnType<typeof drawPortrait>,
    style: Appearance
  ) {
    const { triangles, part } = mesh;
    // Use barycentric weights for depth, shading and local facial coordinates.
    for (const [a, b, c] of triangles) {
      const [x, y, z] = a.screen;
      const bx = b.screen[0] - x,
        by = b.screen[1] - y,
        cx = c.screen[0] - x,
        cy = c.screen[1] - y;
      const area = bx * cy - by * cx;
      if (area <= 0) continue;
      const left = Math.ceil(x + Math.min(0, bx, cx)),
        right = x + Math.max(0, bx, cx);
      const top = Math.ceil(y + Math.min(0, by, cy)),
        bottom = y + Math.max(0, by, cy);
      for (let j = top; j <= bottom; j++)
        for (let k = left; k <= right; k++) {
          const u = ((k - x) * cy - (j - y) * cx) / area,
            v = ((j - y) * bx - (k - x) * by) / area,
            w = 1 - u - v;
          if (u < -0.00001 || v < -0.00001 || w < -0.00001) continue;
          const index = j * resolution + k;
          const d = w * z + u * b.screen[2] + v * c.screen[2];
          if (d <= (depth[index] ?? Infinity)) continue;
          depth[index] = d;
          facePixels[index] = part === "face" && a.point[1] > 25 ? 1 : 0;
          const light = w * a.light + u * b.light + v * c.light;
          colors[index] = paint(
            part,
            w * a.point[0] + u * b.point[0] + v * c.point[0],
            w * a.point[1] + u * b.point[1] + v * c.point[1],
            light,
            sample,
            brush,
            style
          );
        }
    }
  }

  return (
    p: Pose,
    pixels: Uint8ClampedArray,
    style: Appearance = appearance
  ) => {
    const sample = drawPortrait(p, style);
    colors.fill(0);
    facePixels.fill(0);
    depth.fill(-Infinity);
    const sy = Math.sin(p.yaw),
      cy = Math.cos(p.yaw),
      sx = Math.sin(p.pitch),
      cx = Math.cos(p.pitch),
      sr = Math.sin(p.roll),
      cr = Math.cos(p.roll);
    for (const mesh of meshes) {
      const fixed = mesh.part === "neck" || mesh.part === "shirt";
      for (const vertex of mesh.vertices) {
        const { point, normal, screen, wind } = vertex;
        let [x, y, z] = point;
        if (mesh.part === "face") {
          x *= 1 + (style.jaw - 1) * clamp((y - 10) / 46);
          y += Math.max(0, y - 45) * (style.chin - 1);
          z += 18 * (style.nose - 1) * spot(x / 11, (y - 15) / 15);
        } else if (mesh.part === "hair") {
          x += wind * (style.sweep - p.breeze * 7);
          y = y * style.volume + wind * (style.fringe - p.breeze * 5);
        } else if (mesh.part === "ear") {
          x += Math.sign(x) * (style.ears - 1) * 15;
          y = 22 + (y - 22) * style.ears;
        } else if (mesh.part === "neck") {
          // Flare into the crew neck even at the narrowest setting.
          x *= 1 + (style.neck - 1) * clamp((108 - y) / 23);
        }
        if (!fixed) x *= style.width;
        const turn = cy * x + sy * z,
          back = cy * z - sy * x;
        const nod = cx * y + sx * back;
        screen[0] = resolution / 2 + scale * (fixed ? x : cr * turn - sr * nod);
        screen[1] =
          resolution / 2 + scale * ((fixed ? y : sr * turn + cr * nod) - 36);
        screen[2] =
          mesh.part === "neck"
            ? z - 35 * clamp((125 - y) / 26)
            : fixed
            ? z
            : cx * back - sx * y;
        const [nx, ny, nz] = normal;
        const side = fixed ? nx : cy * nx + sy * nz;
        const forward = fixed ? nz : cy * nz - sy * nx;
        const vertical = fixed ? ny : cx * ny + sx * forward;
        const lightX = fixed ? side : cr * side - sr * vertical;
        const lightY = fixed ? ny : sr * side + cr * vertical;
        const lightZ = fixed ? forward : cx * forward - sx * ny;
        vertex.light =
          0.37 +
          mesh.tone +
          style.light * lightX -
          0.24 * lightY +
          0.32 * lightZ;
      }
      rasterize(mesh, sample, style);
    }
    for (let i = 0; i < colors.length; i++) {
      let color = colors[i] ?? 0;
      if (
        !color &&
        (colors[i - 1] ||
          colors[i + 1] ||
          colors[i - resolution] ||
          colors[i + resolution])
      )
        color = 0x382017;
      if (
        facePixels[i] &&
        !facePixels[i + resolution] &&
        (depth[i] ?? 0) > (depth[i + resolution] ?? 0) + 10
      )
        color = 0x482013;
      pixels[i * 4] = color >> 16;
      pixels[i * 4 + 1] = (color >> 8) & 255;
      pixels[i * 4 + 2] = color & 255;
      pixels[i * 4 + 3] = color ? 255 : 0;
    }
  };
}
