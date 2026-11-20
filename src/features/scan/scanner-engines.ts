import { BrowserDatamatrixCodeReader } from "@zxing/browser";
import { DecodeHintType } from "@zxing/library";

import {
  formatsAllowDataMatrix,
  frameReady,
  type NativeDecoder,
  type ScannerEngine,
  type ScannerStatus,
  type ScheduleKind,
} from "@/features/scan/scanner-logic";

/**
 * Движки сканирования: ZXing (DataMatrix и с камеры, и с картинки) и нативный
 * BarcodeDetector как быстрый путь, если браузер умеет data_matrix.
 *
 * Порядок и тайминг — часть поведения, поэтому они здесь, а не в компоненте:
 * сначала нативный, потом ZXing, опрос кадров с шагом POLL_INTERVAL_MS.
 *
 * Важно про браузеры: быстрый встроенный декодер есть в Chrome на Android и
 * Safari на iOS. В настольном Chrome, Firefox и Electron его нет — там остаётся
 * ZXing, который читает код только с чёткой картинки.
 */

export interface NativeDetectedBarcode {
  rawValue: string;
  format: string;
}

export interface NativeBarcodeDetector {
  detect(source: CanvasImageSource): Promise<NativeDetectedBarcode[]>;
}

export interface BarcodeDetectorCtor {
  new (options: { formats: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

export interface ZxingResult {
  getText(): string;
}

export interface ZxingReader {
  decode(source: HTMLVideoElement): ZxingResult;
  decodeFromImageUrl(url: string): Promise<ZxingResult>;
}

/** Создаём ZXing-читатель с подсказкой только про DataMatrix. */
export function createZxingReader(): BrowserDatamatrixCodeReader {
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, ["DATA_MATRIX"]);
  return new BrowserDatamatrixCodeReader(hints);
}

/** Запрос камеры: задняя, 1280×720, без звука. */
export const mediaConstraints: MediaStreamConstraints = {
  video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
  audio: false,
};

/** Что движок сообщает компоненту: ровно те поля, что видит человек. */
export interface ScannerReport {
  status?: ScannerStatus;
  engine?: ScannerEngine;
  nativeDecoder?: NativeDecoder;
  message?: string;
}

export type { ScheduleKind };

/**
 * Всё, что движку нужно от внешнего мира. Хук подставляет браузер и React,
 * тесты — фейки: поэтому порядок веток проверяется без DOM.
 */
export interface ScannerPorts {
  getMedia: () => Promise<MediaStream>;
  getVideo: () => HTMLVideoElement | null;
  getDetectorCtor: () => BarcodeDetectorCtor | undefined;
  createReader: () => ZxingReader;
  holdStream: (stream: MediaStream) => void;
  schedule: (kind: ScheduleKind, tick: () => void) => void;
  stop: () => void;
  isDone: () => boolean;
  reset: () => void;
  report: (update: ScannerReport) => void;
  accept: (raw: string) => void;
}

/** Снимаем камеру и держим поток, чтобы stop() мог погасить дорожки. */
async function openCamera(ports: ScannerPorts): Promise<HTMLVideoElement> {
  const stream = await ports.getMedia();
  ports.holdStream(stream);
  const video = ports.getVideo();
  if (!video) throw new Error("Видеоэлемент не готов");
  video.srcObject = stream;
  await video.play();
  return video;
}

/** Какие форматы умеет декодер; «спросить не удалось» = пусто. */
async function supportedFormats(ctor: BarcodeDetectorCtor): Promise<string[]> {
  if (typeof ctor.getSupportedFormats !== "function") return [];
  return ctor.getSupportedFormats().catch(() => []);
}

/** Один кадр нативным декодером. Ошибки глотаем: следующий тик попробует снова. */
async function detectOnce(
  detector: NativeBarcodeDetector,
  video: HTMLVideoElement,
  ports: ScannerPorts,
): Promise<void> {
  if (!frameReady(ports.isDone(), video.readyState)) return;
  try {
    const found = await detector.detect(video);
    const hit = found.find((barcode) => barcode.rawValue);
    if (hit) ports.accept(hit.rawValue);
  } catch {
    // Кадр ещё не готов — следующий тик попробует снова.
  }
}

/** Один кадр затвором ZXing. */
function decodeFrame(reader: ZxingReader, video: HTMLVideoElement, ports: ScannerPorts): void {
  if (!frameReady(ports.isDone(), video.readyState)) return;
  try {
    const raw = reader.decode(video).getText();
    if (raw) ports.accept(raw);
  } catch {
    // Кадр ещё не готов или код не найден — пробуем следующий.
  }
}

/**
 * 1. Нативный BarcodeDetector, если браузер умеет data_matrix.
 * Декодер есть, но DataMatrix не умеет — работает резервный путь.
 */
async function startNativeEngine(ports: ScannerPorts): Promise<boolean> {
  const ctor = ports.getDetectorCtor();
  if (typeof ctor !== "function") {
    ports.report({ nativeDecoder: "missing" });
    return false;
  }
  try {
    const video = await openCamera(ports);
    const formats = await supportedFormats(ctor);
    if (!formatsAllowDataMatrix(formats)) {
      ports.report({ nativeDecoder: "missing" });
      ports.stop();
      return false;
    }
    const detector = new ctor({ formats: ["data_matrix"] });
    ports.report({ nativeDecoder: "ready", engine: "native", status: "scanning" });
    ports.schedule("native", () => void detectOnce(detector, video, ports));
    return true;
  } catch {
    ports.stop();
    return false;
  }
}

/** 2. Fallback на ZXing: камера через getUserMedia, декодирование canvas. */
async function startZxingEngine(ports: ScannerPorts): Promise<boolean> {
  try {
    const video = await openCamera(ports);
    const reader = ports.createReader();
    ports.report({ engine: "zxing", status: "scanning" });
    ports.schedule("zxing", () => decodeFrame(reader, video, ports));
    return true;
  } catch {
    ports.stop();
    return false;
  }
}

/** Старт сканирования: сброс, стоп прошлой сессии, нативный путь, затем ZXing. */
export async function startScanning(ports: ScannerPorts): Promise<void> {
  ports.report({ status: "starting", message: "" });
  ports.reset();
  ports.stop();
  if (await startNativeEngine(ports)) return;
  if (await startZxingEngine(ports)) return;
  ports.report({ status: "unsupported", engine: "none", message: "" });
}