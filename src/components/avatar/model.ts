// Portrait coordinates in the front view. Y runs down, Z points toward the viewer.
export type Point = [number, number, number];
export type Part = "face" | "ear" | "neck" | "shirt" | "hair";
// Angles in radians, gaze in [-1, 1], expressions and breeze in [0, 1].
export interface Pose {
  yaw: number;
  pitch: number;
  roll: number;
  gazeX: number;
  gazeY: number;
  blink: number;
  smile: number;
  breeze: number;
}
export const neutral: Pose = {
  yaw: 0,
  pitch: 0,
  roll: 0,
  gazeX: 0,
  gazeY: 0,
  blink: 0,
  smile: 0.65,
  breeze: 0,
};

export const appearance = {
  width: 1,
  jaw: 1,
  chin: 1,
  ears: 0.95,
  neck: 1,
  nose: 1,
  spacing: 29,
  eyeSize: 1,
  openness: 0.97,
  browHeight: 0,
  browWeight: 0.84,
  mouthWidth: 1,
  dimples: 1,
  fringe: 0,
  volume: 1.05,
  sweep: 0,
  copper: 0,
  skin: 0,
  shirt: 0,
  light: -0.34,
  brightness: 0,
  texture: 1,
};
export type Appearance = typeof appearance;

type Vertex = {
  point: Point;
  normal: Point;
  wind: number;
  screen: Point;
  light: number;
};

export interface Mesh {
  part: Part;
  vertices: Vertex[];
  triangles: [Vertex, Vertex, Vertex][];
  tone: number;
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
  tone = 0,
  wind = 0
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
      vertices.push({
        point: sample(u, v),
        normal: cross(tangent, down),
        wind: wind * v * v,
        screen: [0, 0, 0],
        light: 0,
      });
      if (i && j) {
        const a = vertices[k - stride - 1],
          b = vertices[k - stride],
          c = vertices[k],
          d = vertices[k - 1];
        if (a && b && c && d) triangles.push([a, b, c], [a, c, d]);
      }
    }
  return { part, vertices, triangles, tone };
}

