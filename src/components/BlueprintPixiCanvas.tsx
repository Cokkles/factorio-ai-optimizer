import { useEffect, useMemo, useRef, useState } from "react";
import { Application, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import {
  blueprintRenderBounds,
  createBlueprintRenderModel,
  fitBlueprintCamera,
  type BlueprintCamera,
  type BlueprintRenderEntity
} from "../core/blueprint-render-model.ts";
import type { BlueprintEntity, BlueprintEntityCategory } from "../core/blueprint-types.ts";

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
  other: 0x79817d
};

interface PixiRuntime {
  app: Application;
  world: Container;
}

export interface BlueprintPixiCanvasProps {
  entities: readonly BlueprintEntity[];
  selection: readonly number[];
  iconMap: Readonly<Record<string, string>>;
  camera: BlueprintCamera;
  onCameraChange: (camera: BlueprintCamera) => void;
  onEntitySelect?: (entityNumber: number, additive: boolean) => void;
  onReady?: () => void;
}

function drawGrid(world: Container, model: readonly BlueprintRenderEntity[]) {
  const bounds = blueprintRenderBounds(model);
  const minX = Math.floor(Math.min(bounds?.minX ?? -20, -20) - 20);
  const maxX = Math.ceil(Math.max(bounds?.maxX ?? 20, 20) + 20);
  const minY = Math.floor(Math.min(bounds?.minY ?? -15, -15) - 20);
  const maxY = Math.ceil(Math.max(bounds?.maxY ?? 15, 15) + 20);
  const grid = new Graphics();
  for (let x = minX; x <= maxX; x++) grid.moveTo(x * TILE, minY * TILE).lineTo(x * TILE, maxY * TILE);
  for (let y = minY; y <= maxY; y++) grid.moveTo(minX * TILE, y * TILE).lineTo(maxX * TILE, y * TILE);
  grid.stroke({ color: 0x71808a, width: 1, alpha: .18 });
  grid.moveTo(0, minY * TILE).lineTo(0, maxY * TILE).moveTo(minX * TILE, 0).lineTo(maxX * TILE, 0);
  grid.stroke({ color: 0xde995e, width: 2, alpha: .36 });
  grid.eventMode = "none";
  world.addChild(grid);
}

function drawEntity(entity: BlueprintRenderEntity, onSelect?: BlueprintPixiCanvasProps["onEntitySelect"]): Container {
  const container = new Container();
  container.position.set(entity.x * TILE, entity.y * TILE);
  container.rotation = entity.rotation;
  container.eventMode = onSelect ? "static" : "none";
  container.cursor = onSelect ? "pointer" : "default";

  const width = entity.width * TILE;
  const height = entity.height * TILE;
  const body = new Graphics()
    .roundRect(-width / 2, -height / 2, width, height, Math.min(7, TILE * .18))
    .fill({ color: categoryColors[entity.category], alpha: entity.iconUrl ? .38 : .88 })
    .stroke({ color: entity.selected ? 0xffefbf : 0xd9dfda, width: entity.selected ? 4 : 1.5, alpha: entity.selected ? 1 : .55 });
  container.addChild(body);

  if (entity.iconUrl) {
    const sprite = new Sprite(Texture.from(entity.iconUrl));
    sprite.anchor.set(.5);
    const scale = Math.min((width - 6) / Math.max(1, sprite.texture.width), (height - 6) / Math.max(1, sprite.texture.height));
    sprite.scale.set(scale);
    container.addChild(sprite);
  } else {
    const text = new Text({ text: entity.label.slice(0, 2).toUpperCase(), style: { fill: 0xfff3e6, fontFamily: "Arial", fontSize: Math.max(11, Math.min(22, width * .28)), fontWeight: "700" } });
    text.anchor.set(.5);
    container.addChild(text);
  }

  const direction = new Graphics().moveTo(0, -height * .42).lineTo(0, -height * .12).stroke({ color: 0xffdf75, width: 3, alpha: .95 });
  direction.poly([-5, -height * .33, 0, -height * .46, 5, -height * .33]).fill({ color: 0xffdf75, alpha: .95 });
  container.addChild(direction);
  if (onSelect) container.on("pointertap", (event) => onSelect(entity.entityNumber, event.shiftKey));
  return container;
}

export function BlueprintPixiCanvas({ entities, selection, iconMap, camera, onCameraChange, onEntitySelect, onReady }: BlueprintPixiCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<PixiRuntime | null>(null);
  const cameraRef = useRef(camera);
  const dragRef = useRef<null | { pointerId: number; x: number; y: number; camera: BlueprintCamera }>(null);
  const [ready, setReady] = useState(false);
  const model = useMemo(() => createBlueprintRenderModel(entities, selection, iconMap), [entities, selection, iconMap]);

  const applyCamera = (next: BlueprintCamera) => {
    cameraRef.current = next;
    const runtime = runtimeRef.current;
    if (!runtime) return;
    runtime.world.scale.set(next.zoom);
    runtime.world.position.set(runtime.app.screen.width / 2 - next.x * TILE * next.zoom, runtime.app.screen.height / 2 - next.y * TILE * next.zoom);
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    const app = new Application();
    void app.init({ resizeTo: host, background: 0x0f1512, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) }).then(() => {
      if (disposed) { app.destroy(true); return; }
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

  useEffect(() => { applyCamera(camera); }, [camera]);
  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime || !ready) return;
    runtime.world.removeChildren().forEach((child) => child.destroy({ children: true }));
    drawGrid(runtime.world, model);
    for (const entity of model) runtime.world.addChild(drawEntity(entity, onEntitySelect));
    applyCamera(cameraRef.current);
  }, [model, ready, onEntitySelect]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const next = { ...cameraRef.current, zoom: Math.max(.2, Math.min(3, cameraRef.current.zoom * (event.deltaY > 0 ? .9 : 1.1))) };
      onCameraChange(next);
    };
    host.addEventListener("wheel", wheel, { passive: false });
    return () => host.removeEventListener("wheel", wheel);
  }, [onCameraChange]);

  const fit = () => {
    const host = hostRef.current;
    if (!host) return;
    onCameraChange(fitBlueprintCamera(blueprintRenderBounds(model), host.clientWidth, host.clientHeight, TILE));
  };

  return <div className="bpw-pixi-shell">
    <div
      ref={hostRef}
      className="bpw-pixi-canvas"
      role="application"
      aria-label={`Advanced blueprint canvas with ${entities.length} entities`}
      onPointerDown={(event) => {
        if (event.button !== 1 && !(event.button === 0 && event.altKey)) return;
        event.preventDefault();
        dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, camera: cameraRef.current };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        onCameraChange({ ...drag.camera, x: drag.camera.x - (event.clientX - drag.x) / (TILE * drag.camera.zoom), y: drag.camera.y - (event.clientY - drag.y) / (TILE * drag.camera.zoom) });
      }}
      onPointerUp={(event) => { if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null; }}
      onPointerCancel={() => { dragRef.current = null; }}
    />
    {!ready && <span className="bpw-pixi-loading">Starting advanced renderer…</span>}
    <div className="bpw-pixi-overlay"><span>Alt-drag or middle-drag to pan · wheel to zoom</span><button onClick={fit}>Fit blueprint</button></div>
  </div>;
}
