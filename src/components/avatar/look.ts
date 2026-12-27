// Everything that can be tuned about the character. The Character panel edits these
// values, the renderer reads them.

// Angles in radians, gaze in [-1, 1], expressions in [0, 1]. A breeze of 1
// moves the tips about a pixel and a half at home-page size; it may go below 0.
export interface Pose {
  yaw: number;
  pitch: number;
  roll: number;
  gazeX: number;
  gazeY: number;
  blink: number;
  /** Below 0 the corners of the mouth turn down. */
  smile: number;
  breeze: number;
  /** Closes one eye. */
  wink: number;
  /** Lets both lids sink, slower and heavier than a blink. */
  doze: number;
  /** Knits the brows and hardens the eyes. */
  annoyed: number;
  /** Slides the glasses down from the forehead as they fade in. */
  glasses: number;
  /** A surf: soaked hair, skin caught by the sun, sunscreen under the eyes. */
  wet: number;
}

// Skin after a day in the sun, as a tint over its usual colour.
export const SUNBURN = [0.98, 0.91, 0.88] as const;

export const neutral: Pose = {
  yaw: 0,
  pitch: 0,
  roll: 0,
  gazeX: 0,
  gazeY: 0,
  blink: 0,
  smile: 0.75,
  breeze: 0,
  wink: 0,
  doze: 0,
  annoyed: 0,
  glasses: 0,
  wet: 0,
};

// Half widths at the forehead, cheeks, jaw and chin, then the length below the
// eyes, all relative to the sculpted head.
export const headShapes = {
  original: [1, 1, 1, 1, 1],
  oval: [0.98, 0.98, 0.93, 0.86, 1.03],
  round: [1, 1.04, 1.06, 1.04, 0.94],
  square: [1, 1, 1.06, 1.22, 0.99],
  long: [0.95, 0.95, 0.95, 0.96, 1.08],
  heart: [1.04, 1.02, 0.95, 0.76, 1.01],
} as const;
export type HeadShape = keyof typeof headShapes;

export interface Look {
  // Face
  headShape: HeadShape;
  width: number;
  jaw: number;
  /** Widens the face toward the ears and hair, and slims it below. */
  taper: number;
  /** Length of the chin. */
  chin: number;
  chinWidth: number;
  /** Pushes the corners of the jaw out, so the outline turns sharply there. */
  jawCorner: number;
  /** 0 leaves the chin broad and flat, 1 is a ball. */
  chinRound: number;
  /** 0 leaves the light to the paint, 1 lights the sculpt on top of it. */
  relief: number;
  /** Soft shading around the temples, cheeks and jaw. */
  sidePlane: number;
  /** Loose brush strokes across the skin. */
  brushwork: number;
  /** How carved the cheeks, muzzle and chin are. */
  definition: number;
  ears: number;
  neck: number;
  /** Weight of the line under the jaw. */
  jawLine: number;
  /** Throat, tendons and the light between them. */
  neckDetail: number;
  nose: number;
  noseShade: number;
  /** Light strip down the bridge of the nose. */
  bridge: number;
  /** Strength of the painted light and shade planes on the face. */
  planes: number;
  // Eyes
  spacing: number;
  eyeSize: number;
  openness: number;
  /** Raises the lower lid. */
  squint: number;
  /** Lifts the outer corners, or drops them below zero. */
  eyeTilt: number;
  /** Sets one eye lower and lets it close a little more. */
  eyeUneven: number;
  eyeColor: string;
  irisSize: number;
  /** The fold above the lashes. */
  lidFold: number;
  lashes: number;
  /** Shade between brow and lid. */
  socket: number;
  eyeBags: number;
  browHeight: number;
  browWeight: number;
  /** How far the outer ends drop. */
  browArch: number;
  /** Thickness of the outer ends. */
  browTail: number;
  /** How clearly single hairs show in the brows. */
  browHairs: number;
  /** How far the edge of the brows blurs into the skin. */
  browSoft: number;
  browColor: string;
  // Mouth
  mouthWidth: number;
  curve: number;
  /** Lifts one corner of the mouth and drops the other. */
  mouthUneven: number;
  lips: number;
  dimples: number;
  /** Weight of the smile lines. */
  smileLines: number;
  // Skin
  skinColor: string;
  /** Skin on the side away from the light. */
  shadeColor: string;
  blush: number;
  freckles: number;
  // Hair
  hairColor: string;
  volume: number;
  fringe: number;
  sweep: number;
  /** Moves the parting across the head. */
  part: number;
  /** How far the hairline opens up right of the part. */
  temple: number;
  /** Length of the tufts. */
  tufts: number;
  /** Length of the short tufts around the outline. */
  spikes: number;
  /** How clearly clumps of hair stand apart, and how wide they are. */
  clumps: number;
  clumpSize: number;
  /** Fine strands that arc away from the parting, over the clumps. */
  strands: number;
  strandWidth: number;
  /** How much strands waver. */
  strandWave: number;
  /** Breaks strands into short blocks. */
  chop: number;
  /** Size of the blocks hair is painted in, 0 for fine strands. */
  blocks: number;
  contrast: number;
  // Outfit
  outfitColor: string;
  /** How far the neckline stands off the neck, and how low it hangs. */
  collarWidth: number;
  collarDrop: number;
  /** Width of the ribbed band. */
  collarBand: number;
  folds: number;
  // Light
  light: number;
  /** How much of the far side of the face falls into shade. */
  split: number;
  brightness: number;
  /** How dark shadows get. */
  shadow: number;
  /** Shine on skin and hair. */
  gloss: number;
  /** Breaks the light on skin into flat patches with hard edges. */
  patches: number;
  texture: number;
  /** Size of the painted pixels, 0 for a smooth finish. */
  pixels: number;
  outline: number;
}

