export type VisionScreenKind = "factory" | "interface" | "map" | "menu" | "unknown";
export type VisionConfidence = "high" | "medium" | "low";
export type VisionWorldZoom = "close" | "standard" | "far" | "unknown";

export interface PixelFrame {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface VisionSelection {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface VisionCalibration {
  captureWidth: number;
  captureHeight: number;
  uiScalePercent: number;
  worldZoom: VisionWorldZoom;
}

export interface VisionFinding {
  kind: "status" | "entity" | "structure" | "direction" | "text" | "calibration" | "limitation";
  label: string;
  detail: string;
  confidence: VisionConfidence;
}

export interface VisionAnalysis {
  screenKind: VisionScreenKind;
  confidence: VisionConfidence;
  metrics: {
    brightness: number;
    edgeDensity: number;
    horizontalEdgeDensity: number;
    verticalEdgeDensity: number;
    warmShare: number;
    greenShare: number;
    darkShare: number;
    gridScore: number;
  };
  findings: VisionFinding[];
  summary: string;
  boundary: string;
}

export interface ComparableVisionRegion {
  sourceIdentity: string;
  sourceWidth: number;
  sourceHeight: number;
  crop: VisionSelection;
}

const confidenceFor = (score: number): VisionConfidence => score >= 0.72 ? "high" : score >= 0.48 ? "medium" : "low";
const clamp = (value: number, minimum: number, maximum: number) => Math.max(minimum, Math.min(maximum, value));

export function mapSelectionToSource(
  selection: VisionSelection,
  displaySize: { width: number; height: number },
  sourceSize: { width: number; height: number }
): VisionSelection {
  if (displaySize.width <= 0 || displaySize.height <= 0 || sourceSize.width <= 0 || sourceSize.height <= 0) {
    throw new Error("Capture dimensions must be positive before a crop can be mapped.");
  }
  const xScale = sourceSize.width / displaySize.width;
  const yScale = sourceSize.height / displaySize.height;
  const x = clamp(Math.round(selection.x * xScale), 0, sourceSize.width - 1);
  const y = clamp(Math.round(selection.y * yScale), 0, sourceSize.height - 1);
  const right = clamp(Math.round((selection.x + selection.width) * xScale), x + 1, sourceSize.width);
  const bottom = clamp(Math.round((selection.y + selection.height) * yScale), y + 1, sourceSize.height);
  return { x, y, width: right - x, height: bottom - y };
}

function normalizedSelection(selection: VisionSelection, width: number, height: number) {
  return {
    x: selection.x / width,
    y: selection.y / height,
    width: selection.width / width,
    height: selection.height / height
  };
}

export function comparableVisionRegions(before: ComparableVisionRegion, after: ComparableVisionRegion): boolean {
  if (!before.sourceIdentity || before.sourceIdentity !== after.sourceIdentity) return false;
  const beforeAspect = before.sourceWidth / before.sourceHeight;
  const afterAspect = after.sourceWidth / after.sourceHeight;
  if (Math.abs(beforeAspect - afterAspect) > 0.02) return false;
  const first = normalizedSelection(before.crop, before.sourceWidth, before.sourceHeight);
  const second = normalizedSelection(after.crop, after.sourceWidth, after.sourceHeight);
  const distance = Math.abs(first.x - second.x) + Math.abs(first.y - second.y)
    + Math.abs(first.width - second.width) + Math.abs(first.height - second.height);
  return distance <= 0.08;
}

export function buildFrameSignature(frame: PixelFrame, columns = 16, rows = 9): number[] {
  if (frame.width < 1 || frame.height < 1 || frame.data.length < frame.width * frame.height * 4) {
    throw new Error("Cannot sign an incomplete vision frame.");
  }
  const signature: number[] = [];
  for (let row = 0; row < rows; row++) {
    const yStart = Math.floor(row * frame.height / rows);
    const yEnd = Math.max(yStart + 1, Math.floor((row + 1) * frame.height / rows));
    for (let column = 0; column < columns; column++) {
      const xStart = Math.floor(column * frame.width / columns);
      const xEnd = Math.max(xStart + 1, Math.floor((column + 1) * frame.width / columns));
      let luma = 0;
      let samples = 0;
      const step = Math.max(1, Math.floor(Math.sqrt(((xEnd - xStart) * (yEnd - yStart)) / 256)));
      for (let y = yStart; y < yEnd; y += step) for (let x = xStart; x < xEnd; x += step) {
        const index = (y * frame.width + x) * 4;
        luma += 0.2126 * (frame.data[index] ?? 0) + 0.7152 * (frame.data[index + 1] ?? 0) + 0.0722 * (frame.data[index + 2] ?? 0);
        samples++;
      }
      signature.push(Math.round(luma / Math.max(1, samples)));
    }
  }
  return signature;
}

export function signatureChangeScore(before: readonly number[], after: readonly number[]): number {
  if (before.length === 0 || before.length !== after.length) throw new Error("Vision signatures must have equal non-zero lengths.");
  return before.reduce((sum, value, index) => sum + Math.abs(value - (after[index] ?? value)) / 255, 0) / before.length;
}

export function preprocessOcrFrame(frame: PixelFrame, uiScalePercent = 100): PixelFrame {
  if (frame.width < 1 || frame.height < 1 || frame.data.length < frame.width * frame.height * 4) {
    throw new Error("Cannot preprocess an incomplete OCR frame.");
  }
  const scale = clamp(Math.round(2.5 * 100 / clamp(uiScalePercent, 50, 200)), 1, 4);
  const maxDimension = Math.max(frame.width, frame.height);
  const boundedScale = Math.max(1, Math.min(scale, Math.floor(3200 / maxDimension) || 1));
  const histogram = new Array<number>(256).fill(0);
  let lumaTotal = 0;
  for (let index = 0; index < frame.data.length; index += 4) {
    const luma = Math.round(0.2126 * (frame.data[index] ?? 0) + 0.7152 * (frame.data[index + 1] ?? 0) + 0.0722 * (frame.data[index + 2] ?? 0));
    histogram[luma] = (histogram[luma] ?? 0) + 1;
    lumaTotal += luma;
  }
  const pixels = frame.width * frame.height;
  const percentile = (target: number) => {
    let seen = 0;
    for (let value = 0; value < histogram.length; value++) {
      seen += histogram[value] ?? 0;
      if (seen >= pixels * target) return value;
    }
    return 255;
  };
  const low = percentile(.05);
  const high = Math.max(low + 24, percentile(.95));
  const invert = lumaTotal / pixels < 108;
  const width = frame.width * boundedScale;
  const height = frame.height * boundedScale;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const sourceX = Math.floor(x / boundedScale);
    const sourceY = Math.floor(y / boundedScale);
    const sourceIndex = (sourceY * frame.width + sourceX) * 4;
    const luma = 0.2126 * (frame.data[sourceIndex] ?? 0) + 0.7152 * (frame.data[sourceIndex + 1] ?? 0) + 0.0722 * (frame.data[sourceIndex + 2] ?? 0);
    let normalized = clamp(Math.round((luma - low) * 255 / (high - low)), 0, 255);
    if (invert) normalized = 255 - normalized;
    const destination = (y * width + x) * 4;
    data.set([normalized, normalized, normalized, 255], destination);
  }
  return { width, height, data };
}

export function interpretFactorioOcr(text: string, ocrConfidence: number): VisionFinding[] {
  const normalized = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (!normalized) return [];
  const confidence = confidenceFor(clamp(ocrConfidence / 100, 0, 1));
  const entityPatterns: Array<[RegExp, string, string]> = [
    [/\bassembling machine [123]\b/, "Assembler label recognized", "A supported assembling-machine name is readable in the selected evidence."],
    [/\b(stone|steel|electric) furnace\b/, "Furnace label recognized", "A supported furnace name is readable in the selected evidence."],
    [/\b(electric mining drill|burner mining drill|pumpjack)\b/, "Mining entity label recognized", "A supported mining entity name is readable in the selected evidence."],
    [/\b(oil refinery|chemical plant|centrifuge|foundry|electromagnetic plant|cryogenic plant|biochamber|agricultural tower|rocket silo)\b/, "Production entity label recognized", "A supported production entity name is readable in the selected evidence."],
    [/\b(turbo |express |fast )?(transport belt|underground belt|splitter)\b/, "Belt entity label recognized", "A supported belt, underground-belt, or splitter name is readable in the selected evidence."],
    [/\b(burner |long handed |fast |bulk |stack )?inserter\b/, "Inserter label recognized", "A supported inserter name is readable in the selected evidence."],
    [/\b(small|medium|big) electric pole\b|\bsubstation\b/, "Electric network entity recognized", "A supported electric-pole or substation name is readable in the selected evidence."]
  ];
  const statusPatterns: Array<[RegExp, string, string]> = [
    [/\bworking\b/, "Working status visible", "The tooltip text contains the Factorio working-state label."],
    [/\b(no power|low power)\b/, "Power problem visible", "The tooltip text contains a no-power or low-power state."],
    [/\b(output full|waiting for space)\b/, "Blocked output visible", "The tooltip text contains an output-full or waiting-for-space state."],
    [/\b(item ingredient shortage|fluid ingredient shortage|waiting for source items)\b/, "Input shortage visible", "The tooltip text contains an ingredient-shortage or waiting-for-source state."],
    [/\bdisabled by control behavior\b/, "Circuit-disabled status visible", "The tooltip text says the entity is disabled by control behavior."]
  ];
  const findings: VisionFinding[] = [];
  for (const [pattern, label, detail] of entityPatterns) if (pattern.test(normalized)) {
    findings.push({ kind: "entity", label, detail: `${detail} OCR must still be checked against the retained crop.`, confidence });
  }
  for (const [pattern, label, detail] of statusPatterns) if (pattern.test(normalized)) {
    findings.push({ kind: "status", label, detail: `${detail} This applies only at capture time.`, confidence });
  }
  if (/\brecipe\b/.test(normalized)) findings.push({ kind: "text", label: "Recipe field visible", detail: "A recipe field is visible, but the recipe name is not promoted to a fact unless the recovered text is legible and verified by the player.", confidence });
  return findings;
}

export function analyzePixelFrame(frame: PixelFrame, calibration?: VisionCalibration): VisionAnalysis {
  if (frame.width < 8 || frame.height < 8 || frame.data.length < frame.width * frame.height * 4) {
    throw new Error("The selected capture region is too small or incomplete.");
  }
  let brightness = 0;
  let warm = 0;
  let green = 0;
  let dark = 0;
  let horizontalEdges = 0;
  let verticalEdges = 0;
  let horizontalCompared = 0;
  let verticalCompared = 0;
  const stride = Math.max(1, Math.floor(Math.sqrt((frame.width * frame.height) / 180_000)));
  for (let y = 0; y < frame.height; y += stride) {
    for (let x = 0; x < frame.width; x += stride) {
      const i = (y * frame.width + x) * 4;
      const r = frame.data[i] ?? 0;
      const g = frame.data[i + 1] ?? 0;
      const b = frame.data[i + 2] ?? 0;
      const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      brightness += luma;
      if (luma < 0.19) dark++;
      if (r > g * 1.08 && r > b * 1.25 && r > 75) warm++;
      if (g > r * 1.12 && g > b * 1.08 && g > 70) green++;
      if (x + stride < frame.width) {
        const j = (y * frame.width + x + stride) * 4;
        const delta = Math.abs(r - (frame.data[j] ?? 0)) + Math.abs(g - (frame.data[j + 1] ?? 0)) + Math.abs(b - (frame.data[j + 2] ?? 0));
        if (delta > 92) horizontalEdges++;
        horizontalCompared++;
      }
      if (y + stride < frame.height) {
        const j = ((y + stride) * frame.width + x) * 4;
        const delta = Math.abs(r - (frame.data[j] ?? 0)) + Math.abs(g - (frame.data[j + 1] ?? 0)) + Math.abs(b - (frame.data[j + 2] ?? 0));
        if (delta > 92) verticalEdges++;
        verticalCompared++;
      }
    }
  }
  const samples = Math.ceil(frame.width / stride) * Math.ceil(frame.height / stride);
  const horizontalEdgeDensity = horizontalCompared ? horizontalEdges / horizontalCompared : 0;
  const verticalEdgeDensity = verticalCompared ? verticalEdges / verticalCompared : 0;
  const edgeDensity = (horizontalCompared + verticalCompared) ? (horizontalEdges + verticalEdges) / (horizontalCompared + verticalCompared) : 0;
  const metrics = {
    brightness: brightness / samples,
    edgeDensity,
    horizontalEdgeDensity,
    verticalEdgeDensity,
    warmShare: warm / samples,
    greenShare: green / samples,
    darkShare: dark / samples,
    gridScore: clamp(edgeDensity * (1 - Math.min(1, Math.abs(horizontalEdgeDensity - verticalEdgeDensity))) * 2.2, 0, 1)
  };

  const factoryScore = Math.min(1, metrics.edgeDensity * 2.35 + metrics.warmShare * 1.9 + metrics.greenShare * 1.2);
  const interfaceScore = Math.min(1, metrics.darkShare * 0.72 + metrics.edgeDensity * 1.25);
  let screenKind: VisionScreenKind = "unknown";
  let score = Math.max(factoryScore, interfaceScore);
  if (factoryScore >= 0.48 && metrics.edgeDensity > 0.13) screenKind = "factory";
  else if (interfaceScore >= 0.48 && metrics.darkShare > 0.34) screenKind = "interface";
  if (metrics.brightness < 0.07 || metrics.brightness > 0.94) { screenKind = "unknown"; score = 0.2; }

  const findings: VisionFinding[] = [];
  if (calibration) findings.push({ kind: "calibration", label: `${calibration.captureWidth}×${calibration.captureHeight} capture · ${calibration.uiScalePercent}% UI`, detail: `World zoom is ${calibration.worldZoom}. Confidence applies only to this declared resolution and scale; change the calibration if Factorio is shown differently.`, confidence: "high" });
  if (metrics.greenShare > 0.012) findings.push({ kind: "status", label: "Green status pixels visible", detail: "The selected region contains localized green indicators. These may be powered/working lamps or UI accents; a readable tooltip or telemetry is required to confirm entity state.", confidence: confidenceFor(Math.min(.8, .46 + metrics.greenShare * 5)) });
  if (metrics.warmShare > 0.08) findings.push({ kind: "structure", label: "Industrial warm-tone region", detail: "A substantial share of copper, belt, terrain, or warning-color pixels is visible.", confidence: confidenceFor(Math.min(.78, .42 + metrics.warmShare * 2)) });
  if (metrics.gridScore > .35) findings.push({ kind: "structure", label: "Repeated machinery-scale structure", detail: "Balanced horizontal and vertical edges suggest a repeated grid of machines, tiles, pipes, or UI cells. Individual entities are not counted from this cue.", confidence: confidenceFor(Math.min(.75, .4 + metrics.gridScore * .4)) });
  if (metrics.edgeDensity > 0.22) findings.push({ kind: "structure", label: "Dense repeated structure", detail: "High local edge density is consistent with machinery, belts, pipes, or a dense interface. This does not identify individual entities by itself.", confidence: confidenceFor(Math.min(.82, .42 + metrics.edgeDensity)) });
  const directionDelta = Math.abs(metrics.horizontalEdgeDensity - metrics.verticalEdgeDensity);
  if (directionDelta > 0.09) findings.push({ kind: "direction", label: `${metrics.horizontalEdgeDensity > metrics.verticalEdgeDensity ? "Vertical" : "Horizontal"} visual lanes dominate`, detail: "Edge orientation suggests the dominant lane alignment in this crop. It cannot prove belt travel direction without visible arrows, animation, or telemetry.", confidence: confidenceFor(Math.min(.76, .46 + directionDelta)) });
  if (frame.width < 300 || frame.height < 180) findings.push({ kind: "limitation", label: "Small evidence crop", detail: "Small Factorio icons and text may not be distinguishable at this resolution. Capture at native resolution or use a tighter tooltip crop.", confidence: "high" });
  if (!calibration || calibration.worldZoom === "unknown") findings.push({ kind: "limitation", label: "World zoom not calibrated", detail: "Machine-size and lane cues remain conservative until the player declares the approximate Factorio world zoom.", confidence: "high" });
  findings.push({ kind: "limitation", label: "Visible region only", detail: "No conclusion is extended beyond this crop. Recipes, throughput, inventories, and off-screen connections remain unknown unless a tooltip, blueprint, or telemetry supplies them.", confidence: "high" });

  const confidence = confidenceFor(score);
  return {
    screenKind,
    confidence,
    metrics,
    findings,
    summary: screenKind === "factory"
      ? "The crop appears to show a factory area. Visual cues describe layout; exact entity and status names require readable tooltip evidence."
      : screenKind === "interface"
        ? "The crop appears dominated by a game interface or panel. Local OCR may recover supported entity and status labels."
        : "The current crop does not contain enough distinctive visual evidence for a supported classification.",
    boundary: "This observation describes only pixels inside the retained evidence crop at capture time."
  };
}

export function visualChangeScore(before: VisionAnalysis, after: VisionAnalysis): number {
  const keys: Array<keyof VisionAnalysis["metrics"]> = ["brightness", "edgeDensity", "warmShare", "greenShare", "darkShare", "gridScore"];
  return Math.min(1, keys.reduce((total, key) => total + Math.abs(before.metrics[key] - after.metrics[key]), 0) / 1.8);
}

export function observationFreshness(capturedAt: string, now = Date.now()): "current" | "recent" | "stale" {
  const age = Math.max(0, now - new Date(capturedAt).getTime());
  if (age <= 60_000) return "current";
  if (age <= 10 * 60_000) return "recent";
  return "stale";
}