// Horizontal sections [height, half width, front depth, back depth].
type Section = [number, number, number, number];
function body(
  part: Part,
  sections: Section[],
  detail: number,
  sculpt?: (x: number, y: number, z: number, front: number) => Point
) {
  return surface(part, detail, sections.length - 1, (u, v) => {
    const row = Math.max(
      0,
      Math.min(sections.length - 1, v * (sections.length - 1))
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

function face(x: number, y: number, z: number, front: number): Point {
  if (front <= 0) return [x, y, z];
  const a = Math.abs(x);
  // Flatten the facial plane, then form the sockets, cheekbones, nose and chin.
  z +=
    front * (1 - front) * 36 -
    4 * spot((a - 28) / 17, (y + 7) / 10) +
    2 * spot((a - 33) / 19, (y - 11) / 14) +
    3 * spot((a - 23) / 21, (y + 22) / 7) +
    12 * spot(x / 8, (y - 7) / 24) +
    12 * spot(x / 10, (y - 21) / 7) +
    7 * spot((a - 10) / 5, (y - 23) / 5) +
    4 * spot(x / 29, (y - 40) / 12) -
    1.2 * spot((a - 33) / 5, (y - 38) / 6) +
    3 * spot(x / 22, (y - 68) / 12);
  return [x, y, z];
}

function ear(side: number) {
  // Rounded helix at the top, narrowing into an attached lobe.
  const profile: Section[] = [
    [-2, 1, 7, -5],
    [-1, 4, 11, -1],
    [3, 8, 14, 2],
    [10, 10.5, 15, 4],
    [17, 11.5, 16, 5],
    [25, 10, 16, 5],
    [32, 8, 15, 4],
    [38, 6, 14, 2],
    [42, 3, 11, -2],
    [43, 1, 8, -5],
  ];
  return body("ear", profile, 32, (x, y, z, f) => {
    const center = side * (69.4 - 0.25 * y);
    const bowl = 6 * spot((x * side - 2) / 6, (y - 17) / 12);
    return [x + center, y + (side > 0 ? 1 : -1), z - Math.max(0, f) * bowl];
  });
}

// Curve the hairline around the temples and leave a part above the right brow.
function hair() {
  const crown = surface(
    "hair",
    220,
    36,
    (u, v) => {
      const t = u * PI * 2,
        f = cos(t),
        side = sin(t);
      const across = side * 69;
      const part = spot((across - 28) / 15, 0);
      const wave = sin(t * 49) * 3 + sin(t * 19) * 2.1 + sin(t * 81) * 2.6;
      const edge =
        -55 -
        9 * part -
        5 * spot((across + 29) / 11, 0) +
        wave +
        58 / (1 + Math.exp((f - 0.49) * 42)) +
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
      return [
        (66 + tuft + chop + 5 * spot((h - 1.03) / 0.38, 0)) * side * r,
        -19 - 80 * cos(h) + tuft * r * (1 - v) + peaks + 3 * side * r,
        (79 + tuft) * f * r - 5,
      ];
    },
    0,
    1
  );
  for (const vertex of crown.vertices) {
    const [x, , z] = vertex.point;
    vertex.wind *= Math.max(0, z / 64) * (1 - Math.abs(x) / 80);
  }
  // Flat tapered wisps break up the outline and cross the forehead diagonally.
  const locks = [crown];
  const guides: [Point, Point, Point, number][] = [
    [[-32, -74, 45], [-49, -63, 63], [-55, -29, 34], 6],
    [[-15, -67, 60], [-34, -57, 74], [-39, -44, 55], 3],
    [[7, -65, 69], [-7, -51, 75], [-17, -46, 67], 4],
    [[27, -69, 60], [17, -55, 78], [2, -43, 68], 6],
    [[32, -74, 56], [28, -61, 71], [9, -43, 68], 4],
    [[35, -75, 48], [11, -72, 80], [-8, -43, 72], 8],
    [[22, -71, 59], [5, -68, 82], [-16, -47, 71], 6],
    [[9, -71, 56], [-13, -67, 78], [-24, -46, 65], 4],
    [[-13, -79, 55], [-31, -66, 74], [-42, -40, 55], 5],
    [[-19, -78, 48], [-40, -67, 67], [-53, -45, 46], 6],
    [[-15, -84, 41], [-47, -80, 58], [-60, -57, 39], 6],
    [[-9, -88, 35], [-39, -89, 51], [-66, -64, 22], 5],
    [[6, -91, 34], [-32, -91, 42], [-61, -80, 21], 6],
    [[5, -92, 22], [-26, -97, 37], [-55, -93, 14], 5],
    [[26, -88, 25], [3, -99, 33], [-26, -99, 17], 6],
    [[31, -87, 23], [9, -106, 25], [-7, -103, 12], 5],
    [[-10, -88, 24], [-24, -98, 29], [-36, -104, 18], 2.5],
    [[33, -80, 29], [26, -96, 33], [9, -108, 19], 2.5],
    [[-43, -73, 33], [-69, -68, 27], [-71, -47, 15], 5],
    [[-46, -68, 29], [-70, -56, 30], [-72, -36, 16], 5],
    [[-58, -55, 24], [-72, -44, 19], [-69, -25, 17], 4],
    [[42, -78, 34], [62, -70, 40], [67, -49, 23], 5],
    [[50, -77, 28], [63, -61, 37], [70, -57, 18], 4],
    [[57, -58, 30], [70, -45, 34], [69, -27, 20], 4],
    [[-19, -62, 66], [-32, -49, 68], [-38, -44, 58], 2],
    [[18, -64, 69], [-6, -47, 78], [-23, -43, 70], 1.5],
    [[27, -64, 72], [11, -47, 79], [0, -37, 73], 3],
    [[-38, -66, 52], [-53, -45, 49], [-58, -26, 36], 1.5],
    [[-44, -63, 47], [-55, -46, 42], [-57, -29, 37], 3],
    [[-26, -67, 68], [-46, -54, 60], [-50, -37, 48], 3.6],

    [[-26, -83, 36], [-38, -97, 25], [-55, -96, 20], 2.5],
    [[-32, -78, 36], [-51, -88, 25], [-57, -87, 18], 3],

    [[-29, -68, 65], [-55, -61, 48], [-55, -28, 38], 4],
    [[-10, -77, 65], [-34, -61, 71], [-46, -38, 56], 3.1],
    [[-5, -71, 69], [-25, -55, 74], [-41, -39, 63], 3.5],
    [[18, -66, 72], [5, -48, 79], [-17, -42, 73], 3],
    [[22, -69, 74], [11, -46, 77], [-9, -40, 72], 1.6],
    [[23, -68, 74], [18, -53, 75], [0, -40, 73], 2],
    [[31, -70, 65], [18, -51, 73], [8, -39, 72], 3],
    [[29, -66, 65], [52, -65, 45], [60, -40, 35], 5],
  ];
  for (const [root, bend, tip, width] of guides) {
    locks.push(
      surface(
        "hair",
        6,
        10,
        (u, v) => {
          const q = 1 - v;
          const at = (i: 0 | 1 | 2) =>
            q * q * root[i] + 2 * q * v * bend[i] + v * v * tip[i];
          const dx = tip[0] - root[0],
            dy = tip[1] - root[1];
          const offset =
            ((u * 2 - 1) * width * Math.sqrt(Math.max(0, q))) /
            Math.hypot(dx, dy);
          return [
            at(0) + dy * offset,
            at(1) - dx * offset,
            at(2) + sin(u * PI) * 3 * q,
          ];
        },
        0,
        0.65
      )
    );
  }
  return locks;
}

export function buildModel() {
  const head: Section[] = [
    [-91, 1, 0, 1],
    [-86, 27, 28, 36],
    [-79, 46, 43, 59],
    [-65, 57, 55, 70],
    [-46, 62, 61, 73],
    [-25, 62, 63, 73],
    [-8, 61, 62, 72],
    [10, 60, 62, 70],
    [26, 58, 61, 65],
    [46, 55, 59, 53],
    [59, 52, 57, 37],
    [66, 46, 56, 22],
    [74, 34, 54, 9],
    [81, 23, 51, -6],
    [85, 16, 46, -18],
    [86, 6, 40, -23],
    [86.5, 1, 32, -30],
  ];
  // Add enough sections for the smaller facial forms.
  const rows: Section[] = [];
  for (const b of head) {
    const a = rows[rows.length - 1];
    if (a) {
      const count = Math.ceil((b[0] - a[0]) / 2);
      for (let j = 1; j < count; j++) {
        const mix = (k: 0 | 1 | 2 | 3) => a[k] + ((b[k] - a[k]) * j) / count;
        rows.push([mix(0), mix(1), mix(2), mix(3)]);
      }
    }
    rows.push(b);
  }
  return [
    body(
      "shirt",
      [
        [104, 54, 49, 48],
        [111, 64, 55, 53],
        [125, 83, 63, 61],
        [140, 111, 74, 73],
        [154, 141, 82, 76],
        [184, 141, 87, 80],
      ],
      64,
      (x, y, z, f) => [
        x,
        y + Math.max(f, 0) ** 1.25 * Math.max(0, 161 - y) * 0.91,
        z,
      ]
    ),
    body(
      "neck",
      [
        [32, 47, 35, 46],
        [97, 49, 40, 44],
        [108, 54, 43, 44],
        [120, 54, 45, 44],
        [162, 54, 45, 45],
      ],
      48
    ),
    body("face", rows, 112, face),
    ear(-1),
    ear(1),
    ...hair(),
  ];
}
