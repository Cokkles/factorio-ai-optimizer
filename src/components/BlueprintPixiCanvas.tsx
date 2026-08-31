import { useEffect, useMemo, useRef, useState } from "react";
import {
  Application,
  Container,
  Graphics,
  Sprite,
  Text,
  Texture,
} from "pixi.js";
import {
  createDragPlacements,
  mergeEditorSelection,
  selectionInMarquee,
  type EditorPlacement,
  type EditorPoint,
} from "../core/blueprint-editor-interactions.ts";
import {
  blueprintRenderBounds,
  createBlueprintRenderModel,
  fitBlueprintCamera,
  type BlueprintCamera,
  type BlueprintRenderEntity,
} from "../core/blueprint-render-model.ts";
import type {
  BlueprintEntity,
  BlueprintEntityCategory,
} from "../core/blueprint-types.ts";
import type { BlueprintReferenceLayer } from "../core/blueprint-workspace.ts";
import type { FactorioWorldSprite } from "../integrations/factorio-world-sprites.ts";

const TILE = 32;
const categoryColors: Record<BlueprintEntityCategory, number> = {
  machine: 0xd88742,
  belt: 0x5a7898,
  inserter: 0xe2b650,
  power: 0x6ac887,
  fluid: 0x4ca9b8,
  rail: 0xa19586,
  logistics: 0xb178ca,
  defense: 0xcc6860,
  other: 0x79817d,
};

interface PixiRuntime {
  app: Application;
  world: Container;
}
type Interaction =
  | {
      kind: "pan";
      pointerId: number;
      screen: EditorPoint;
      camera: BlueprintCamera;
    }
  | {
      kind: "place";
      pointerId: number;
      start: EditorPoint;
      current: EditorPoint;
    }
  | {
      kind: "marquee";
      pointerId: number;
      start: EditorPoint;
      current: EditorPoint;
      base: number[];
      additive: boolean;
    }
  | {
      kind: "move";
      pointerId: number;
      start: EditorPoint;
      current: EditorPoint;
      ids: number[];
    };

export interface BlueprintPixiCanvasProps {
  entities: readonly BlueprintEntity[];
  selection: readonly number[];
  worldSprites: Readonly<Record<string, FactorioWorldSprite>>;
  referenceLayer?: BlueprintReferenceLayer;
  camera: BlueprintCamera;
  tool: string;
  focused: boolean;
  onCameraChange: (camera: BlueprintCamera) => void;
  onSelectionChange: (selection: number[]) => void;
  onPlace: (placements: EditorPlacement[]) => void;
  onMove: (ids: number[], deltaX: number, deltaY: number) => void;
  onFocusChange: (focused: boolean) => void;
  onReady?: () => void;
}

function drawGrid(world: Container, model: readonly BlueprintRenderEntity[]) {
  const bounds = blueprintRenderBounds(model);
  const minX = Math.floor(Math.min(bounds?.minX ?? -20, -20) - 20);
  const maxX = Math.ceil(Math.max(bounds?.maxX ?? 20, 20) + 20);
  const minY = Math.floor(Math.min(bounds?.minY ?? -15, -15) - 20);
  const maxY = Math.ceil(Math.max(bounds?.maxY ?? 15, 15) + 20);
  const grid = new Graphics();
  for (let x = minX; x <= maxX; x++)
    grid.moveTo(x * TILE, minY * TILE).lineTo(x * TILE, maxY * TILE);
  for (let y = minY; y <= maxY; y++)
    grid.moveTo(minX * TILE, y * TILE).lineTo(maxX * TILE, y * TILE);
  grid.stroke({ color: 0x71808a, width: 1, alpha: 0.18 });
  grid
    .moveTo(0, minY * TILE)
    .lineTo(0, maxY * TILE)
    .moveTo(minX * TILE, 0)
    .lineTo(maxX * TILE, 0);
  grid.stroke({ color: 0xde995e, width: 2, alpha: 0.36 });
  world.addChild(grid);
}

