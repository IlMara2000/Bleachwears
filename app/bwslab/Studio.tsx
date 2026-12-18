"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { clearPrint, loadPrint, savePrint } from "@/lib/stencil/archive";
import { finishAttempt, startAttempt } from "@/lib/stencil/attempt";
import {
  LOCAL_ENGINE_LABEL,
  STENCIL_STYLES,
  preloadLocalEngine,
  renderStencil,
  segmentSubject,
  type StencilStyle,
} from "@/lib/stencil/local";
import { Icon } from "../ui/Icon";
import MaskEditorOverlay from "./MaskEditorOverlay";
import styles from "./stencil.module.css";

type Phase = "idle" | "ready" | "working" | "done";

type Prepared = {
  file: File;
  url: string;
  width: number;
  height: number;
  name: string;
  bytes: number;
};

type Generated = {
  url: string;
  width: number;
  height: number;
  ms: number;
  fileName: string;
};

type Status = {
  configured: boolean;
  provider?: string;
  model: string;
  resolution: string;
  scope?: string;
  budget?: { cap: number; used: number; remaining: number; resetAt?: string };
};

/** The only knob the local engine exposes: which look to print. */
function StyleSwitch({
  value,
  onChange,
}: {
  value: StencilStyle;
  onChange: (next: StencilStyle) => void;
}) {
  const active = STENCIL_STYLES.find((entry) => entry.id === value);
  return (
    <div className="space-y-2">
      <p className={styles.micro}>Stile</p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Stile dell'illustrazione">
        {STENCIL_STYLES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={value === entry.id}
            className={cx(styles.btn, value === entry.id && styles.btnPrimary)}
            onClick={() => onChange(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>
      {active ? <p className={cx(styles.micro, "leading-relaxed")}>{active.note}</p> : null}
    </div>
  );
}

/** Long edge sent upstream: enough for a 2K output, small enough to upload fast. */
const MAX_EDGE = 2400;
const MAX_INPUT_BYTES = 45 * 1024 * 1024;
/** Vercel refuses request bodies over 4.5 MB, so aim well below it. */
const TARGET_UPLOAD_BYTES = 3_600_000;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const CLIENT_TIMEOUT_MS = 240_000;

const PHASES = ["LEGGO LA LUCE", "TAGLIO LE OMBRE", "STENDO L'INCHIOSTRO"] as const;

const cx = (...values: Array<string | false | undefined>) => values.filter(Boolean).join(" ");

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function messageFor(error: unknown) {
  if (error instanceof DOMException && error.name === "AbortError") {
    return "La trasformazione ci ha messo troppo e l'ho interrotta. Riprova con una foto più leggera.";
  }
  if (error instanceof Error) return error.message;
  return "Qualcosa è andato storto. Riprova.";
}

function loadSize(url: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => reject(new Error("Non riesco a leggere l'immagine generata."));
    image.src = url;
  });
}

/**
 * Orientation, transparency and size are settled in the browser: the model gets
 * an upright JPEG and the upload stays under the platform limit. The artwork
 * itself is the model's job, never CSS.
 */
async function prepare(file: File): Promise<Prepared> {
  const looksAccepted = ACCEPTED.includes(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);

  if (!looksAccepted) {
    throw new Error("Questo file non è un'immagine JPG, PNG o WEBP.");
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error(`Il file pesa ${formatBytes(file.size)}. Resta sotto i 45 MB.`);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error("Non riesco ad aprire questa immagine. Se è una foto HEIC, esportala in JPG.");
    }
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (!context) {
    bitmap.close();
    throw new Error("Questo browser non riesce a preparare l'immagine.");
  }

  /* Mid grey keeps both light and dark artwork visible when transparency is lost. */
  context.fillStyle = "#7a7a7a";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const encode = (quality: number) =>
    new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (value) => (value ? resolve(value) : reject(new Error("Non riesco a codificare l'immagine."))),
        "image/jpeg",
        quality,
      );
    });

  /* Lighter encode only when needed: quality stays high for normal photos. */
  let quality = 0.94;
  let blob = await encode(quality);
  while (blob.size > TARGET_UPLOAD_BYTES && quality > 0.56) {
    quality -= 0.12;
    blob = await encode(quality);
  }

  const prepared = new File([blob], "stencil-input.jpg", { type: "image/jpeg" });

  return {
    file: prepared,
    url: URL.createObjectURL(prepared),
    width,
    height,
    name: file.name,
    bytes: prepared.size,
  };
}