export interface Motion {
  /** Off keeps the head still. Eyes, blinks and hair still move. */
  moveHead: boolean;
  /** How far the head turns toward the cursor. */
  follow: number;
  /** Seconds the head takes to catch up. */
  lag: number;
  /** Average seconds between blinks and gusts. */
  blinkEvery: number;
  breezeEvery: number;
  breeze: number;
  /** Slow sway while nothing else happens. */
  sway: number;
}

export const defaultLook: Look = {
  headShape: "oval",
  width: 0.97,
  jaw: 1.045,
  taper: 0.39,
  chin: 0.9,
  chinWidth: 1.1,
  jawCorner: 0.77,
  chinRound: 0.42,
  relief: 0.12,
  sidePlane: 1,
  brushwork: 0.25,
  definition: 0.49,
  ears: 1,
  neck: 0.94,
  jawLine: 1.1,
  neckDetail: 0.6,
  nose: 1.04,
  noseShade: 1,
  bridge: 0.5,
  planes: 0.6,
  spacing: 27.5,
  eyeSize: 0.88,
  openness: 0.85,
  squint: 0.58,
  eyeTilt: -0.15,
  eyeUneven: 0.06,
  eyeColor: "#315d7a",
  irisSize: 1.09,
  lidFold: 1.24,
  lashes: 0.77,
  socket: 0.87,
  eyeBags: 0.97,
  browHeight: -1.2,
  browWeight: 1.43,
  browArch: 0.62,
  browTail: 1.08,
  browHairs: 0.58,
  browSoft: 0.73,
  browColor: "#904914",
  mouthWidth: 1.06,
  curve: 0.95,
  mouthUneven: 0.46,
  lips: 0.73,
  dimples: 0.35,
  smileLines: 0.3,
  skinColor: "#f6c19e",
  shadeColor: "#bb9075",
  blush: 0,
  freckles: 0,
  hairColor: "#bc7831",
  volume: 0.98,
  fringe: -7,
  sweep: -10,
  part: 5,
  temple: 0.78,
  tufts: 0.95,
  spikes: 0.86,
  clumps: 1,
  clumpSize: 1.35,
  strands: 0.7,
  strandWidth: 1.3,
  strandWave: 1.08,
  chop: 0.4,
  blocks: 0,
  contrast: 1.6,
  outfitColor: "#1d1d20",
  collarWidth: 1.02,
  collarDrop: -3,
  collarBand: 0.78,
  folds: 0.35,
  light: -0.69,
  split: 0.7,
  brightness: 0.015,
  shadow: 0.57,
  gloss: 1.12,
  patches: 1,
  texture: 0,
  pixels: 0,
  outline: 1,
};

export const defaultMotion: Motion = {
  moveHead: true,
  follow: 1,
  lag: 0.15,
  blinkEvery: 3.5,
  breezeEvery: 3.4,
  breeze: 2.4,
  sway: 0.35,
};
