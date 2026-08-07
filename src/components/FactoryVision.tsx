import { useEffect, useRef, useState } from "react";
import { createWorker } from "tesseract.js";
import {
  analyzePixelFrame,
  buildFrameSignature,
  comparableVisionRegions,
  interpretFactorioOcr,
  mapSelectionToSource,
  observationFreshness,
  preprocessOcrFrame,
  signatureChangeScore,
  type PixelFrame,
  type VisionSelection,
  type VisionWorldZoom
} from "../core/vision.ts";
import {
  clearVisionObservations,
  listVisionObservations,
  loadVisionEvidence,
  saveVisionObservation,
  updateVisionObservation,
  type StoredVisionObservation
} from "../storage/vision.ts";

interface LoadedFrame {
  source: string;
  sourceIdentity: string;
  sourceWidth: number;
  sourceHeight: number;
}

const canvasBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => {
  canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The evidence crop could not be retained.")), "image/png");
});

const imageFromBlob = (blob: Blob) => new Promise<HTMLImageElement>((resolve, reject) => {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
  image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That image could not be decoded.")); };
  image.src = url;
});

function frameFromCanvas(canvas: HTMLCanvasElement): PixelFrame {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The image canvas is unavailable.");
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  return { width: pixels.width, height: pixels.height, data: pixels.data };
}

function canvasFromFrame(frame: PixelFrame): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = frame.width;
  canvas.height = frame.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The OCR canvas is unavailable.");
  context.putImageData(new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height), 0, 0);
  return canvas;
}