function drawEntity(
  entity: BlueprintRenderEntity,
  artwork?: DecodedWorldSprite,
  offset: EditorPoint = { x: 0, y: 0 },
  alpha = 1,
): Container {
  const container = new Container();
  container.position.set(
    (entity.x + offset.x) * TILE,
    (entity.y + offset.y) * TILE,
  );
  container.rotation = entity.rotation;
  container.alpha = alpha;
  const width = entity.width * TILE;
  const height = entity.height * TILE;
  const body = new Graphics()
    .roundRect(-width / 2, -height / 2, width, height, Math.min(7, TILE * 0.18))
    .fill({
      color: categoryColors[entity.category],
      alpha: artwork ? 0.04 : 0.88,
    })
    .stroke({
      color: entity.selected ? 0xffefbf : 0xd9dfda,
      width: entity.selected ? 4 : artwork ? 1 : 1.5,
      alpha: entity.selected ? 1 : artwork ? 0.12 : 0.55,
    });
  container.addChild(body);
  if (artwork) {
    const art = new Container();
    art.rotation = -(artwork.sourceDirection * Math.PI) / 8;
    for (const source of artwork.layers) {
      const sprite = new Sprite(source.texture);
      sprite.anchor.set(0.5);
      sprite.scale.set(source.scale);
      sprite.position.set(source.shift[0] * TILE, source.shift[1] * TILE);
      art.addChild(sprite);
    }
    container.addChild(art);
  } else {
    const text = new Text({
      text: entity.label.slice(0, 2).toUpperCase(),
      style: {
        fill: 0xfff3e6,
        fontFamily: "Arial",
        fontSize: Math.max(11, Math.min(22, width * 0.28)),
        fontWeight: "700",
      },
    });
    text.anchor.set(0.5);
    container.addChild(text);
  }
  if (!artwork) {
    const direction = new Graphics()
      .moveTo(0, -height * 0.42)
      .lineTo(0, -height * 0.12)
      .stroke({ color: 0xffdf75, width: 3, alpha: 0.95 });
    direction
      .poly([-5, -height * 0.33, 0, -height * 0.46, 5, -height * 0.33])
      .fill({ color: 0xffdf75, alpha: 0.95 });
    container.addChild(direction);
  }
  return container;
}

interface DecodedWorldSprite {
  sourceDirection: number;
  layers: Array<{
    texture: Texture;
    scale: number;
    shift: readonly [number, number];
  }>;
}

function decodeTexture(dataUrl: string): Promise<Texture> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(Texture.from(image));
    image.onerror = () => reject(new Error("Artwork could not be decoded by the canvas."));
    image.src = dataUrl;
  });
}

function worldPoint(
  host: HTMLElement,
  camera: BlueprintCamera,
  clientX: number,
  clientY: number,
): EditorPoint {
  const bounds = host.getBoundingClientRect();
  return {
    x:
      camera.x +
      (clientX - bounds.left - bounds.width / 2) / (TILE * camera.zoom),
    y:
      camera.y +
      (clientY - bounds.top - bounds.height / 2) / (TILE * camera.zoom),
  };
}

function hitEntity(
  model: readonly BlueprintRenderEntity[],
  point: EditorPoint,
): BlueprintRenderEntity | undefined {
  return [...model]
    .reverse()
    .find(
      (entity) =>
        Math.abs(point.x - entity.x) <= entity.footprintWidth / 2 &&
        Math.abs(point.y - entity.y) <= entity.footprintHeight / 2,
    );
}

