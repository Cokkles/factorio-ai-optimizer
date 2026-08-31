export interface FactorioWorldSpriteLayerSpec {
  path: string;
  width: number;
  height: number;
  x?: number;
  y?: number;
  scale?: number;
  shift?: readonly [number, number];
}

export interface FactorioWorldSpriteSpec {
  sourceDirection?: number;
  layers: readonly FactorioWorldSpriteLayerSpec[];
}

const layer = (
  path: string,
  width: number,
  height: number,
  options: Omit<FactorioWorldSpriteLayerSpec, "path" | "width" | "height"> = {},
): FactorioWorldSpriteLayerSpec => ({ path: `base/graphics/entity/${path}`, width, height, ...options });

const single = (
  path: string,
  width: number,
  height: number,
  options: Omit<FactorioWorldSpriteLayerSpec, "path" | "width" | "height"> = {},
  sourceDirection = 0,
): FactorioWorldSpriteSpec => ({ sourceDirection, layers: [layer(path, width, height, options)] });

const belt = (tier: "transport-belt" | "fast-transport-belt" | "express-transport-belt"): FactorioWorldSpriteSpec => ({
  sourceDirection: 0,
  // Row three is the north-facing straight belt. The canvas rotates this
  // static world frame; inventory icons are intentionally never used here.
  layers: [layer(`${tier}/${tier}.png`, 128, 128, { y: 256, scale: 0.5 })],
});

const inserter = (name: string): FactorioWorldSpriteSpec => ({
  sourceDirection: 0,
  layers: [
    layer(`${name}/${name}-platform.png`, 105, 79, { scale: 0.5, shift: [0.046875, 0.203125] }),
    layer(`${name}/${name}-hand-base.png`, 32, 136, { scale: 0.25 }),
    layer(`${name}/${name}-hand-closed.png`, name === "bulk-inserter" ? 100 : 72, 164, { scale: 0.25 }),
  ],
});

const machine = (name: string, width: number, height: number, shift: readonly [number, number] = [0, 0]) =>
  single(`${name}/${name}.png`, width, height, { scale: 0.5, shift });

/**
 * Static world-frame metadata for the curated vanilla catalogue.
 *
 * The coordinates mirror Factorio 2.x prototype definitions. Only metadata
 * is shipped; every PNG is read and cropped from the player's installation.
 */