export function FactoryVision() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const frameRef = useRef<LoadedFrame | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const [selection, setSelection] = useState<VisionSelection | null>(null);
  const [observations, setObservations] = useState<StoredVisionObservation[]>([]);
  const [active, setActive] = useState<StoredVisionObservation | null>(null);
  const [status, setStatus] = useState("Choose a Factorio window or load a screenshot. Capture is always user-triggered.");
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [uiScalePercent, setUiScalePercent] = useState(100);
  const [worldZoom, setWorldZoom] = useState<VisionWorldZoom>("unknown");
  const [now, setNow] = useState(Date.now());
  const [loadedSource, setLoadedSource] = useState("No source loaded");

  useEffect(() => {
    const stored = listVisionObservations();
    setObservations(stored);
    setActive(stored[0] ?? null);
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  function draw(nextSelection = selection) {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (!nextSelection) return;
    context.fillStyle = "rgba(8, 13, 16, .55)";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.beginPath();
    context.rect(nextSelection.x, nextSelection.y, nextSelection.width, nextSelection.height);
    context.clip();
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    context.restore();
    context.strokeStyle = "#f09a50";
    context.lineWidth = 3;
    context.strokeRect(nextSelection.x, nextSelection.y, nextSelection.width, nextSelection.height);
  }

  async function loadBlob(blob: Blob, source: string, sourceIdentity = source) {
    try {
      const image = await imageFromBlob(blob);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const scale = Math.min(1, 1100 / image.naturalWidth, 650 / image.naturalHeight);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      imageRef.current = image;
      frameRef.current = { source, sourceIdentity, sourceWidth: image.naturalWidth, sourceHeight: image.naturalHeight };
      setLoadedSource(`${source} · ${image.naturalWidth}×${image.naturalHeight}`);
      setSelection(null);
      setStatus(/factorio/i.test(sourceIdentity)
        ? "Factorio source detected. Drag over the evidence you want analyzed, or analyze the full capture."
        : "Source loaded. Confirm it is the intended Factorio area, then drag over the evidence or analyze the full capture.");
      draw(null);
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function captureWindow() {
    let stream: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("This desktop runtime does not expose window capture. Use Load screenshot as the safe fallback.");
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 1 }, audio: false });
      const track = stream.getVideoTracks()[0];
      const sourceIdentity = track?.label.trim() || "User-selected Factorio window";
      const video = document.createElement("video");
      video.srcObject = stream;
      await video.play();
      await new Promise((resolve) => setTimeout(resolve, 220));
      const capture = document.createElement("canvas");
      capture.width = video.videoWidth;
      capture.height = video.videoHeight;
      capture.getContext("2d")?.drawImage(video, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) => capture.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("The selected window did not return an image.");
      await loadBlob(blob, sourceIdentity, sourceIdentity);
    } catch (reason) {
      setStatus(reason instanceof DOMException && reason.name === "NotAllowedError"
        ? "Capture was canceled. Nothing was recorded."
        : `Capture failed safely: ${reason instanceof Error ? reason.message : String(reason)}`);
    } finally {
      stream?.getTracks().forEach((item) => item.stop());
    }
  }

  function pointer(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const box = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(canvas.width, (event.clientX - box.left) * canvas.width / box.width)),
      y: Math.max(0, Math.min(canvas.height, (event.clientY - box.top) * canvas.height / box.height))
    };
  }

  function cropCanvas(): { canvas: HTMLCanvasElement; crop: VisionSelection; frame: LoadedFrame } | null {
    const display = canvasRef.current;
    const image = imageRef.current;
    const frame = frameRef.current;
    if (!display || !image || !frame) return null;
    const displayCrop = selection && selection.width >= 2 && selection.height >= 2
      ? selection
      : { x: 0, y: 0, width: display.width, height: display.height };
    const crop = mapSelectionToSource(displayCrop, { width: display.width, height: display.height }, { width: image.naturalWidth, height: image.naturalHeight });
    const scale = Math.min(1, 2200 / crop.width, 1400 / crop.height);
    const output = document.createElement("canvas");
    output.width = Math.max(1, Math.round(crop.width * scale));
    output.height = Math.max(1, Math.round(crop.height * scale));
    output.getContext("2d")?.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, output.width, output.height);
    return { canvas: output, crop, frame };
  }

  async function analyze() {
    const prepared = cropCanvas();
    if (!prepared) { setStatus("Capture or load a screenshot first."); return; }
    if (prepared.canvas.width < 8 || prepared.canvas.height < 8) { setStatus("Select a larger region."); return; }
    try {
      setStatus("Analyzing and retaining this exact evidence crop…");
      const pixels = frameFromCanvas(prepared.canvas);
      const calibration = {
        captureWidth: prepared.frame.sourceWidth,
        captureHeight: prepared.frame.sourceHeight,
        uiScalePercent,
        worldZoom
      } as const;
      const analysis = analyzePixelFrame(pixels, calibration);
      const signature = buildFrameSignature(pixels);
      const comparable = observations.find((item) => comparableVisionRegions(item, {
        sourceIdentity: prepared.frame.sourceIdentity,
        sourceWidth: prepared.frame.sourceWidth,
        sourceHeight: prepared.frame.sourceHeight,
        crop: prepared.crop
      }));
      if (comparable) {
        const change = signatureChangeScore(comparable.signature, signature);
        analysis.findings.unshift({
          kind: "structure",
          label: change >= .12 ? "Comparable region changed" : "Comparable region is visually stable",
          detail: `${Math.round(change * 100)}% luminance change from the latest matching source and crop. Camera motion, animation, lighting, or UI changes can contribute.`,
          confidence: change >= .22 || change <= .04 ? "high" : "medium"
        });
      } else if (observations.length) {
        analysis.findings.unshift({ kind: "limitation", label: "Change comparison skipped", detail: "The previous observation came from another source, resolution, or crop. It was not used as a visual baseline.", confidence: "high" });
      }
      const observation: StoredVisionObservation = {
        id: crypto.randomUUID(),
        capturedAt: new Date().toISOString(),
        source: prepared.frame.source,
        sourceIdentity: prepared.frame.sourceIdentity,
        sourceWidth: prepared.frame.sourceWidth,
        sourceHeight: prepared.frame.sourceHeight,
        crop: prepared.crop,
        calibration,
        signature,
        analysis,
        text: "",
        ocrConfidence: null
      };
      const evidence = await canvasBlob(prepared.canvas);
      const next = await saveVisionObservation(observation, evidence);
      setObservations(next);
      setActive(observation);
      setStatus("Observation and its exact evidence crop were retained locally. OCR is optional and runs only when requested.");
    } catch (reason) {
      setStatus(`Analysis failed safely: ${reason instanceof Error ? reason.message : String(reason)}`);
    }
  }

  async function runOcr() {
    if (!active) return;
    setOcrProgress(0);
    setStatus("Loading the retained evidence crop and preprocessing Factorio text locally…");
    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    try {
      const evidence = await loadVisionEvidence(active.id);
      if (!evidence) throw new Error("This observation has no retained crop. Reanalyze the source image before running OCR.");
      const image = await imageFromBlob(evidence);
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext("2d")?.drawImage(image, 0, 0);
      const preprocessed = preprocessOcrFrame(frameFromCanvas(canvas), active.calibration.uiScalePercent);
      worker = await createWorker("eng", 1, {
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr/core",
        langPath: "/ocr/lang",
        logger: (message) => { if (typeof message.progress === "number") setOcrProgress(message.progress); }
      });
      const result = await worker.recognize(canvasFromFrame(preprocessed));
      const text = result.data.text.trim();
      const recognized = interpretFactorioOcr(text, result.data.confidence);
      const labels = new Set(recognized.map((finding) => finding.label));
      const updated: StoredVisionObservation = {
        ...active,
        text,
        ocrConfidence: result.data.confidence,
        analysis: {
          ...active.analysis,
          findings: [...recognized, ...active.analysis.findings.filter((finding) => !labels.has(finding.label))]
        }
      };
      const next = await updateVisionObservation(updated);
      setActive(updated);
      setObservations(next);
      setStatus(text
        ? "Visible text recovered from the retained crop. Verify it before relying on recognized names or status."
        : "No readable text was recovered from this crop. Try a tighter tooltip crop or correct the UI-scale calibration.");
    } catch (reason) {
      setStatus(`OCR failed safely: ${reason instanceof Error ? reason.message : String(reason)}`);
    } finally {
      if (worker) await worker.terminate().catch(() => undefined);
      setOcrProgress(null);
    }
  }

  async function restoreObservation(item: StoredVisionObservation) {
    setActive(item);
    setUiScalePercent(item.calibration.uiScalePercent);
    setWorldZoom(item.calibration.worldZoom);
    try {
      const evidence = await loadVisionEvidence(item.id);
      if (!evidence) { setStatus("The metadata remains, but this retained crop is unavailable. Reanalyze the original screenshot."); return; }
      await loadBlob(evidence, `Retained crop · ${item.source}`, `retained:${item.id}`);
      setStatus("This is the exact retained crop for the selected observation. OCR will use this evidence, not a newer screenshot.");
    } catch (reason) {
      setStatus(`The retained crop could not be restored: ${reason instanceof Error ? reason.message : String(reason)}`);
    }
  }

  async function clearHistory() {
    try {
      await clearVisionObservations();
      setObservations([]);
      setActive(null);
      setStatus("Observation metadata and retained evidence crops were removed from local storage.");
    } catch (reason) {
      setStatus(`History could not be fully cleared: ${reason instanceof Error ? reason.message : String(reason)}`);
    }
  }

  return <section>
    <header className="page-header vision-heading"><div><span className="eyebrow">PHASE 6 · EXPLICIT LOCAL CAPTURE</span><h1>Factory Vision</h1><p>Capture one visible area, select the evidence, and receive a confidence-bounded observation. Nothing runs continuously.</p></div><span className="verified-chip"><i /> Manual capture ready</span></header>
    <div className="vision-toolbar editable-card"><button className="generate-button" onClick={captureWindow}>▣ Capture screen or window</button><label className="file-button">↑ Load screenshot<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) void loadBlob(file, file.name, `file:${file.name}:${file.size}`); event.currentTarget.value = ""; }} /></label><button className="copy-blueprint-button" disabled={!imageRef.current} onClick={analyze}>Analyze visible region</button></div>
    <div className="vision-calibration editable-card"><span><b>Capture calibration</b><small>{loadedSource}<br />Match the visible Factorio settings before analysis.</small></span><label>UI scale<select value={uiScalePercent} onChange={(event) => setUiScalePercent(Number(event.target.value))}><option value={75}>75%</option><option value={100}>100%</option><option value={125}>125%</option><option value={150}>150%</option><option value={175}>175%</option><option value={200}>200%</option></select></label><label>World zoom<select value={worldZoom} onChange={(event) => setWorldZoom(event.target.value as VisionWorldZoom)}><option value="unknown">Unknown</option><option value="close">Close</option><option value="standard">Standard</option><option value="far">Far</option></select></label></div>
    <p className="vision-status" role="status">{ocrProgress === null ? status : `${status} ${Math.round(ocrProgress * 100)}%`}</p>
    <div className="vision-grid">
      <article className="editable-card vision-capture"><div className="section-title editable-title"><div><span className="section-icon">⌖</span><span><span className="eyebrow">USER SELECTED</span><h2>Evidence region</h2></span></div><span className="edit-hint">Drag to crop</span></div><div className="canvas-wrap">{!imageRef.current && <div className="vision-empty">No screenshot retained<br /><small>Choose a window or local image to begin.</small></div>}<canvas ref={canvasRef} onPointerDown={(event) => { dragStart.current = pointer(event); event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={(event) => { if (!dragStart.current) return; const end = pointer(event); const next = { x: Math.min(end.x, dragStart.current.x), y: Math.min(end.y, dragStart.current.y), width: Math.abs(end.x - dragStart.current.x), height: Math.abs(end.y - dragStart.current.y) }; setSelection(next); draw(next); }} onPointerUp={() => { dragStart.current = null; }} onPointerCancel={() => { dragStart.current = null; }} /></div></article>
      <article className="calculated-card vision-results"><div className="section-title calculated-title"><div><span className="section-icon">▤</span><span><span className="eyebrow">OBSERVATION</span><h2>Calculated · read only</h2></span></div><span className="locked-chip">Visible evidence</span></div>{active ? <><div className="vision-summary"><span className={`confidence ${active.analysis.confidence}`}>{active.analysis.confidence} confidence</span><strong>{active.analysis.screenKind}</strong><p>{active.analysis.summary}</p><small>{active.analysis.boundary} · {observationFreshness(active.capturedAt, now)}</small></div><div className="finding-list">{active.analysis.findings.map((finding, index) => <article key={`${finding.label}-${index}`}><span>{finding.confidence}</span><div><strong>{finding.label}</strong><p>{finding.detail}</p></div></article>)}</div><button className="copy-blueprint-button" onClick={runOcr}>Read retained tooltip / labels</button>{active.text && <div className="ocr-result"><span>OCR · {active.ocrConfidence?.toFixed(0)}% confidence</span><pre>{active.text}</pre></div>}<div className="insufficient-evidence"><strong>Need an exact answer?</strong><p>Show the machine tooltip, production panel, or another connected area. Phase 7 telemetry will supply state that pixels cannot prove.</p></div></> : <div className="vision-empty">No calculated observation yet.</div>}</article>
    </div>
    {observations.length > 0 && <article className="content-card observation-history"><div className="card-heading"><div><span className="eyebrow">LOCAL HISTORY + RETAINED CROPS</span><h2>Recent observations</h2></div><button onClick={() => void clearHistory()}>Clear evidence</button></div><div>{observations.map((item) => <button className={active?.id === item.id ? "active" : ""} key={item.id} onClick={() => void restoreObservation(item)}><strong>{item.analysis.screenKind}</strong><span>{new Date(item.capturedAt).toLocaleTimeString()} · {item.analysis.confidence} · {observationFreshness(item.capturedAt, now)}</span><small>{item.source}</small></button>)}</div></article>}
  </section>;
}
