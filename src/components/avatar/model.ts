// Portrait coordinates in the front view. Y runs down, Z points toward the viewer.
export type Point = [number, number, number];
export type Part = "face" | "ear" | "neck" | "shirt" | "hair" | "lock";
export type Vertex = {
  point: Point;
  // Where colour is sampled: portrait coordinates, or [strand, length] on locks.
  paint: [number, number];
  normal: Point;
  wind: number;
  // How much ambient light reaches this spot.
  open: number;
  view: Point;
  // The same spot as the light sees it: across, down, toward.
  shade: Point;
  // Cached height of the facial features.
  raised: number;
  turned: Point;
  // Where a tuft grows from, and the line it is wrapped around.
  root?: Point;
  core?: Point;
};

export interface Mesh {
  part: Part;
  /** One of the short tufts that break up the outline. */
  spike?: boolean;
  vertices: Vertex[];
  triangles: [Vertex, Vertex, Vertex][];
}

const { sin, cos, PI } = Math;
export const spot = (x: number, y: number) => Math.exp(-x * x - y * y);

function difference(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross(a: Point, b: Point): Point {
  const x = a[1] * b[2] - a[2] * b[1],
    y = a[2] * b[0] - a[0] * b[2],
    z = a[0] * b[1] - a[1] * b[0];
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

// Sample a parametric surface once, retaining a shared grid for smooth shading.
function surface(
  part: Part,
  columns: number,
  rows: number,
  sample: (u: number, v: number) => Point,
  wind = 0,
): Mesh {
  const vertices: Vertex[] = [],
    triangles: [Vertex, Vertex, Vertex][] = [];
  const stride = columns + 1;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const u = i / columns,
        v = j / rows;
      const tangent = difference(sample(u + 0.001, v), sample(u - 0.001, v));
      const down = difference(sample(u, v + 0.001), sample(u, v - 0.001));
      const k = vertices.length;
      const point = sample(u, v);
      vertices.push({
        point,
        paint: [point[0], point[1]],
        normal: cross(tangent, down),
        wind: wind * v * v,
        open: 1,
        view: [0, 0, 0],
        shade: [0, 0, 0],
        raised: 0,
        turned: [0, 0, 1],
      });
      if (i && j) {
        const a = vertices[k - stride - 1],
          b = vertices[k - stride],
          c = vertices[k],
          d = vertices[k - 1];
        if (a && b && c && d) triangles.push([a, b, c], [a, c, d]);
      }
    }
  return { part, vertices, triangles };
}

// Horizontal sections [height, half width, front depth, back depth].
type Section = [number, number, number, number];
function body(
  part: Part,
  sections: Section[],
  detail: number,
  sculpt?: (x: number, y: number, z: number, front: number) => Point,
) {
  return surface(part, detail, sections.length - 1, (u, v) => {
    const row = Math.max(
      0,
      Math.min(sections.length - 1, v * (sections.length - 1)),
    );
    const i = Math.min(Math.floor(row), sections.length - 2);
    const start = sections[i],
      end = sections[i + 1];
    if (!start || !end) throw new Error("Missing profile section");
    const value = (n: 0 | 1 | 2 | 3) =>
      start[n] + (end[n] - start[n]) * (row - i);
    const angle = 2 * PI * u,
      front = cos(angle);
    const x = value(1) * sin(angle),
      y = value(0),
      z = (value(2) - value(3) + (value(2) + value(3)) * front) / 2;
    return sculpt ? sculpt(x, y, z, front) : [x, y, z];
  });
}

const ease = (from: number, to: number, n: number) => {
  const t = Math.max(0, Math.min(1, (n - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// Where the lips meet. The corners rise with the smile.
export function seam(x: number, smile: number) {
  const rise = smile * 4.9;
  const dip = 0.45 + rise * 0.19;
  return 40.4 + dip - (dip + rise) * (Math.abs(x) / 31) ** 4.6;
}

interface Features {
  nose: number;
  spacing: number;
  mouthWidth: number;
  definition: number;
  smile: number;
}

// Height of the features above a plain head. The mesh is pushed out by it and
// the renderer lights its slope, so every form is modelled by the same light.
export function relief(x: number, y: number, f: Features) {
  const a = Math.abs(x);
  const e = a - f.spacing;
  const m = a / f.mouthWidth;
  const bridge = 4.6 + 3 * ease(-14, 18, y);
  const profile = ease(-24, 15, y) * (1 - ease(22, 28, y));
  // Signed distance to the fold running from the nostril around the mouth.
  const fold = (m - 14 - (y - 17) * 0.86 + 0.012 * (y - 17) ** 2) * 0.76;
  const along = ease(15, 24, y) * (1 - ease(36, 46, y));
  const lip = y - seam(m, f.smile);
  const mouth = 1 - ease(24, 33, m);
  const muscle = f.definition;
  return (
    // Brow, sockets and eyes
    3.4 * spot((a - 22) / 15, (y + 23) / 6.5) +
    1.8 * spot(x / 9, (y + 23) / 8) -
    5.6 * spot((e + 1) / 14, (y + 11) / 7.5) -
    2.4 * spot((a - 12) / 5, (y + 9) / 8) +
    3.4 * spot(e / 13, (y + 4.5) / 7) -
    0.5 * spot((e - 1) / 13, (y - 9) / 4) +
    // Cheeks
    (2 + 2.6 * muscle) * spot((a - 38) / 14, (y - 11) / 10) +
    2 * f.smile * spot((a - 32) / 13, (y - 21) / 8) -
    4 * muscle * spot((a - 43) / 11, (y - 42) / 15) +
    // Nose
    f.nose *
      (10.5 * Math.exp(-((x / bridge) ** 2)) * profile +
        4.5 * spot(x / 6.4, (y - 18.5) / 6) +
        3.6 * spot((a - 11) / 3.8, (y - 20) / 4.6) -
        1 * spot((a - 16) / 2.6, (y - 20) / 5)) +
    // Muzzle, lips and chin
    2.6 * muscle * spot(x / 27, (y - 38) / 17) -
    0.9 * spot(x / 2.2, (y - 33.5) / 4) +
    f.smile *
      along *
      (2 * Math.exp(-(((fold - 5) / 5) ** 2)) -
        1.7 * Math.exp(-((fold / 1.7) ** 2))) +
    mouth *
      (0.5 * Math.exp(-(((lip + 2.4) / 2.2) ** 2)) +
        1.1 * Math.exp(-(((lip - 3.8) / 3) ** 2)) -
        0.7 * Math.exp(-((lip / 1.3) ** 2))) -
    1.8 * f.smile * spot((m - 34) / 3.6, (y - 38) / 5.5) -
    (0.6 + 1.4 * muscle) * spot(x / 16, (y - 53) / 5) +
    3.4 * muscle * spot(x / 17, (y - 69) / 10)
  );
}

// Project the painted features onto a shallower front than the skull's ellipse.
export function faceOffset(point: Point, features: Features) {
  const [x, y, z] = point;
  const a = Math.abs(x);
  const front = ease(0, 33, z);
  const socket = spot((a - features.spacing) / 25, (y + 10) / 20);
  const muzzle = spot(x / 40, (y - 39) / 23);
  const bridge = spot(x / 14, (y - 9) / 20);
  // Keep fine relief in the lighting without stretching the lids and lip seam.
  const shape = 1 - 0.75 * socket - 0.5 * muzzle - 0.28 * bridge;
  // The sockets sit behind the cheekbones. The chin projects past the jaw.
  const faceDepth =
    58 - 0.007 * x * x + 3 * spot(x / 40, (y - 10) / 17) - 3 * socket;
  const mask = ease(-58, -26, y) * ease(81, 62, y) * ease(53, 33, a);
  return (
    front *
      ((faceDepth - z) * mask +
        shape * relief(x, y, features) +
        8 * features.nose * spot(x / 10, (y - 14) / 17)) -
    10 * ease(35, 56, a) * ease(16, 60, y) +
    10 * ease(55, 84, y) * ease(43, 9, a)
  );
}

// Broad and squared off at the top, then a straight run down to the lobe.
function ear(side: number) {
  // [height, inner edge, outer edge, front depth, back depth]
  const outline = [
    [-3, 67, 71, 7, -5],
    [-2, 63, 76, 11, -1],
    [-1, 60, 79, 13, 1],
    [3, 58, 80.5, 14, 3],
    [10, 57, 80.5, 15, 4],
    [16, 57, 80, 16, 5],
    [19, 57, 78.6, 16, 5],
    [24, 56, 77.6, 16, 5],
    [31, 55, 73.4, 15, 4],
    [37, 54, 68, 14, 2],
    [41, 53, 62, 11, -2],
    [43, 54, 58, 8, -5],
  ] as const;
  const profile = outline.map(
    ([y, inner, outer, front, back]): Section => [
      y,
      (outer - inner) / 2,
      front,
      back,
    ],
  );
  return body("ear", profile, 32, (x, y, z, f) => {
    const next = Math.max(
      1,
      outline.findIndex(([at]) => at >= y),
    );
    const a = outline[next - 1] ?? outline[0],
      b = outline[next] ?? outline[0];
    const t = (y - a[0]) / (b[0] - a[0] || 1);
    const middle = (a[1] + a[2] + (b[1] + b[2] - a[1] - a[2]) * t) / 2;
    const bowl = 5 * spot((x * side + middle - 67) / 7, (y - 16) / 12);
    return [side * middle + x, y, z - Math.max(0, f) * bowl];
  });
}

// Curve the hairline around the temples and leave a part above the right brow.
function hair() {
  const crown = surface(
    "hair",
    160,
    22,
    (u, v) => {
      const t = u * PI * 2,
        f = cos(t),
        side = sin(t);
      const across = side * 69;
      // A rounded arch rather than a point.
      const part = Math.min(
        1,
        1.6 * spot((across - 28) / (across > 28 ? 27 : 15), 0),
      );
      const wave = sin(t * 49) * 3 + sin(t * 19) * 2.1 + sin(t * 81) * 2.6;
      const edge =
        -57 -
        7 * part -
        7 * spot((across + 38) / 11, 0) +
        8 * spot((Math.abs(across) - 48) / 10, 0) * ease(0.35, 0.62, f) +
        wave * (across > 10 && f > 0 ? 0.35 : 1) +
        54 / (1 + Math.exp((f - 0.37) * 13)) -
        // Leave a little space over each ear, fading into the longer back.
        5.6 * spot((f - 0.12) / 0.34, 0) +
        35 * Math.max(0, -f);
      const h = Math.min(1, v / 0.94) * Math.acos((-19 - edge) / 84);
      const r =
        sin(h) * (1 + 0.32 * cos(h) ** 2) * (1 - 2.8 * Math.max(0, v - 0.94));
      const tuft = (sin(t * 18) + cos(t * 35) + sin(t * 71)) * 1.55;
      const peaks =
        (sin(33 * t + 7 * h) + 0.8 * cos(57 * t + 4 * h)) *
        3 *
        spot((h - 0.55) / 0.42, 0);
      const chop =
        (sin(44 * h) + cos(59 * h)) * 1.2 * spot((h - 1.1) / 0.53, 0);
      // Only the hairline is on show, the rest lies under the clumps.
      const inner = 1 - 0.1 * ease(0.96, 0.7, v);
      return [
        (66 + tuft + chop + 5 * spot((h - 1.03) / 0.38, 0)) * side * r * inner,
        -19 - (80 * cos(h) - tuft * r * (1 - v) - peaks) * inner + 3 * side * r,
        (79 + tuft) * f * r * inner - 5,
      ];
    },
    1,
  );
  for (const vertex of crown.vertices) {
    vertex.open = 0.7;
    vertex.wind *= Math.max(0, vertex.point[2] / 64);
  }
  // Short roots stay on the skull when the long locks lift in a breeze.
  const roots = surface("hair", 128, 18, (u, v) => {
    const t = u * 2 * PI,
      f = cos(t),
      side = sin(t);
    const hairline =
      -49 -
      10 * spot((side - 0.39) / 0.24, 0) +
      50 * ease(0.6, 0.18, f) +
      22 * ease(0.14, -0.65, f) +
      2 * sin(t * 33) +
      1.8 * cos(t * 21) +
      1.3 * sin(t * 49);
    const y = -101 + (hairline + 101) * v;
    const h = Math.min(0, (y + 27) / 74);
    const r =
      Math.sqrt(1 - h * h) * (1 + 0.34 * h * h) * (1 - 0.11 * ease(0.93, 1, v));
    return [(65 - 3 * ease(-40, 2, y)) * side * r, y, 72 * f * r - 5];
  });
  for (const vertex of roots.vertices) vertex.open = 0.61;
  const locks = [roots, crown, ...growth(), ...outline(), ...teeth()];
  // Sideburns follow the curve of the temple and end just in front of the ear.
  for (const side of [-1, 1]) {
    const burn = surface("hair", 24, 12, (along, v) => {
      const u = side > 0 ? 1 - along : along;
      const t = -0.18 + u * 0.67;
      const tip =
        10 -
        46 * (u - 0.54) ** 2 -
        7 * ease(0.65, 1, u) +
        1.5 * Math.sin(29 * u);
      const y = -36 + v * (tip + 36);
      const radius = 65.6 - 3 * v - 2.5 * ease(0.8, 1, v);
      return [side * radius * cos(t), y, 72 * sin(t) - 4];
    });
    for (const vertex of burn.vertices) vertex.open = 0.56;
    locks.push(burn);
    // Two tapered locks lie against the temple, clear of the ear rim.
    for (const [id, angle, length, width] of [
      [27, 0.15, 15, 3.3],
      [28, 0.26, 11, 2.6],
    ] as const) {
      locks.push(
        lock(
          id,
          width,
          0,
          (v, axis) => {
            const t = angle + 0.11 * (1 - v) ** 2;
            if (axis === 1) return -23 + (length + 23) * v;
            return axis === 0
              ? side * (63.4 - 1.3 * v) * cos(t)
              : 72 * sin(t) - 4;
          },
          0.53,
        ),
      );
    }
  }
  const guides: [Point, Point, Point, number][] = [
    [[-32, -74, 45], [-49, -63, 63], [-55, -29, 34], 6],
    [[-15, -67, 60], [-34, -57, 74], [-39, -57, 55], 3],
    [[7, -65, 69], [-7, -51, 75], [-17, -46, 67], 4],
    [[13, -77, 60], [3, -61, 78], [-7, -43, 68], 6],
    [[16, -83, 54], [9, -67, 74], [-1, -45, 70], 4],
    [[18, -83, 48], [11, -72, 80], [-8, -43, 72], 8],
    [[22, -71, 59], [5, -68, 82], [-16, -47, 71], 6],
    [[9, -71, 56], [-13, -67, 78], [-24, -46, 65], 4],
    [[-13, -79, 55], [-31, -66, 74], [-42, -53, 55], 5],
    [[-19, -78, 48], [-40, -67, 67], [-53, -42, 49], 5],
    [[-15, -84, 41], [-47, -80, 58], [-60, -57, 39], 6],
    [[-9, -88, 35], [-39, -89, 51], [-66, -64, 22], 5],
    [[6, -91, 34], [-32, -91, 42], [-57, -80, 21], 6],
    [[5, -92, 22], [-26, -97, 37], [-49, -93, 14], 5],
    [[26, -88, 25], [3, -99, 33], [-26, -99, 17], 6],
    [[31, -87, 23], [9, -106, 25], [-7, -103, 12], 5],
    [[-10, -88, 24], [-24, -98, 29], [-36, -104, 18], 2.5],
    [[33, -80, 29], [24, -95, 33], [9, -105, 19], 2.5],
    [[-43, -73, 33], [-65, -68, 27], [-67, -47, 15], 5],
    [[-46, -68, 29], [-65, -56, 30], [-70, -37, 16], 5],
    [[-58, -55, 24], [-66, -44, 19], [-64, -25, 17], 4],
    [[42, -78, 34], [62, -70, 40], [67, -49, 23], 5],
    [[50, -77, 28], [63, -61, 37], [70, -57, 18], 4],
    [[57, -58, 30], [70, -45, 34], [69, -27, 20], 4],
    [[-19, -62, 66], [-32, -49, 68], [-38, -57, 58], 2],
    [[18, -64, 69], [-6, -47, 78], [-23, -43, 70], 1.5],
    [[11, -73, 70], [1, -53, 80], [-9, -39, 73], 3],
    [[-26, -67, 68], [-46, -54, 60], [-50, -50, 48], 3.6],

    [[-26, -83, 36], [-44, -94, 25], [-64, -99, 20], 4.5],
    [[-32, -78, 36], [-51, -88, 25], [-57, -87, 18], 3],

    [[-29, -68, 65], [-55, -61, 48], [-55, -28, 38], 4],
    [[-10, -77, 65], [-34, -61, 71], [-46, -51, 56], 3.1],
    [[-5, -71, 69], [-25, -55, 74], [-41, -52, 63], 3.5],
    [[6, -71, 71], [-2, -51, 79], [-17, -42, 73], 3],
    [[8, -74, 70], [1, -52, 79], [-9, -40, 72], 1.6],
    [[10, -77, 68], [4, -60, 78], [-7, -42, 74], 2],
    [[13, -79, 65], [5, -61, 77], [-3, -43, 74], 3],
    [[24, -83, 52], [53, -79, 42], [63, -42, 32], 5],

    [[12, -92, 20], [29, -100, 24], [40, -96, 14], 5],
    [[22, -88, 22], [42, -98, 24], [51, -91, 14], 5],
    [[30, -84, 24], [51, -89, 26], [59, -80, 16], 5.5],
    [[38, -76, 26], [59, -78, 28], [66, -68, 18], 5.5],
    [[46, -66, 28], [67, -66, 28], [71, -54, 18], 5],
    [[2, -92, 24], [11, -105, 26], [22, -102, 14], 4],
    [[-20, -88, 26], [-42, -100, 26], [-59, -102, 14], 4],
    [[-34, -78, 30], [-56, -81, 28], [-61, -77, 16], 4.5],
    // Stagger the ends across the lit temple. The shorter locks cross
    // the long ones, leaving a narrow gap above the brow.
    [[-35, -78, 49], [-53, -58, 53], [-53, -23, 24], 4.1],
    [[-29, -77, 56], [-43, -59, 67], [-46, -34, 58], 3.9],
    [[-20, -74, 64], [-40, -64, 71], [-44, -48, 62], 4.2],
    [[-8, -79, 61], [-28, -66, 80], [-32, -40, 68], 4.6],
    [[-4, -69, 70], [-20, -60, 79], [-23, -47, 70], 3.1],
    [[7, -72, 68], [-10, -62, 81], [-17, -47, 76], 4.1],
    [[-27, -85, 48], [-53, -74, 56], [-59, -53, 40], 3.1],
    // Sweep across the part, then break into smaller curls over the brow.
    [[-7, -81, 63], [14, -91, 63], [39, -76, 55], 4.3],
    [[8, -76, 71], [31, -82, 66], [48, -62, 51], 3.5],
    [[12, -73, 72], [28, -79, 69], [40, -66, 61], 2.3],
    [[24, -78, 66], [11, -72, 75], [-2, -47, 75], 4.6],
    [[16, -71, 74], [6, -65, 80], [-11, -48, 75], 2.7],
    [[-4, -83, 63], [-24, -75, 72], [-38, -55, 65], 3.6],
    [[-24, -71, 69], [-49, -68, 65], [-52, -42, 53], 3.7],
    // A few tips bend back across the dominant sweep.
    [[-18, -77, 67], [-36, -65, 76], [-41, -50, 66], 2.3],
    [[-37, -70, 61], [-53, -62, 65], [-55, -43, 52], 2.6],
    [[-8, -63, 78], [-3, -71, 79], [10, -73, 75], 2.2],
    // Fine ends grow from under the fringe and follow the sweep.
    [[-27, -64, 55], [-47, -50, 58], [-51, -34, 40], 1.45],
    [[-25, -63, 58], [-38, -50, 63], [-42, -41, 50], 1.3],
    [[-9, -64, 61], [-23, -51, 74], [-33, -41, 61], 1.2],
    [[-4, -66, 65], [-19, -52, 76], [-27, -43, 66], 1.6],
    [[6, -62, 62], [-3, -50, 73], [-16, -39, 65], 1.4],
    [[12, -65, 61], [4, -51, 76], [-8, -40, 68], 1.1],
    [[17, -64, 62], [7, -50, 73], [-4, -42, 67], 1.4],
    [[20, -63, 57], [14, -54, 69], [2, -43, 68], 1.2],
    [[23, -65, 54], [19, -52, 68], [9, -45, 67], 1.5],
    // The two tall ones on top.
    [[-22, -86, 14], [-28, -103, 16], [-40, -112, 12], 5.6],
    [[14, -88, 12], [17, -105, 14], [9, -117, 10], 6.8],
  ];
  guides.forEach(([root, bend, end, width], id) => {
    // The two sideburn locks use colours 27 and 28.
    const seed = id < 27 ? id : id + 2;
    const temple = Math.abs(end[0]) > 44 && end[1] > -38;
    const trim = temple
      ? 0.57
      : end[2] < 32 && end[0] < -25 && end[1] < -35
        ? 0.34
        : 0;
    const tip = end.map((v, i) => v + ((bend[i] ?? v) - v) * trim);
    locks.push(
      lock(
        seed,
        width * 1.05,
        temple ? 0 : end[1] < -100 ? 0.25 : end[1] > -50 ? 0.4 : 0.65,
        (v, i) => {
          const q = 1 - v;
          return q * q * root[i] + 2 * q * v * bend[i] + v * v * (tip[i] ?? 0);
        },
      ),
    );
  });
  locks.push(...accents());
  return locks;
}

// The clumps that catch the most light, and a few that stay in the shade. They
// carry the haircut: over the crown, down across the fringe, right off the part.
function accents() {
  const sunny = [
    [16, -77, 41, -79, 57, -51],
    [22, -80, 45, -77, 58, -51],
    [27, -102, 45, -92, 53, -79],
    [38, -89, 54, -76, 61, -57],
    [15, -83, -2, -79, -16, -63],
    [8, -69, -2, -61, -8, -51],
    [-9, -78, -21, -67, -32, -57],
    [-30, -80, -48, -70, -56, -57],
    [18, -106, -2, -107, -28, -102],
    [15, -91, -5, -89, -28, -82],
    [-8, -98, -29, -96, -52, -84],
    [20, -97, 4, -99, -14, -95],
    [-34, -92, -50, -84, -59, -70],
    [56, -62, 62, -46, 61, -26],
    [-17, -84, -39, -70, -44, -35],
    [-6, -80, -26, -62, -36, -46],
    [-31, -88, -53, -76, -60, -55],
    [29, -70, 45, -68, 51, -34],
  ];
  const shady = [
    [19, -75, 7, -70, -2, -52],
    [2, -85, -14, -80, -26, -70],
    [24, -93, 42, -86, 53, -68],
    [-24, -74, -36, -66, -44, -56],
    [8, -103, -12, -102, -36, -94],
    [22, -78, 44, -76, 57, -47],
    [-20, -77, -35, -65, -41, -49],
    [-34, -73, -48, -63, -53, -39],
  ];
  // Depth of the skull below a point on the portrait.
  const over = (x: number, y: number) => {
    const high = Math.min(0, Math.max(-0.96, (y + 19) / 82));
    const ring = Math.sqrt(1 - high * high) * (1 + 0.32 * high * high);
    return 79 * Math.sqrt(Math.max(0.02, ring * ring - (x / 66) ** 2)) - 5;
  };
  return [...sunny, ...shady].map((path, k) => {
    const dark = k >= sunny.length;
    const fringe = (path[5] ?? 0) > -51 && Math.abs(path[4] ?? 0) < 55;
    return lock(
      (dark ? 950 : 900) + k,
      fringe ? 3.5 : dark ? 6 : 6.6,
      0.25,
      (v, i) => {
        const q = 1 - v;
        const on = (n: 0 | 1) =>
          q * q * (path[n] ?? 0) +
          2 * q * v * (path[n + 2] ?? 0) +
          v * v * (path[n + 4] ?? 0);
        return i < 2
          ? on(i as 0 | 1)
          : over(on(0), on(1)) + (fringe ? 12 : 4) + 3 * v;
      },
      0.3,
    );
  });
}

// One tapered tuft: rounded across, shaded where it tucks under its neighbours.
function lock(
  id: number,
  width: number,
  wind: number,
  at: (v: number, axis: 0 | 1 | 2) => number,
  // Low is a blunt end, high a needle.
  taper = 0.36,
) {
  const point = (v: number): Point => [at(v, 0), at(v, 1), at(v, 2)];
  const mesh = surface(
    "lock",
    4,
    6,
    (u, v) => {
      const center = point(v);
      const along = difference(point(v + 0.02), point(v - 0.02));
      const out: Point = [
        center[0] / 66,
        (center[1] + 19) / 80,
        center[2] / 79,
      ];
      const across = cross(out, along);
      const up = cross(along, across);
      const side = u * 2 - 1;
      const reach =
        side * width * Math.max(0, 1 - v) ** taper * ease(-0.3, 0.2, v);
      const bulge =
        (1 - side * side) * width * 0.34 * Math.max(0, 1 - v) ** 0.5;
      return [
        center[0] - across[0] * reach + up[0] * bulge,
        center[1] - across[1] * reach + up[1] * bulge,
        center[2] - across[2] * reach + up[2] * bulge,
      ];
    },
    wind,
  );
  const root = point(0);
  // Every clump has a side that faces the light, stored first.
  const rim = (k: number) => mesh.vertices[k]?.point ?? root;
  const [ax, ay] = rim(15),
    [bx, by] = rim(19);
  const flip = (bx - ax) * 0.45 + (by - ay) < 0;
  mesh.vertices.forEach((vertex, k) => {
    vertex.root = root;
    const u = (k % 5) / 4;
    const v = Math.floor(k / 5) / 6;
    vertex.core = point(v);
    vertex.paint = [id + 0.02 + 0.96 * (flip ? 1 - u : u), v];
    vertex.open = (0.5 + 0.5 * ease(0, 0.4, v)) * (1 - 0.4 * (u * 2 - 1) ** 4);
  });
  return mesh;
}

// Short tufts all around the outline, so no side of the head looks shaved smooth.
function outline() {
  const spikes: Mesh[] = [];
  for (let k = 0; k < 46; k++) {
    const spin = (k * 0.618034) % 1;
    const jitter = (k * 0.7548777) % 1;
    const angle = -1.72 + (3.44 * (k + 0.5)) / 46;
    const depth = -14 + spin * 36;
    const ring = Math.sqrt(1 - (depth / 79) ** 2);
    const x = sin(angle) * ring;
    const y = Math.min(0.12, -cos(angle)) * ring;
    const root: Point = [62 * x, -19 + 78 * y, depth];
    const side = Math.sign(x);
    // Lean sideways on top, upward on the sides, always a little off the skull.
    const long =
      5.6 +
      jitter * 3.6 +
      ease(0.6, 0.95, Math.abs(x)) +
      4.5 * ease(0.3, 0.8, x) +
      (1.6 + 2.7 * spin) * spot((x + 0.89) / 0.13, 0) +
      // The highest point sits just right of the middle.
      7 * spot((x - 0.2) / 0.3, 0) * (1 - ease(0.5, 0.8, x));
    const lean = Math.abs(x) < 0.35 ? (spin > 0.5 ? 1 : -1) * 0.6 : side * 0.5;
    const out: Point = [
      x * 1.05 + lean * Math.abs(y),
      y * 0.8 - 1.15 * Math.abs(x),
      0.1,
    ];
    if (root[1] > -29) continue;
    const spike = lock(
      700 + k,
      5.6 + spin * 2.6,
      0.2,
      (v, i) => {
        const curl = i === 1 ? -3 * v * v : 0;
        return root[i] + out[i] * long * v + curl;
      },
      0.24,
    );
    spike.spike = true;
    spikes.push(spike);
  }
  return spikes;
}

// Uneven points along the fringe, hanging down and away from the part.
function teeth() {
  const points: Mesh[] = [];
  for (let k = 0; k < 12; k++) {
    const spin = (k * 0.618034) % 1;
    const x = -33 + k * 3.8;
    // Lowest over the nose, climbing to the part.
    const low = -48 + 9 * spot((x - 5) / 14, 0) + (spin - 0.5) * 8;
    const front = (at: number) => 78 * Math.sqrt(1 - (at / 72) ** 2) - 3;
    const root: Point = [x + 7, -68, front(x + 7) - 6];
    const tip: Point = [x - 4 - spin * 3, low, front(x - 4) - 1];
    const bend: Point = [x + 3, -58, front(x + 3) + 3];
    points.push(
      lock(800 + k, 1.9 + spin * 1.65, 0.38, (v, i) => {
        const q = 1 - v;
        return q * q * root[i] + 2 * q * v * bend[i] + v * v * tip[i];
      }),
    );
  }
  return points;
}

// Clumps cover the head like shingles. Each one arcs away from the side part,
// hugs the skull at its root and stands off it at the tip, over the next root.
function growth() {
  let seed = 7411;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const tufts: Mesh[] = [];
  const count = 420;
  for (let id = 0; id < count; id++) {
    const turn = id * 2.399963;
    const polar = 0.1 + 1.77 * ((id + 0.5) / count) ** 0.6;
    let p: Point = [
      66 * sin(polar) * sin(turn),
      -19 - 82 * cos(polar),
      79 * sin(polar) * cos(turn) - 5,
    ];
    const [x, y, z] = p;
    const front = z / 74;
    const roll = [rand(), rand(), rand(), rand(), rand()] as const;
    // Leave the face and the ears free.
    if (front > 0.4 && y > -58 - 12 * spot((x - 13) / 14, 0)) continue;
    if (y > (front > 0.1 ? -30 : 0)) continue;
    const crownness = 1 - ease(-70, -34, y);
    // Some clumps start left of the part and arc right over it.
    const side = x > 1 + 20 * rand() ? 1 : -1;
    const rimmed = ease(38, 56, -x) * ease(-20, -45, y);
    const length = (15 + crownness * 9 + roll[0] * 11) * (1 - 0.45 * rimmed);
    const lift = 1.2 + crownness * 1.6 + roll[1] * 2.6;
    const drift = (roll[2] - 0.5) * 0.95;
    const bend = (roll[3] - 0.5) * 0.9;
    const path: Point[] = [p];
    for (let i = 1; i <= 10; i++) {
      const armX = p[0] - 17,
        armY = p[1] + 22;
      const arm = Math.hypot(armX, armY) || 1;
      // Around the forehead, sinking toward it on the way.
      const sink =
        (side > 0 ? 0.02 : 0.3) * Math.max(0, -armY / arm) +
        drift +
        bend * (i / 10);
      const step: Point = [
        (-side * armY - sink * armX) / arm,
        (side * armX - sink * armY) / arm,
        0.25 * crownness * front,
      ];
      const size = length / 10 / Math.hypot(...step);
      const n: Point = [
        p[0] + step[0] * size,
        p[1] + step[1] * size,
        p[2] + step[2] * size,
      ];
      // Stay on the skull, which runs straight down below the temples.
      const high = Math.min(0, (n[1] + 19) / 82);
      const ring = Math.sqrt(Math.max(0.02, 1 - high * high));
      const flat = Math.hypot(n[0] / 66, (n[2] + 5) / 79) || 1;
      const radial = Math.hypot(flat, high) || 1;
      if (high > -0.55) {
        n[0] *= ring / flat;
        n[2] = ((n[2] + 5) * ring) / flat - 5;
      } else {
        n[0] /= radial;
        n[1] = -19 + (n[1] + 19) / radial;
        n[2] = (n[2] + 5) / radial - 5;
      }
      p = n;
      path.push(p);
    }
    // Clip the hanging ends above the ear, leaving the short roots below.
    if (path.some(([px, py, pz]) => Math.abs(px) > 55 && py > -4 && pz > -38))
      continue;
    // Keep the notch at the part open, and the temples clear.
    if (
      path.some(
        ([px, py, pz]) =>
          pz > 20 &&
          (px > 3
            ? py > -62 &&
              px < 38 + 15 * Math.sqrt(Math.max(0, Math.min(1, (py + 62) / 32)))
            : py > -52 && px > -55),
      )
    )
      continue;
    const at = (v: number, axis: 0 | 1 | 2) => {
      const t = Math.max(0, Math.min(0.9999, v)) * 10;
      const a = path[Math.floor(t)] ?? p;
      const b = path[Math.floor(t) + 1] ?? p;
      const value = a[axis] + (b[axis] - a[axis]) * (t % 1);
      if (axis === 1) return value + ((value + 19) / 80) * lift * (0.25 + v);
      // The head is squarer than a ball.
      const high = Math.min(0, (a[1] + 19) / 82);
      const middle = axis === 2 ? -5 : 0;
      const wide = 1 + 0.32 * high * high + (lift * (0.25 + v)) / 72;
      return middle + (value - middle) * wide;
    };
    tufts.push(
      lock(
        100 + id,
        4.6 + crownness * 1.2 + roll[4] * 2.6,
        0.35 * crownness * Math.max(0, front),
        at,
      ),
    );
  }
  return tufts;
}

// Round a profile between its sections (Catmull-Rom) so nothing has corners.
function rounded(sections: Section[], spacing: number) {
  const rows: Section[] = [];
  sections.forEach((b, i) => {
    const a = sections[i - 1];
    if (a) {
      const before = sections[i - 2] ?? a;
      const after = sections[i + 1] ?? b;
      const count = Math.ceil((b[0] - a[0]) / spacing);
      for (let j = 1; j < count; j++) {
        const t = j / count;
        const mix = (k: 0 | 1 | 2 | 3) =>
          a[k] +
          0.5 *
            t *
            (b[k] -
              before[k] +
              t *
                (2 * before[k] -
                  5 * a[k] +
                  4 * b[k] -
                  after[k] +
                  t * (3 * (a[k] - b[k]) + after[k] - before[k])));
        rows.push([a[0] + (b[0] - a[0]) * t, mix(1), mix(2), mix(3)]);
      }
    }
    rows.push(b);
  });
  return rows;
}

// The neckline hangs from the back of the neck, swings out over the shoulders
// and drops to a deep round front.
function shirt(thumbnail: boolean) {
  const columns = thumbnail ? 48 : 96;
  const sections = rounded(
    [
      [104, 53, 47, 47],
      [109, 61, 52, 51],
      [119, 78, 59, 57],
      [130, 96, 67, 66],
      [140, 118, 75, 72],
      [152, 141, 82, 76],
      [187, 142, 87, 80],
    ],
    thumbnail ? 6 : 3,
  );
  const mesh = body("shirt", sections, columns, (x, y, z, f) => {
    const front = Math.max(0, f);
    const near = Math.max(0, 1 - (y - 104) / 58);
    return [
      x * (1 + 0.19 * ease(0, 0.3, front) * near ** 2.5),
      y + front ** 0.87 * near * 54,
      z,
    ];
  });
  const stride = columns + 1;
  mesh.vertices.forEach((vertex, k) => {
    const [x, y, z] = vertex.point;
    // Distance from the edge of the collar, for the band and its seams.
    vertex.open = 1000;
    for (let i = 0; i < columns; i++) {
      const [ax, ay] = mesh.vertices[i]?.point ?? vertex.point;
      const [bx, by] = mesh.vertices[i + 1]?.point ?? vertex.point;
      const dx = bx - ax,
        dy = by - ay;
      const along = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
      const t = Math.max(0, Math.min(1, along));
      vertex.open = Math.min(
        vertex.open,
        Math.hypot(x - ax - dx * t, y - ay - dy * t),
      );
    }
    // How much the neckline dials move this spot.
    const row = Math.floor(k / stride) / (sections.length - 1);
    vertex.wind = z > 0 ? (1 - row) ** 2 * ease(0, 0.35, z / 47) : 0;
  });
  return mesh;
}

export function buildModel(thumbnail = false) {
  const head: Section[] = [
    [-91, 1, 0, 1],
    [-86, 27, 28, 36],
    [-79, 43, 43, 59],
    [-65, 57, 56, 70],
    [-46, 63, 62, 73],
    // A nearly straight side down to the angle of the jaw, then a
    // shorter diagonal into the soft curve under the chin.
    [-28, 61.9, 63, 73],
    [-8, 59.6, 62, 72],
    [10, 59, 62, 70],
    [26, 58.2, 61, 65],
    [42, 56.8, 60, 55],
    [50, 55.9, 59, 46],
    [55, 55.2, 58.7, 37],
    [59, 53.7, 58.3, 30],
    [62, 51.5, 58, 25],
    [66, 46.9, 57.7, 20],
    [71, 39.9, 57, 10],
    [77, 31, 55, -1],
    [82, 22.1, 53, -17],
    [85, 15, 51, -28],
    [87.1, 7, 47, -36],
    [87.6, 1, 43, -40],
  ];
  return [
    shirt(thumbnail),
    body(
      "neck",
      rounded(
        [
          [32, 46, 30, 46],
          [62, 49, 32, 45],
          [84, 49.4, 34, 44],
          [94, 49.4, 36, 44],
          [101, 50, 39, 44],
          [106, 51, 40, 44],
          [112, 55.6, 41, 44],
          [119, 62.5, 43, 45],
          [140, 67, 46, 46],
          [166, 68, 50, 48],
        ],
        thumbnail ? 8 : 4,
      ),
      thumbnail ? 40 : 96,
      (x, y, z, f) => {
        // Tendons running from behind the ears to the notch, and the throat.
        const a = Math.abs(x);
        const tendon = a - 42 + (y - 88) * 0.5;
        return [
          x,
          y,
          z +
            Math.max(0, f) *
              (1.8 * spot(tendon / 7, 0) +
                0.6 * spot(x / 8, (y - 112) / 11) -
                1.2 * spot(x / 10, (y - 151) / 9) +
                2.5 * spot((a - 32) / 22, (y - 152) / 5)),
        ];
      },
    ),
    // The rear of the jaw rises into the ear. The front stays deep enough
    // to show the underside of the chin when looking up.
    body(
      "face",
      rounded(head, thumbnail ? 5 : 2.5),
      thumbnail ? 64 : 96,
      (x, y, z) => [x, y - 5.5 * ease(33, 71, y) * ease(47, -13, z), z],
    ),
    ear(-1),
    ear(1),
    ...hair(),
  ];
}