export const factorioWorldSpriteSpecs: Readonly<Record<string, FactorioWorldSpriteSpec>> = {
  "transport-belt": belt("transport-belt"),
  "fast-transport-belt": belt("fast-transport-belt"),
  "express-transport-belt": belt("express-transport-belt"),
  "underground-belt": single("underground-belt/underground-belt-structure.png", 192, 192, { y: 192, scale: 0.5 }),
  "fast-underground-belt": single("fast-underground-belt/fast-underground-belt-structure.png", 192, 192, { y: 192, scale: 0.5 }),
  "express-underground-belt": single("express-underground-belt/express-underground-belt-structure.png", 192, 192, { y: 192, scale: 0.5 }),
  splitter: single("splitter/splitter-north.png", 160, 70, { scale: 0.5, shift: [0.21875, 0] }),
  "fast-splitter": single("fast-splitter/fast-splitter-north.png", 160, 70, { scale: 0.5, shift: [0.21875, 0] }),
  "express-splitter": single("express-splitter/express-splitter-north.png", 160, 70, { scale: 0.5, shift: [0.21875, 0] }),
  "burner-inserter": inserter("burner-inserter"),
  inserter: inserter("inserter"),
  "long-handed-inserter": inserter("long-handed-inserter"),
  "fast-inserter": inserter("fast-inserter"),
  "bulk-inserter": inserter("bulk-inserter"),
  "assembling-machine-1": machine("assembling-machine-1", 214, 226, [0, 0.0625]),
  "assembling-machine-2": machine("assembling-machine-2", 214, 218, [0, 0.125]),
  "assembling-machine-3": machine("assembling-machine-3", 214, 237, [0, -0.0234375]),
  "stone-furnace": machine("stone-furnace", 151, 146, [-0.0078125, 0.1875]),
  "steel-furnace": machine("steel-furnace", 171, 174, [-0.0390625, 0.0625]),
  "electric-furnace": machine("electric-furnace", 239, 219, [0.0234375, 0.1796875]),
  "chemical-plant": single("chemical-plant/chemical-plant.png", 220, 292, { scale: 0.5, shift: [0.015625, -0.28125] }),
  "oil-refinery": single("oil-refinery/oil-refinery.png", 386, 430, { scale: 0.5, shift: [0, -0.234375] }),
  centrifuge: single("centrifuge/centrifuge-C.png", 237, 214, { scale: 0.5, shift: [-0.0078125, -0.828125] }),
  lab: single("lab/lab.png", 194, 174, { scale: 0.5, shift: [0, 0.046875] }),
  "burner-mining-drill": single("burner-mining-drill/burner-mining-drill-N.png", 173, 188, { scale: 0.5, shift: [0.0859375, 0.015625] }),
  "electric-mining-drill": single("electric-mining-drill/electric-mining-drill-N.png", 190, 208, { scale: 0.5, shift: [0, -0.125] }),
  "small-electric-pole": single("small-electric-pole/small-electric-pole.png", 72, 220, { scale: 0.5, shift: [0.046875, -1.328125] }),
  "medium-electric-pole": single("medium-electric-pole/medium-electric-pole.png", 84, 252, { scale: 0.5, shift: [0.109375, -1.375] }),
  "big-electric-pole": single("big-electric-pole/big-electric-pole.png", 148, 312, { scale: 0.5, shift: [0, -1.59375] }),
  substation: single("substation/substation.png", 138, 270, { scale: 0.5, shift: [0, -0.96875] }),
  boiler: single("boiler/boiler-N-idle.png", 269, 221, { scale: 0.5, shift: [-0.0390625, 0.1640625] }),
  "steam-engine": single("steam-engine/steam-engine-H.png", 352, 257, { scale: 0.5, shift: [0.03125, -0.1484375] }, 4),
  "solar-panel": single("solar-panel/solar-panel.png", 230, 224, { scale: 0.5, shift: [-0.09375, 0.109375] }),
  accumulator: single("accumulator/accumulator.png", 130, 189, { scale: 0.5, shift: [0, -0.34375] }),
  pipe: single("pipe/pipe-straight-vertical-single.png", 160, 160, { scale: 0.5 }),
  "pipe-to-ground": single("pipe-to-ground/pipe-to-ground-up.png", 128, 128, { scale: 0.5 }),
  pump: single("pump/pump-north.png", 103, 164, { scale: 0.5, shift: [0.25, -0.0265625] }),
  "storage-tank": single("storage-tank/storage-tank.png", 219, 235, { scale: 0.5, shift: [-0.0078125, -0.0390625] }),
  "offshore-pump": single("offshore-pump/offshore-pump_North.png", 90, 162, { scale: 0.5, shift: [-0.03125, -0.46875] }),
  "wooden-chest": single("wooden-chest/wooden-chest.png", 62, 72, { scale: 0.5, shift: [0.015625, -0.0625] }),
  "iron-chest": single("iron-chest/iron-chest.png", 66, 76, { scale: 0.5, shift: [-0.015625, -0.015625] }),
  "steel-chest": single("steel-chest/steel-chest.png", 64, 80, { scale: 0.5, shift: [-0.0078125, -0.015625] }),
  "logistic-chest-passive-provider": single("logistic-chest/passive-provider-chest.png", 66, 74, { scale: 0.5, shift: [0, -0.0625] }),
  "logistic-chest-storage": single("logistic-chest/storage-chest.png", 66, 74, { scale: 0.5, shift: [0, -0.0625] }),
  "logistic-chest-requester": single("logistic-chest/requester-chest.png", 66, 74, { scale: 0.5, shift: [0, -0.0625] }),
  roboport: single("roboport/roboport-base.png", 228, 277, { scale: 0.5, shift: [0.0625, -0.0703125] }),
  "straight-rail": {
    sourceDirection: 0,
    layers: [
      layer("rails/rail/rail-ties.png", 256, 256, { y: 256, scale: 0.5 }),
      layer("rails/rail/rail-backplates.png", 256, 256, { y: 256, scale: 0.5 }),
      layer("rails/rail/rail-metals.png", 256, 256, { y: 256, scale: 0.5 }),
    ],
  },
  "curved-rail-a": {
    sourceDirection: 0,
    layers: [
      layer("rails/rail/rail-ties.png", 512, 512, { x: 2048, y: 1536, scale: 0.5 }),
      layer("rails/rail/rail-backplates.png", 512, 512, { x: 2048, y: 1536, scale: 0.5 }),
      layer("rails/rail/rail-metals.png", 512, 512, { x: 2048, y: 1536, scale: 0.5 }),
    ],
  },
  "rail-signal": single("rail-signal/rail-signal.png", 128, 128, { scale: 0.5 }),
  "rail-chain-signal": single("rail-chain-signal/rail-chain-signal.png", 100, 98, { scale: 0.5, shift: [0.015625, 0] }),
  "train-stop": single("train-stop/train-stop-ground.png", 386, 377, { scale: 0.5, shift: [0, -0.0234375] }),
  "stone-wall": single("wall/wall-single.png", 64, 86, { scale: 0.5, shift: [0, -0.15625] }),
  gate: single("gate/gate-vertical.png", 78, 120, { scale: 0.5, shift: [-0.03125, -0.40625] }),
  "gun-turret": single("gun-turret/gun-turret-base.png", 150, 118, { scale: 0.5, shift: [0.015625, -0.03125] }),
  "laser-turret": single("laser-turret/laser-turret-base.png", 138, 104, { scale: 0.5, shift: [-0.015625, 0.0625] }),
  radar: single("radar/radar.png", 196, 254, { scale: 0.5, shift: [0.03125, -0.5] }),
};

export function worldSpriteRotation(direction: number | undefined, sourceDirection = 0): number {
  return (((direction ?? 0) - sourceDirection) * Math.PI) / 8;
}