export function BlueprintPixiCanvas({
  entities,
  selection,
  worldSprites,
  referenceLayer,
  camera,
  tool,
  focused,
  onCameraChange,
  onSelectionChange,
  onPlace,
  onMove,
  onFocusChange,
  onReady,
}: BlueprintPixiCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<PixiRuntime | null>(null);
  const cameraRef = useRef(camera);
  const interactionRef = useRef<Interaction | null>(null);
  const [interaction, setInteraction] = useState<Interaction | null>(null);
  const [ready, setReady] = useState(false);
  const [worldTextures, setWorldTextures] = useState<Record<string, DecodedWorldSprite>>({});
  const [referenceTexture, setReferenceTexture] = useState<Texture | undefined>();
  const model = useMemo(
    () => createBlueprintRenderModel(entities, selection),
    [entities, selection],
  );

  useEffect(() => {
    let active = true;
    void Promise.all(Object.entries(worldSprites).map(async ([name, sprite]) => {
      try {
        const layers = await Promise.all(sprite.layers.map(async (layer) => ({
          texture: await decodeTexture(layer.dataUrl),
          scale: layer.scale,
          shift: layer.shift,
        })));
        return [name, { sourceDirection: sprite.sourceDirection, layers }] as const;
      }
      catch { return null; }
    })).then((entries) => {
      if (active) setWorldTextures(Object.fromEntries(entries.filter((entry): entry is readonly [string, DecodedWorldSprite] => Boolean(entry))));
    });
    return () => { active = false; };
  }, [worldSprites]);

  useEffect(() => {
    let active = true;
    const dataUrl = referenceLayer?.imageDataUrl;
    if (!dataUrl) { setReferenceTexture(undefined); return () => { active = false; }; }
    void decodeTexture(dataUrl).then((texture) => { if (active) setReferenceTexture(texture); }).catch(() => { if (active) setReferenceTexture(undefined); });
    return () => { active = false; };
  }, [referenceLayer?.imageDataUrl]);

  const applyCamera = (next: BlueprintCamera) => {
    cameraRef.current = next;
    const runtime = runtimeRef.current;
    if (!runtime) return;
    runtime.world.scale.set(next.zoom);
    runtime.world.position.set(
      runtime.app.screen.width / 2 - next.x * TILE * next.zoom,
      runtime.app.screen.height / 2 - next.y * TILE * next.zoom,
    );
  };
  const updateInteraction = (next: Interaction | null) => {
    interactionRef.current = next;
    setInteraction(next);
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    const app = new Application();
    void app
      .init({
        resizeTo: host,
        background: 0x0f1512,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(2, window.devicePixelRatio || 1),
      })
      .then(() => {
        if (disposed) {
          app.destroy(true);
          return;
        }
        host.appendChild(app.canvas);
        const world = new Container();
        app.stage.addChild(world);
        runtimeRef.current = { app, world };
        applyCamera(cameraRef.current);
        setReady(true);
        onReady?.();
      });
    return () => {
      disposed = true;
      runtimeRef.current = null;
      app.destroy(true, { children: true });
    };
  }, []);

  useEffect(() => {
    applyCamera(camera);
  }, [camera]);
  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime || !ready) return;
    runtime.world
      .removeChildren()
      .forEach((child) => child.destroy({ children: true }));
    if (referenceLayer?.visible && referenceTexture) {
      const reference = new Sprite(referenceTexture);
      reference.anchor.set(0.5);
      reference.position.set(referenceLayer.x * TILE, referenceLayer.y * TILE);
      reference.width = referenceLayer.widthTiles * TILE;
      reference.height = referenceLayer.widthTiles * TILE * 0.5625;
      reference.rotation = referenceLayer.rotation * Math.PI / 180;
      reference.alpha = referenceLayer.opacity;
      reference.eventMode = "none";
      runtime.world.addChild(reference);
    }
    drawGrid(runtime.world, model);
    const moveOffset =
      interaction?.kind === "move"
        ? {
            x: Math.round(interaction.current.x - interaction.start.x),
            y: Math.round(interaction.current.y - interaction.start.y),
          }
        : { x: 0, y: 0 };
    for (const entity of model)
      runtime.world.addChild(
        drawEntity(
          entity,
          worldTextures[entity.name],
          interaction?.kind === "move" &&
            interaction.ids.includes(entity.entityNumber)
            ? moveOffset
            : undefined,
        ),
      );
    if (interaction?.kind === "place") {
      for (const placement of createDragPlacements(
        tool,
        interaction.start,
        interaction.current,
      )) {
        const source = createBlueprintRenderModel(
          [
            {
              entity_number: -1,
              name: tool,
              position: { x: placement.x, y: placement.y },
              direction: placement.direction,
            },
          ],
          [],
        )[0];
        if (source) runtime.world.addChild(drawEntity(source, worldTextures[source.name], undefined, 0.58));
      }
    }
    if (interaction?.kind === "marquee") {
      const minX = Math.min(interaction.start.x, interaction.current.x) * TILE;
      const minY = Math.min(interaction.start.y, interaction.current.y) * TILE;
      const width =
        Math.abs(interaction.start.x - interaction.current.x) * TILE;
      const height =
        Math.abs(interaction.start.y - interaction.current.y) * TILE;
      runtime.world.addChild(
        new Graphics()
          .rect(minX, minY, width, height)
          .fill({ color: 0x63aedd, alpha: 0.18 })
          .stroke({
            color: 0x75c3ee,
            width: 2 / cameraRef.current.zoom,
            alpha: 0.95,
          }),
      );
    }
    applyCamera(cameraRef.current);
  }, [model, ready, interaction, tool, worldTextures, referenceLayer, referenceTexture]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      onCameraChange({
        ...cameraRef.current,
        zoom: Math.max(
          0.2,
          Math.min(3, cameraRef.current.zoom * (event.deltaY > 0 ? 0.9 : 1.1)),
        ),
      });
    };
    host.addEventListener("wheel", wheel, { passive: false });
    return () => host.removeEventListener("wheel", wheel);
  }, [onCameraChange]);

  const fit = () => {
    const host = hostRef.current;
    if (host)
      onCameraChange(
        fitBlueprintCamera(
          blueprintRenderBounds(model),
          host.clientWidth,
          host.clientHeight,
          TILE,
        ),
      );
  };

  return (
    <div
      className={`bpw-pixi-shell ${focused ? "focused" : ""} ${tool === "select" ? "selecting" : "placing"}`}
    >
      <div
        id="bpw-advanced-blueprint-canvas"
        ref={hostRef}
        className="bpw-pixi-canvas"
        role="application"
        aria-label={`Advanced blueprint canvas with ${entities.length} entities. ${focused ? "Editor shortcuts active." : "Click to activate editor shortcuts."}`}
        tabIndex={0}
        onFocus={() => onFocusChange(true)}
        onBlur={(event) => {
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget))
            onFocusChange(false);
        }}
        onPointerDown={(event) => {
          event.currentTarget.focus();
          const activeCamera = cameraRef.current;
          if (event.button === 1 || (event.button === 0 && event.altKey)) {
            event.preventDefault();
            updateInteraction({
              kind: "pan",
              pointerId: event.pointerId,
              screen: { x: event.clientX, y: event.clientY },
              camera: activeCamera,
            });
          } else if (event.button === 0) {
            const point = worldPoint(
              event.currentTarget,
              activeCamera,
              event.clientX,
              event.clientY,
            );
            if (tool !== "select")
              updateInteraction({
                kind: "place",
                pointerId: event.pointerId,
                start: point,
                current: point,
              });
            else {
              const hit = hitEntity(model, point);
              if (hit) {
                const next = event.shiftKey
                  ? mergeEditorSelection(selection, [hit.entityNumber], true)
                  : selection.includes(hit.entityNumber)
                    ? [...selection]
                    : [hit.entityNumber];
                onSelectionChange(next);
                if (next.includes(hit.entityNumber))
                  updateInteraction({
                    kind: "move",
                    pointerId: event.pointerId,
                    start: point,
                    current: point,
                    ids: next,
                  });
              } else
                updateInteraction({
                  kind: "marquee",
                  pointerId: event.pointerId,
                  start: point,
                  current: point,
                  base: [...selection],
                  additive: event.shiftKey,
                });
            }
          }
          if (interactionRef.current)
            event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const active = interactionRef.current;
          if (!active || active.pointerId !== event.pointerId) return;
          if (active.kind === "pan")
            onCameraChange({
              ...active.camera,
              x:
                active.camera.x -
                (event.clientX - active.screen.x) / (TILE * active.camera.zoom),
              y:
                active.camera.y -
                (event.clientY - active.screen.y) / (TILE * active.camera.zoom),
            });
          else
            updateInteraction({
              ...active,
              current: worldPoint(
                event.currentTarget,
                cameraRef.current,
                event.clientX,
                event.clientY,
              ),
            });
        }}
        onPointerUp={(event) => {
          const active = interactionRef.current;
          if (!active || active.pointerId !== event.pointerId) return;
          if (active.kind === "place")
            onPlace(createDragPlacements(tool, active.start, active.current));
          if (active.kind === "move") {
            const deltaX = Math.round(active.current.x - active.start.x);
            const deltaY = Math.round(active.current.y - active.start.y);
            if (deltaX || deltaY) onMove(active.ids, deltaX, deltaY);
          }
          if (active.kind === "marquee") {
            const boxed = selectionInMarquee(
              model.map((entity) => ({
                entityNumber: entity.entityNumber,
                x: entity.x,
                y: entity.y,
              })),
              active.start,
              active.current,
            );
            onSelectionChange(
              mergeEditorSelection(active.base, boxed, active.additive),
            );
          }
          updateInteraction(null);
        }}
        onPointerCancel={() => updateInteraction(null)}
      />
      {!ready && (
        <span className="bpw-pixi-loading">Starting advanced renderer…</span>
      )}
      <div className="bpw-pixi-overlay">
        <span>
          {focused
            ? "Editor shortcuts active"
            : "Click canvas to activate shortcuts"}{" "}
          · Alt/middle-drag pans · wheel zooms
        </span>
        <button onClick={fit}>Fit blueprint</button>
      </div>
    </div>
  );
}