export default function Studio() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [source, setSource] = useState<Prepared | null>(null);
  const [generated, setGenerated] = useState<Generated | null>(null);
  /** La seconda stampa della stessa generazione, ricavata qui dall'originale. */
  const [cartoon, setCartoon] = useState<Generated | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const [style, setStyle] = useState<StencilStyle>("cartoon");
  const [split, setSplit] = useState(50);
  const [run, setRun] = useState(0);

  const [editMode, setEditMode] = useState<"paint" | "erase">("paint");
  const [brush, setBrush] = useState(8);
  const [mask, setMask] = useState<Uint8Array | null>(null);
  const [maskSize, setMaskSize] = useState<{ width: number; height: number } | null>(null);
  const [maskReady, setMaskReady] = useState(false);
  const [maskBusy, setMaskBusy] = useState(false);
  /** true when what is on screen came back from the archive, not from a new print. */
  const [restored, setRestored] = useState(false);

  /* No key means the browser does the work: same studio, zero running costs. */
  const local = !status?.configured;
  const modelLabel = local
    ? LOCAL_ENGINE_LABEL
    : (status?.model ?? "nano-banana-2.1")
        .replace(/^gemini-/, "")
        .replace(/^@cf\/black-forest-labs\//, "");

  const inputRef = useRef<HTMLInputElement>(null);
  const sourceRef = useRef<Prepared | null>(null);
  const generatedRef = useRef<Generated | null>(null);
  const cartoonRef = useRef<Generated | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/bwslab/status?scope=lab")
      .then((response) => (response.ok ? response.json() : null))
      .then((value: Status | null) => {
        if (alive && value) setStatus(value);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  /*
   * The last print of this press, read back from IndexedDB. One generation a day
   * means a reload must not cost the day: the image, the input it came from and
   * the style that produced it come back without asking the model anything.
   */
  useEffect(() => {
    let alive = true;

    void loadPrint("lab").then(async (stored) => {
      if (!alive || !stored) return;

      const result: Generated = {
        url: URL.createObjectURL(stored.result),
        width: stored.resultWidth,
        height: stored.resultHeight,
        ms: stored.ms,
        fileName: stored.fileName,
      };

      if (stored.source && !sourceRef.current) {
        const file = new File([stored.source], "stencil-input.jpg", { type: stored.source.type || "image/jpeg" });
        const url = URL.createObjectURL(file);
        const size = await loadSize(url).catch(() => ({ width: 0, height: 0 }));
        const prepared: Prepared = {
          file,
          url,
          width: size.width,
          height: size.height,
          name: "Ultimo caricamento",
          bytes: file.size,
        };
        if (!alive) {
          URL.revokeObjectURL(url);
          URL.revokeObjectURL(result.url);
          return;
        }
        sourceRef.current = prepared;
        setSource(prepared);
      }

      generatedRef.current = result;
      setGenerated(result);

      const savedStyle = stored.params.style;
      if (typeof savedStyle === "string" && STENCIL_STYLES.some((entry) => entry.id === savedStyle)) {
        setStyle(savedStyle as StencilStyle);
      }

      setRestored(true);
      setPhase("done");
    });

    return () => {
      alive = false;
    };
  }, []);

  /* Warm the local model while the user looks at the ready screen. */
  useEffect(() => {
    if (local && phase === "ready") preloadLocalEngine();
  }, [local, phase]);

  /* Real elapsed time, never a guessed percentage. */
  useEffect(() => {
    if (phase !== "working") return;
    const started = Date.now();
    const timer = window.setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 500);
    return () => window.clearInterval(timer);
  }, [phase, run]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current.url);
      if (generatedRef.current) URL.revokeObjectURL(generatedRef.current.url);
      if (cartoonRef.current) URL.revokeObjectURL(cartoonRef.current.url);
    };
  }, []);

  const accept = useCallback(async (file: File) => {
    setError(null);
    setRestored(false);
    setPreparing(true);
    try {
      const prepared = await prepare(file);
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current.url);
      if (generatedRef.current) URL.revokeObjectURL(generatedRef.current.url);
      if (cartoonRef.current) URL.revokeObjectURL(cartoonRef.current.url);
      generatedRef.current = null;
      cartoonRef.current = null;
      sourceRef.current = prepared;
      setGenerated(null);
      setCartoon(null);
      setSource(prepared);
      setPhase("ready");
      setSplit(50);
      /* A mask belongs to one photo: a new upload starts from scratch. */
      setMask(null);
      setMaskSize(null);
      setMaskReady(false);
    } catch (prepareError) {
      setError(messageFor(prepareError));
    } finally {
      setPreparing(false);
    }
  }, []);

  const transform = useCallback(
    async (styleOverride?: StencilStyle) => {
      const current = sourceRef.current;
      if (!current) return;
      const activeStyle = styleOverride ?? style;

      setError(null);
      setElapsed(0);
      setPhase("working");
      setRun((value) => value + 1);

      if (generatedRef.current) {
        URL.revokeObjectURL(generatedRef.current.url);
        generatedRef.current = null;
        setGenerated(null);
      }
      if (cartoonRef.current) {
        URL.revokeObjectURL(cartoonRef.current.url);
        cartoonRef.current = null;
        setCartoon(null);
      }

      setRestored(false);

      const controller = new AbortController();
      abortRef.current = controller;
      const timeout = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
      const started = performance.now();

      /* What produced the print, kept next to it so the reload can show both. */
      let cartoonBlob: Blob | undefined;
      let attemptIdUsed: string | null = null;

      try {
        let blob: Blob;

        if (local) {
          const bitmap = await createImageBitmap(current.file);
          try {
            const result = await renderStencil(bitmap, {
              style: activeStyle,
              mask: mask ?? undefined,
              maskWidth: maskSize?.width,
              maskHeight: maskSize?.height,
            });
            blob = result.blob;
            if (result.mask && result.maskWidth && result.maskHeight) {
              setMask(result.mask);
              setMaskSize({ width: result.maskWidth, height: result.maskHeight });
            }
          } finally {
            bitmap.close();
          }
        } else {
          const body = new FormData();
          body.append("image", current.file);

          /*
           * The id stays with the attempt until an image comes back: a retry
           * after a timeout sends the same one, so the server hands over the
           * print it already made instead of charging a second slot. While the
           * first generation is still running the API answers 409, not a second
           * print.
           */
          const requestId = startAttempt("lab");
          attemptIdUsed = requestId;

          const response = await fetch("/api/bwslab/transform", {
            method: "POST",
            body,
            signal: controller.signal,
            headers: { "X-Stencil-Request-Id": requestId },
          });

          if (!response.ok) {
            const detail = (await response.json().catch(() => null)) as { error?: string } | null;
            throw new Error(detail?.error || `Il server ha risposto ${response.status}.`);
          }

          blob = await response.blob();
          finishAttempt("lab");

          /*
           * One paid generation, two prints: the stencil comes from the model,
           * the cartoon is rendered here from the original. No second call, so
           * the other version cannot cost a slot.
           */
          try {
            const bitmap = await createImageBitmap(current.file);
            try {
              const plain = await renderStencil(bitmap, { style: "cartoon" });
              const cartoonUrl = URL.createObjectURL(plain.blob);
              const cartoonSize = await loadSize(cartoonUrl);
              const plate: Generated = {
                url: cartoonUrl,
                width: cartoonSize.width,
                height: cartoonSize.height,
                ms: Math.round(performance.now() - started),
                fileName: `stencil-lab-cartoon-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.png`,
              };
              cartoonRef.current = plate;
              cartoonBlob = plain.blob;
              setCartoon(plate);
            } finally {
              bitmap.close();
            }
          } catch {
            /* The stencil is the product: a failed second print must not sink it. */
            setCartoon(null);
          }
        }

        const url = URL.createObjectURL(blob);
        const size = await loadSize(url);

        const next: Generated = {
          url,
          width: size.width,
          height: size.height,
          ms: Math.round(performance.now() - started),
          fileName: `stencil-lab-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.png`,
        };
        generatedRef.current = next;
        setGenerated(next);
        setPhase("done");
        setSplit(50);

        /*
         * Written as soon as the image exists: a reload after this point finds
         * it instead of asking the model for a second one.
         */
        void savePrint({
          scope: "lab",
          at: Date.now(),
          requestId: attemptIdUsed,
          params: { style: activeStyle, engine: local ? "local" : "remote" },
          result: blob,
          resultWidth: size.width,
          resultHeight: size.height,
          fileName: next.fileName,
          ms: next.ms,
          source: current.file,
          ...(cartoonBlob ? { cartoon: cartoonBlob } : {}),
        });
      } catch (transformError) {
        setError(messageFor(transformError));
        setPhase("ready");
      } finally {
        window.clearTimeout(timeout);
        abortRef.current = null;
      }
    },
    [local, style, mask, maskSize],
  );

  /**
   * The editor needs a mask, and before the first print there is none: cut the
   * subject once so the brush starts from the same read the print would use.
   */
  const openEditor = useCallback(async () => {
    const current = sourceRef.current;
    if (!current) return;
    if (!mask) {
      setMaskBusy(true);
      setError(null);
      try {
        const bitmap = await createImageBitmap(current.file);
        try {
          const cut = await segmentSubject(bitmap);
          setMask(cut.mask);
          setMaskSize({ width: cut.width, height: cut.height });
        } finally {
          bitmap.close();
        }
      } catch (segmentError) {
        setError(messageFor(segmentError));
        return;
      } finally {
        setMaskBusy(false);
      }
    }
    setMaskReady(true);
  }, [mask]);

  const reset = useCallback(() => {
    /* A new start is also a decision to forget the old print. */
    void clearPrint("lab");
    setRestored(false);
    abortRef.current?.abort();
    if (sourceRef.current) URL.revokeObjectURL(sourceRef.current.url);
    if (generatedRef.current) URL.revokeObjectURL(generatedRef.current.url);
    if (cartoonRef.current) URL.revokeObjectURL(cartoonRef.current.url);
    sourceRef.current = null;
    generatedRef.current = null;
    setSource(null);
    setGenerated(null);
    setError(null);
    setPhase("idle");
    setSplit(50);
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      const file = event.dataTransfer.files?.[0];
      if (file) void accept(file);
    },
    [accept],
  );

  /* Paste a screenshot straight from the clipboard. */
  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const file = Array.from(event.clipboardData?.files ?? [])[0];
      if (file && phase !== "working") void accept(file);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [accept, phase]);

  const working = phase === "working";
  const editing = maskReady && !working && mask !== null && maskSize !== null;

  return (
    <div className={styles.root}>
      {editing && source && mask && maskSize ? (
        <MaskEditorOverlay
          source={source}
          mask={mask}
          maskSize={maskSize}
          brush={brush}
          editMode={editMode}
          onBrush={setBrush}
          onMode={setEditMode}
          onMask={setMask}
          onClose={() => setMaskReady(false)}
        />
      ) : null}
      <div className={styles.shell}>
        <header className={cx("flex flex-wrap items-end justify-between gap-6 pb-6", styles.hairlineBottom)}>
          <div>
            <h1 className={styles.wordmark}>Stencil Lab</h1>
            <p className={cx(styles.measure, "mt-3")}>Una foto, due stampe.</p>
          </div>
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            {status?.budget && status.budget.cap > 0 ? (
              <span className={styles.micro}>
                {status.budget.remaining} di {status.budget.cap} {status.budget.cap === 1 ? "generazione" : "generazioni"} oggi
              </span>
            ) : null}
            <span className={styles.micro}>{local ? "1600 px" : (status?.resolution ?? "1K")}</span>
            <span className={styles.micro}>{modelLabel}</span>
            <Link href="/" className={styles.backLink}>
              <Icon name="arrowLeft" size={14} /> BLEACHWEAR
            </Link>
          </div>
        </header>

        <section className="grid gap-8 py-8 lg:grid-cols-[1.35fr_1fr] lg:gap-12 lg:py-10">
          <div className="min-w-0">
            {phase === "idle" ? (
              <div
                className={styles.dropzone}
                role="button"
                tabIndex={0}
                data-dragging={dragging}
                data-busy={preparing}
                onClick={() => inputRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    inputRef.current?.click();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
              >
                <span className={styles.dropzoneIndex}>01 / INPUT</span>
                <div className="pointer-events-none">
                  <p className={cx(styles.headline, "mx-auto max-w-[22ch]")}>
                    Carica un&apos;immagine
                    <br />
                    <span className={styles.smoke}>entra nella pressa</span>
                  </p>
                  <p className={cx(styles.measure, "mt-5")}>JPG · PNG · WEBP</p>
                  <span className={cx(styles.btn, styles.btnPrimary, "mt-7 inline-flex")}>
                    Carica immagine
                  </span>
                </div>
                <span className={styles.dropzoneHint}>
                  <span>Trascina, incolla o sfoglia</span>
                  <span>Max 45 MB</span>
                </span>
              </div>
            ) : (
              <div className={styles.frame}>
                <div className={cx(styles.canvasPlate, "relative")}>
                  {source ? (
                    <img
                      src={source.url}
                      alt="Immagine caricata"
                      style={{ opacity: working ? 0.55 : 1, transition: "opacity 320ms ease" }}
                    />
                  ) : null}
                  {working ? <div className={styles.scanline} /> : null}
                  <span className={styles.plateTag}>
                    {working ? "In lavorazione" : phase === "done" ? "Originale" : "Input"}
                  </span>
                </div>
              </div>
            )}

            {error ? (
              <div className={cx(styles.notice, "mt-4")} role="alert">
                <span className={cx(styles.micro, "pt-[0.15rem]")}>Errore</span>
                <p>{error}</p>
              </div>
            ) : null}

            {phase === "done" && generated ? (
              <figure className="mt-6">
                {restored ? (
                  <p className={cx(styles.micro, "mb-3 leading-relaxed")}>
                    Ripresa da questo browser: è l&apos;ultima stampa della pressa, nessuna nuova generazione.
                  </p>
                ) : null}
                <div
                  className={cx(styles.compare, "mx-auto")}
                  style={{
                    width: `min(100%, calc(62vh * ${(generated.width / generated.height).toFixed(4)}))`,
                    aspectRatio: `${generated.width} / ${generated.height}`,
                  }}
                >
                  <div className={styles.compareLayer}>
                    {source ? <img src={source.url} alt="Originale" /> : null}
                  </div>
                  <div className={styles.compareAfter} style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
                    <img src={generated.url} alt="Illustrazione stencil generata" />
                  </div>
                  <div className={styles.compareHandle} style={{ left: `${split}%` }}>
                    <span className={styles.compareGrip}>↔</span>
                  </div>
                  <input
                    className={styles.compareRange}
                    type="range"
                    min={0}
                    max={100}
                    step={0.5}
                    value={split}
                    aria-label="Confronta originale e stencil"
                    onChange={(event) => setSplit(Number(event.target.value))}
                  />
                  <span className={styles.compareFocus} />
                  <span className={cx(styles.compareTag, styles.compareTagLeft)}>Originale</span>
                  <span className={cx(styles.compareTag, styles.compareTagRight)}>Stencil</span>
                </div>
                <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <span className={styles.micro}>
                    {generated.width} × {generated.height} px · PNG
                  </span>
                  <span className={cx(styles.micro, styles.numeric)}>
                    {(generated.ms / 1000).toFixed(1)} s · run {run}
                  </span>
                </figcaption>
              </figure>
            ) : null}

            {!local && cartoon ? (
              <figure className="mt-6">
                <div className={cx(styles.canvasPlate, "relative")}>
                  <img src={cartoon.url} alt="Versione cartoon ricavata dall'originale" />
                  <span className={styles.plateTag}>Cartoon · dall&apos;originale</span>
                </div>
                <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <span className={cx(styles.micro, "max-w-[42ch] leading-relaxed")}>
                    Seconda stampa della stessa generazione: la ricava il motore locale, quindi non
                    consuma un altro gettone.
                  </span>
                  <a
                    className={cx(styles.btn, styles.btnGhost)}
                    href={cartoon.url}
                    download={cartoon.fileName}
                  >
                    Scarica cartoon
                  </a>
                </figcaption>
              </figure>
            ) : null}
          </div>

          <aside className="min-w-0 lg:pt-2">
            {phase === "idle" ? (
              <div className="space-y-6">
                <p className={styles.lead}>
                  Una fotografia entra, un&apos;illustrazione stencil esce: nero piatto, luce dura,
                  nessun colore, nessun filtro. Il soggetto resta riconoscibile.
                </p>
                <ol className={styles.stepList}>
                  <li>
                    <span>01</span>
                    <p>Carica un ritratto, un animale, un&apos;auto, un edificio: qualcosa con un soggetto chiaro.</p>
                  </li>
                  <li>
                    <span>02</span>
                    <p>Premi Trasforma. Il modello legge la luce e la ridisegna a inchiostro.</p>
                  </li>
                  <li>
                    <span>03</span>
                    <p>Trascina la linea per confrontare. Scarica il PNG o rigenera per un altro taglio.</p>
                  </li>
                </ol>
              </div>
            ) : null}

            {phase === "ready" && source ? (
              <div className="space-y-6">
                <div className="space-y-2">
                  <p className={styles.measure}>02 / Pronto</p>
                  <p className={styles.headline}>La pressa è calda</p>
                </div>
                <dl className={cx("grid grid-cols-2 gap-x-4 gap-y-3 py-4 text-sm", styles.hairlineBoth)}>
                  <div className="col-span-2 min-w-0">
                    <dt className={styles.micro}>File</dt>
                    <dd className={cx("truncate", styles.paper)}>{source.name}</dd>
                  </div>
                  <div>
                    <dt className={styles.micro}>Formato</dt>
                    <dd className={cx(styles.numeric, styles.ash)}>
                      {source.width} × {source.height}
                    </dd>
                  </div>
                  <div>
                    <dt className={styles.micro}>Upload</dt>
                    <dd className={cx(styles.numeric, styles.ash)}>{formatBytes(source.bytes)}</dd>
                  </div>
                </dl>
                {local ? (
                  <StyleSwitch value={style} onChange={setStyle} />
                ) : null}
                <div className={cx(styles.dockRow, "mt-4")}>
                  <button
                    type="button"
                    className={cx(styles.btn, styles.btnGhost)}
                    onClick={() => void openEditor()}
                    disabled={maskBusy}
                  >
                    {maskBusy ? "Preparo la maschera…" : "Correggi maschera"}
                  </button>
                </div>
                <div className={styles.dock}>
                  <button
                    type="button"
                    className={cx(styles.btn, styles.btnPrimary, styles.btnWide)}
                    onClick={() => void transform()}
                  >
                    Trasforma
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" className={styles.btn} onClick={() => inputRef.current?.click()}>
                      Cambia
                    </button>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnGhost)}
                      onClick={reset}
                    >
                      Annulla
                    </button>
                  </div>
                </div>
                <p className={cx(styles.micro, "leading-relaxed")}>
                  Identità, posa e accessori restano. Lo sfondo diventa inchiostro nero.
                </p>
              </div>
            ) : null}

            {working ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <p className={styles.measure}>03 / Stampa</p>
                  <p className={styles.headline}>
                    {PHASES[Math.min(PHASES.length - 1, Math.floor(elapsed / 4.5))]}
                  </p>
                </div>
                <div
                  className={styles.progress}
                  role="progressbar"
                  aria-label="Elaborazione in corso"
                  aria-valuetext={`${elapsed} secondi`}
                >
                  <div className={styles.progressBar} />
                </div>
                <div className="flex items-center justify-between">
                  <span className={cx(styles.micro, styles.numeric)}>{elapsed}s trascorsi</span>
                  <button
                    type="button"
                    className={cx(styles.btn, styles.btnGhost, "min-h-0 px-0 py-1")}
                    onClick={reset}
                  >
                    Annulla
                  </button>
                </div>
                <p className={cx(styles.micro, "leading-relaxed")}>
                  {local
                    ? "Pochi secondi: la foto viene letta e stampata qui, senza uscire dal browser."
                    : "Una generazione richiede di solito 15–40 secondi. L&apos;ultima stampa resta in questo browser."}
                </p>
              </div>
            ) : null}

            {phase === "done" && generated ? (
              <div className="space-y-6">
                <div className="space-y-2">
                  <p className={styles.measure}>04 / Inchiostro fresco</p>
                  <p className={styles.headline}>Appena stampato</p>
                </div>
                {local ? (
                  <StyleSwitch
                    value={style}
                    onChange={(next) => {
                      setStyle(next);
                      if (next !== style) void transform(next);
                    }}
                  />
                ) : null}
                <div className={cx(styles.dockRow, "mt-4")}>
                  <button
                    type="button"
                    className={cx(styles.btn, styles.btnGhost)}
                    onClick={() => void openEditor()}
                    disabled={maskBusy}
                  >
                    {maskBusy ? "Preparo la maschera…" : "Correggi maschera"}
                  </button>
                </div>
                <div className={styles.dock}>
                  <a
                    className={cx(styles.btn, styles.btnPrimary, styles.btnWide)}
                    href={generated.url}
                    download={generated.fileName}
                  >
                    Scarica PNG
                  </a>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      className={styles.btn}
                      onClick={() => void transform()}
                    >
                      Rigenera
                    </button>
                    <button
                      type="button"
                      className={cx(styles.btn, styles.btnGhost)}
                      onClick={reset}
                    >
                      Nuova immagine
                    </button>
                  </div>
                </div>
                <p className={cx(styles.micro, "leading-relaxed")}>
                  Stessa foto, taglio nuovo: ogni stampa è un&apos;interpretazione, mai la copia della precedente.
                </p>
              </div>
            ) : null}

            {local && phase === "ready" ? (
              <div className={cx(styles.notice, "mt-6")}>
                <span className={cx(styles.micro, "pt-[0.15rem]")}>Motore</span>
                <p>
                  <strong>Gratis e senza chiavi.</strong> Il soggetto viene ritagliato e inciso
                  dentro il tuo browser: nessun caricamento su un server, nessun credito consumato.
                  Al primo avvio scarica una volta il modello, poi resta in cache.
                </p>
              </div>
            ) : null}
          </aside>
        </section>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Carica immagine"
          tabIndex={-1}
          style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void accept(file);
            event.target.value = "";
          }}
        />

        <footer className={cx("flex flex-wrap items-center justify-between gap-3 pt-5", styles.hairlineTop)}>
          <span className={styles.micro}>Ultima stampa salvata in questo browser</span>
          <span className={styles.micro}>Incisione sul dispositivo</span>
        </footer>
      </div>
    </div>
  );
}
