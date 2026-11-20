import { useCallback, useEffect, useRef, useState } from "react";

import { toast } from "@/components/ui/toast";

import {
  createZxingReader,
  mediaConstraints,
  startScanning,
  type BarcodeDetectorCtor,
  type ScannerPorts,
} from "@/features/scan/scanner-engines";
import {
  createScanScheduler,
  describeStatus,
  explainImageFailure,
  isCameraBlocked,
  isPhotoRecommended,
  isSlowEngine,
  readManualCode,
  type NativeDecoder,
  type ScannerEngine,
  type ScannerScheduler,
  type ScannerStatus,
} from "@/features/scan/scanner-logic";

export interface UseDataMatrixScannerOptions {
  open: boolean;
  onClose: () => void;
  /** Вызвать с сырой строкой скана (GTIN+серийник+хвост). */
  onDetected: (raw: string) => void;
}

/** Отчёты движка раскладываем по сеттерам: React сам схлопнет их в один рендер. */
function makeReport(setters: {
  setStatus: (value: ScannerStatus) => void;
  setEngine: (value: ScannerEngine) => void;
  setNativeDecoder: (value: NativeDecoder) => void;
  setMessage: (value: string) => void;
}): ScannerPorts["report"] {
  return (update) => {
    if (update.status !== undefined) setters.setStatus(update.status);
    if (update.engine !== undefined) setters.setEngine(update.engine);
    if (update.nativeDecoder !== undefined) setters.setNativeDecoder(update.nativeDecoder);
    if (update.message !== undefined) setters.setMessage(update.message);
  };
}

/** Браузерная сторона портов: камера, видеоэлемент, таймеры. */
function makePorts(deps: {
  getVideo: () => HTMLVideoElement | null;
  holdStream: (stream: MediaStream) => void;
  scheduler: ScannerScheduler;
  stop: () => void;
  isDone: () => boolean;
  reset: () => void;
  report: ScannerPorts["report"];
  accept: (raw: string) => void;
}): ScannerPorts {
  return {
    getMedia: () => navigator.mediaDevices.getUserMedia(mediaConstraints),
    getVideo: deps.getVideo,
    getDetectorCtor: () => (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector,
    createReader: () => createZxingReader(),
    holdStream: deps.holdStream,
    schedule: (kind, tick) => deps.scheduler.schedule(kind, tick),
    stop: deps.stop,
    isDone: deps.isDone,
    reset: deps.reset,
    report: deps.report,
    accept: deps.accept,
  };
}

/** Камера, движок и ручной ввод — всё состояние сканера в одном месте. */
export function useDataMatrixScanner({ open, onClose, onDetected }: UseDataMatrixScannerOptions) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectedRef = useRef(false);
  const [scheduler] = useState<ScannerScheduler>(() =>
    createScanScheduler({
      setInterval: (tick, ms) => window.setInterval(tick, ms),
      clearInterval: (handle) => window.clearInterval(handle),
    }),
  );
  const [status, setStatus] = useState<ScannerStatus>("idle");
  const [message, setMessage] = useState("");
  const [engine, setEngine] = useState<ScannerEngine>("none");
  const [manualCode, setManualCode] = useState("");
  const [nativeDecoder, setNativeDecoder] = useState<NativeDecoder>("checking");
  /** Файл картинки: ZXing декодирует DataMatrix без камеры. */
  const [imageName, setImageName] = useState("");

  const stop = useCallback(() => {
    scheduler.clear();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, [scheduler]);

  const accept = useCallback(
    (raw: string) => {
      if (!raw || detectedRef.current) return;
      detectedRef.current = true;
      stop();
      onDetected(raw);
      onClose();
    },
    [onDetected, onClose, stop],
  );

  const start = useCallback(async () => {
    const ports = makePorts({
      getVideo: () => videoRef.current,
      holdStream: (stream) => {
        streamRef.current = stream;
      },
      scheduler,
      stop,
      isDone: () => detectedRef.current,
      reset: () => {
        detectedRef.current = false;
      },
      report: makeReport({ setStatus, setEngine, setNativeDecoder, setMessage }),
      accept,
    });
    await startScanning(ports);
  }, [accept, scheduler, stop]);

  /** Ручной ввод — тот же путь, что и скан: accept() → разбор → товар. */
  const acceptManual = () => {
    const result = readManualCode(manualCode);
    if (!result.ok) {
      toast(result.message, "danger");
      return;
    }
    accept(result.code.raw);
  };

  /** Распознать выбранную картинку через ZXing — рабочий путь без камеры. */
  const scanImage = async (file: File) => {
    setImageName(file.name);
    setMessage("");
    detectedRef.current = false;
    try {
      const raw = (await createZxingReader().decodeFromImageUrl(URL.createObjectURL(file))).getText();
      if (!raw) throw new Error("NotFound");
      accept(raw);
    } catch (error) {
      const advice = explainImageFailure(error);
      toast(advice, "danger");
      setMessage(advice);
    }
  };

  useEffect(() => {
    if (!open) {
      stop();
      setStatus("idle");
      setMessage("");
      setImageName("");
      return;
    }
    void start();
    return stop;
  }, [open, start, stop]);

  return {
    videoRef,
    status,
    message,
    engine,
    nativeDecoder,
    imageName,
    manualCode,
    cameraBlocked: isCameraBlocked(status),
    slowEngine: isSlowEngine(nativeDecoder),
    photoRecommended: isPhotoRecommended({ status, nativeDecoder }),
    statusLabel: describeStatus(status, engine),
    setManualCode,
    acceptManual,
    scanImage,
    restart: () => void start(),
  };
}