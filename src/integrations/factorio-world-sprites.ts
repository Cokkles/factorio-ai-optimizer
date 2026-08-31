import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  factorioWorldSpriteSpecs,
  type FactorioWorldSpriteLayerSpec,
} from "../core/factorio-world-sprites.ts";

interface NativeWorldSpriteBundle {
  dataPath: string;
  sprites: Array<{ key: string; dataUrl: string }>;
  missing: string[];
}

export interface FactorioWorldSpriteLayer {
  dataUrl: string;
  width: number;
  height: number;
  scale: number;
  shift: readonly [number, number];
}

export interface FactorioWorldSprite {
  sourceDirection: number;
  layers: FactorioWorldSpriteLayer[];
}

export interface FactorioWorldSpriteBundle {
  dataPath: string;
  sprites: Record<string, FactorioWorldSprite>;
  missing: string[];
}

const requestFor = (name: string, index: number, sprite: FactorioWorldSpriteLayerSpec) => ({
  key: `${name}:${index}`,
  spritePath: sprite.path,
  x: sprite.x ?? 0,
  y: sprite.y ?? 0,
  width: sprite.width,
  height: sprite.height,
});

export async function loadLocalFactorioWorldSprites(
  names: readonly string[],
  factorioDataPath?: string,
): Promise<FactorioWorldSpriteBundle> {
  if (!isTauri()) throw new Error("Local Factorio world sprites are available in the packaged desktop app.");
  const uniqueNames = [...new Set(names)].filter((name) => factorioWorldSpriteSpecs[name]);
  const native = await invoke<NativeWorldSpriteBundle>("load_factorio_world_sprites", {
    requests: uniqueNames.flatMap((name) => factorioWorldSpriteSpecs[name]!.layers.map((sprite, index) => requestFor(name, index, sprite))),
    factorioDataPath: factorioDataPath?.trim() || null,
  });
  const decoded = new Map(native.sprites.map((sprite) => [sprite.key, sprite.dataUrl]));
  const sprites: Record<string, FactorioWorldSprite> = {};
  for (const name of uniqueNames) {
    const spec = factorioWorldSpriteSpecs[name]!;
    const layers = spec.layers.flatMap((sprite, index): FactorioWorldSpriteLayer[] => {
      const dataUrl = decoded.get(`${name}:${index}`);
      return dataUrl ? [{
        dataUrl,
        width: sprite.width,
        height: sprite.height,
        scale: sprite.scale ?? 1,
        shift: sprite.shift ?? [0, 0],
      }] : [];
    });
    if (layers.length === spec.layers.length) sprites[name] = { sourceDirection: spec.sourceDirection ?? 0, layers };
  }
  return { dataPath: native.dataPath, sprites, missing: native.missing };
}

