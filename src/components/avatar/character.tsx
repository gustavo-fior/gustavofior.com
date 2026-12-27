"use client";

import { DialRoot, useDialKitController } from "dialkit";
import "dialkit/styles.css";
import Avatar from "./avatar";
import { defaultLook as base, headShapes, type Look } from "./look";

type Range = [number, number, number, number];
const color = (value: string) => ({
  type: "color" as const,
  default: value,
  allowGradient: false as const,
});
const range = (value: number, min: number, max: number, step = 0.01): Range => [
  value,
  min,
  max,
  step,
];

// Folders are only for the panel. Keys match the fields of Look.
const lookDials = {
  face: {
    headShape: {
      type: "select" as const,
      options: Object.keys(headShapes),
      default: base.headShape as string,
    },
    width: range(base.width, 0.9, 1.12),
    taper: range(base.taper, 0, 1),
    jaw: range(base.jaw, 0.9, 1.12),
    chin: range(base.chin, 0.85, 1.15),
    chinWidth: range(base.chinWidth, 0.7, 1.4),
    jawCorner: range(base.jawCorner, 0, 2),
    chinRound: range(base.chinRound, 0, 1),
    relief: range(base.relief, 0, 1),
    sidePlane: range(base.sidePlane, 0, 1),
    definition: range(base.definition, 0, 1.2),
    ears: range(base.ears, 0.7, 1.2),
    neck: range(base.neck, 0.84, 1.1),
    jawLine: range(base.jawLine, 0, 2),
    neckDetail: range(base.neckDetail, 0, 2),
    nose: range(base.nose, 0.5, 1.5),
    noseShade: range(base.noseShade, 0, 1),
    bridge: range(base.bridge, 0, 2),
    planes: range(base.planes, 0, 1),
  },
  eyes: {
    spacing: range(base.spacing, 25, 33, 0.5),
    eyeSize: range(base.eyeSize, 0.85, 1.25),
    openness: range(base.openness, 0.55, 1.4),
    squint: range(base.squint, 0, 1),
    eyeTilt: range(base.eyeTilt, -1, 1),
    eyeUneven: range(base.eyeUneven, -1, 1),
    eyeColor: color(base.eyeColor),
    irisSize: range(base.irisSize, 0.8, 1.25),
    lidFold: range(base.lidFold, 0, 2),
    lashes: range(base.lashes, 0.3, 2),
    socket: range(base.socket, 0, 1),
    eyeBags: range(base.eyeBags, 0, 1),
    browHeight: range(base.browHeight, -5, 5, 0.5),
    browWeight: range(base.browWeight, 0.5, 1.5),
    browArch: range(base.browArch, 0, 2),
    browTail: range(base.browTail, 0, 2),
    browHairs: range(base.browHairs, 0, 1),
    browSoft: range(base.browSoft, 0, 2),
    browColor: color(base.browColor),
  },
  mouth: {
    mouthWidth: range(base.mouthWidth, 0.8, 1.2),
    curve: range(base.curve, 0.2, 1.6),
    mouthUneven: range(base.mouthUneven, -1, 1),
    lips: range(base.lips, 0, 1),
    dimples: range(base.dimples, 0, 1),
    smileLines: range(base.smileLines, 0, 1),
  },
  skin: {
    skinColor: color(base.skinColor),
    shadeColor: color(base.shadeColor),
    blush: range(base.blush, 0, 1),
    freckles: range(base.freckles, 0, 1),
    brushwork: range(base.brushwork, 0, 1),
  },
  hair: {
    hairColor: color(base.hairColor),
    volume: range(base.volume, 0.9, 1.08),
    fringe: range(base.fringe, -8, 9, 0.5),
    sweep: range(base.sweep, -10, 10, 0.5),
    part: range(base.part, -10, 20, 0.5),
    temple: range(base.temple, 0, 2),
    tufts: range(base.tufts, 0.6, 1.2),
    spikes: range(base.spikes, 0, 2),
    clumps: range(base.clumps, 0, 2),
    clumpSize: range(base.clumpSize, 0.5, 1.6),
    strands: range(base.strands, 0, 1.5),
    strandWidth: range(base.strandWidth, 0.5, 2),
    strandWave: range(base.strandWave, 0, 2),
    chop: range(base.chop, 0, 2),
    blocks: range(base.blocks, 0, 2),
    contrast: range(base.contrast, 0.2, 1.6),
  },
  outfit: {
    outfitColor: color(base.outfitColor),
    collarWidth: range(base.collarWidth, 0.85, 1.15),
    collarDrop: range(base.collarDrop, -12, 12, 0.5),
    collarBand: range(base.collarBand, 0.4, 1.6),
    folds: range(base.folds, 0, 2),
  },
  light: {
    _collapsed: true,
    light: range(base.light, -0.8, 0.8),
    split: range(base.split, 0, 1),
    shadow: range(base.shadow, 0, 1.6),
    gloss: range(base.gloss, 0, 3),
    brightness: range(base.brightness, -0.16, 0.16),
    patches: range(base.patches, 0, 1),
    texture: range(base.texture, 0, 2),
    pixels: range(base.pixels, 0, 5, 0.1),
    outline: range(base.outline, 0, 3, 1),
  },
};

export default function Character(props: React.ComponentProps<typeof Avatar>) {
  const { values } = useDialKitController("Character", lookDials, {
    id: "avatar-painted-134",
    persist: true,
  });
  const look = Object.assign({}, ...Object.values(values)) as Look;
  return (
    <>
      <Avatar {...props} look={look} />
      <DialRoot />
      <style>
        {".dialkit-folder-inner { overscroll-behavior: auto !important; }"}
      </style>
    </>
  );
}
